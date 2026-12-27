import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import { win32 as path } from "node:path";
import { splitReply } from "./common.ts";

type Entry = { name: string; target: string; store?: boolean };
type App = Entry & { keys: string[] };
type Permissions = { appSearch: boolean; appOpen: boolean };
const run = promisify(execFile);

// This is a fixed query, not a command template. No user/model input goes to PowerShell.
const inventory = String.raw`
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'
$issues = 0
$items = @(
  try {
    $ws = New-Object -ComObject WScript.Shell
    foreach ($folder in 'Programs','CommonPrograms') {
      $root = [Environment]::GetFolderPath($folder)
      if ($root -notmatch '^[A-Za-z]:\\') { continue }
      Get-ChildItem -LiteralPath $root -Recurse -Filter '*.lnk' -File -ErrorAction SilentlyContinue | Select-Object -First 2000 | ForEach-Object {
        try {
          $link = $ws.CreateShortcut($_.FullName)
          if (!$link.Arguments -and $link.TargetPath -like '*.exe') {
            @{name=$_.BaseName; target=$link.TargetPath}
          }
        } catch { $issues++ }
      }
    }
  } catch { $issues++ }
  foreach ($base in 'HKCU:\Software','HKLM:\Software','HKLM:\Software\WOW6432Node') {
    $p = $base + '\Microsoft\Windows\CurrentVersion\App Paths'
    try {
      if (Test-Path -LiteralPath $p) {
        Get-ChildItem -LiteralPath $p | ForEach-Object {
          $v = $_.GetValue('')
          if ($v -is [string]) {
            $file = $v.Trim().Trim('"')
            if ($file -like '*.exe') { @{name=[IO.Path]::GetFileNameWithoutExtension($file);target=$file} }
          }
        }
      }
    } catch { $issues++ }
  }
  try {
    Get-StartApps | Where-Object { $_.AppID -like '*!*' } | ForEach-Object {
      @{name=$_.Name; target=$_.AppID; store=$true}
    }
  } catch { $issues++ }
)
@{items=$items; issues=$issues} | ConvertTo-Json -Depth 4 -Compress
`;

const aumid = /^[a-z0-9.-]+_[a-z0-9]{13}![a-z0-9.-]+$/i;
const excluded =
  /卸载|安装程序|更新程序|修复工具|unins|uninstall|setup|installer|updater|crashpad|crashreport|helper|^update$|^install$|^remove$/i;
const host =
  /^(?:cmd|powershell(?:_ise)?|pwsh|wscript|cscript|mshta|rundll32|regsvr32|msiexec|shutdown|reg|explorer|conhost|wt|wsl|bash|node|pythonw?\d*)$/i;
function validExe(target: string) {
  if (
    !/^[a-z]:\\[^:"<>|?*\x00-\x1f/]+\.exe$/i.test(target) ||
    path.normalize(target) !== target ||
    /\\(?:temp|downloads|\$recycle\.bin)\\/i.test(target)
  )
    return false;
  const stem = path.parse(target).name;
  return !excluded.test(stem) && !host.test(stem);
}

async function present(target: string) {
  if (!validExe(target)) return false;
  try {
    const stat = await fs.lstat(target);
    return (
      stat.isFile() &&
      (await fs.realpath(target)).toLowerCase() === target.toLowerCase()
    );
  } catch (e: any) {
    if (["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(e.code)) return false;
    throw e;
  }
}

export async function windowsApps(signal: AbortSignal) {
  const root = process.env.SystemRoot;
  if (!root || process.platform !== "win32")
    throw Error("仅支持 Windows 应用目录");
  const { stdout } = await run(
    path.join(root, "System32/WindowsPowerShell/v1.0/powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-Command", inventory],
    {
      windowsHide: true,
      signal,
      timeout: 15000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: "utf8",
    },
  );
  const { items, issues } = JSON.parse(stdout.replace(/^\uFEFF/, ""));
  if (!Array.isArray(items)) throw Error("应用列表格式异常");
  const entries: Entry[] = [];
  for (let i = 0; i < items.length; i += 12) {
    signal.throwIfAborted();
    const batch = await Promise.all(
      items.slice(i, i + 12).map(async (item) => {
        if (typeof item?.target !== "string" || typeof item.name !== "string")
          return;
        if (
          item.store === true
            ? aumid.test(item.target)
            : await present(item.target)
        )
          return item;
      }),
    );
    entries.push(...batch.filter(Boolean));
  }
  for (const [name, exe] of [
    ["记事本", "notepad"],
    ["计算器", "calc"],
    ["画图", "mspaint"],
  ]) {
    const target = path.join(root, "System32", exe + ".exe");
    if (
      !entries.some((e) => e.name === name || e.name.toLowerCase() === exe) &&
      (await present(target))
    )
      entries.push({ name, target });
  }
  return { entries, partial: !!issues };
}

// Only on a miss: bounded breadth-first search, never the entire drive or arbitrary directories.
async function extraApps(signal: AbortSignal) {
  const roots = [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs"),
  ];
  const queue = roots
    .filter((p): p is string => !!p && /^[a-z]:\\.+/i.test(p))
    .map((dir) => ({ dir, depth: 0 }));
  const entries: Entry[] = [];
  for (let i = 0; i < queue.length && i < 1000 && entries.length < 3000; i++) {
    signal.throwIfAborted();
    const { dir, depth } = queue[i];
    try {
      for (const file of await fs.readdir(dir, { withFileTypes: true })) {
        if (
          file.isSymbolicLink() ||
          /^\.|^(?:WindowsApps|Common Files|node_modules|resources|locales|plugins|redist)$/i.test(
            file.name,
          )
        )
          continue;
        const target = path.join(dir, file.name);
        if (file.isDirectory() && depth < 3 && queue.length < 1000)
          queue.push({ dir: target, depth: depth + 1 });
        if (file.isFile() && validExe(target))
          entries.push({ name: path.parse(target).name, target });
      }
    } catch (e: any) {
      if (!["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(e.code)) throw e;
    }
  }
  return entries;
}

const groups = [
  ["微信", "wechat", "weixin"],
  ["企业微信", "wxwork"],
  ["腾讯qq", "qq"],
  ["chrome", "googlechrome", "谷歌浏览器"],
  ["msedge", "edge", "微软edge", "microsoftedge"],
  ["firefox", "火狐", "火狐浏览器"],
  ["visualstudiocode", "vscode"],
  ["photoshop", "ps", "adobephotoshop"],
  ["记事本", "notepad"],
  ["计算器", "calc", "calculator"],
  ["画图", "mspaint", "paint"],
  ["winword", "word"],
  ["powerpnt", "ppt", "powerpoint"],
  ["网易云音乐", "cloudmusic"],
];
const key = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/\.exe$/, "")
    .replace(/\s+/g, "");
function index(entries: Entry[]) {
  const byTarget = new Map<string, App>();
  for (const e of entries) {
    const name = e.name.trim();
    if (
      !name ||
      name.length > 90 ||
      /[\\/:\x00-\x1f\u202a-\u202e]/.test(name) ||
      excluded.test(name) ||
      !(e.store ? aumid.test(e.target) : validExe(e.target))
    )
      continue;
    const id = e.target.toLowerCase();
    let app = byTarget.get(id);
    if (!app) {
      app = { ...e, name, keys: [] };
      byTarget.set(id, app);
    }
    const keys = [key(name)];
    if (!e.store) keys.push(key(path.parse(e.target).name));
    for (const k of keys)
      app.keys.push(...(groups.find((g) => g.includes(k)) || [k]));
  }
  const apps = [...byTarget.values()];
  const counts = new Map<string, number>();
  for (const app of apps)
    counts.set(key(app.name), (counts.get(key(app.name)) || 0) + 1);
  const ordinals = new Map<string, number>();
  for (const app of apps) {
    const k = key(app.name);
    if (counts.get(k)! < 2) continue;
    const n = (ordinals.get(k) || 0) + 1;
    ordinals.set(k, n);
    app.name += `（${app.store ? "商店" : app.target[0] + "盘"} ${n}）`;
    app.keys.push(key(app.name));
  }
  return apps;
}

async function launch(entry: Entry, signal: AbortSignal) {
  const { store, target } = entry;
  if (store ? !aumid.test(target) : !(await present(target)))
    throw Error("入口已失效");
  signal.throwIfAborted();
  const exe = store
    ? path.join(process.env.SystemRoot!, "explorer.exe")
    : target;
  const args = store ? ["shell:AppsFolder\\" + target] : [];
  await new Promise<void>((resolve, reject) => {
    const env = { ...process.env };
    for (const k of Object.keys(env))
      if (
        /^(?:ELECTRON_RUN_AS_NODE|NODE_OPTIONS)$/i.test(k) ||
        /(?:^|_)(?:API_?KEY|TOKEN|SECRET|PASSWORD|ACCESS_KEY|PRIVATE_KEY|CREDENTIALS?)(?:_|$)/i.test(
          k,
        )
      )
        delete env[k];
    const child = spawn(exe, args, {
      shell: false,
      detached: true,
      stdio: "ignore",
      cwd: path.dirname(exe),
      env,
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

function locationQuery(text: string) {
  const question = text
    .replace(/[？?。！!]+$/, "")
    .replace(/^(?:找找|找|查查|查找|搜索|看看|查询)(?:一下)?\s*/, "")
    .replace(/^(?:我(?:的)?)?(?:电脑|本机)(?:上|里)?的?\s*/, "")
    .replace(/^(?:应用|软件|程序)\s*[:：]?\s*/, "");
  const match = question.match(
    /^(.+?)(?:吗)?[？?，,。\s]*的?\s*((?:安装)?(?:目录|路径|位置)(?:放|是|在)?|(?:安装|装)(?:在|到)?|在)\s*((?:哪(?:里|儿|个盘)?|什么位置)(?:了)?(?:来着)?|是什么)?$/,
  );
  if (!match) return;
  const [, name, kind, where] = match;
  const known = groups.some((group) => group.includes(key(name)));
  if (
    !kind.includes("安装") &&
    !kind.startsWith("装") &&
    !known &&
    !/软件|应用|程序|\.exe\b/i.test(text)
  )
    return;
  if (!where && !/目录|路径|位置/.test(kind)) return;
  return name;
}

export function appCommand(text: string) {
  if (text.length > 140) return;
  const s = text
    .trim()
    .replace(
      /^(?:(?:小?青雀|雀儿|雀雀)(?:啊|呀|诶)?[，, ]*)?(?:麻烦你|麻烦|可以|请你|请)?\s*(?:帮我|给我|替我)?\s*/,
      "",
    )
    .replace(/[。！!]+$/, "");
  const open =
    s.match(
      /^(?:打开|启动|运行|开一下|调起)(?:一下)?\s*(.+?)\s*(?:吧|呀|呗|啦)?$/,
    ) ||
    s.match(/^把\s*(.+?)\s*(?:打开|启动)(?:一下)?(?:吧|呀)?$/) ||
    s.match(/^(?:open|launch)\s+(.+)$/i);
  const search = s.match(
    /^(?:查找|搜索|找一下|找找)(?:一下)?(?:本机|电脑上)?(?:应用|软件)\s*[:：]?\s*(.+)$/,
  );
  const locate = !open ? locationQuery(s) : undefined;
  const name = (open?.[1] || locate || search?.[1])
    ?.trim()
    .replace(/^[“「"](.+)[”」"]$/, "$1");
  if (
    !name ||
    !key(name) ||
    name.length > 100 ||
    /[\\/:;|&<>"`$?？,，。！!\x00-\x1f]|(?:别|不要|如何|怎么|是否|然后|并且|的话|好吗|可以吗|吗$|\s-)/.test(
      name,
    )
  )
    return;
  return { name, open: !!open, locate: !!locate };
}

export class AppCatalog {
  private controller = new AbortController();
  private cache?: Promise<{ apps: App[]; partial: boolean }>;
  private extra?: Promise<App[]>;
  private expires = 0;
  private load: typeof windowsApps;
  private fallback: typeof extraApps;
  private start: typeof launch;
  constructor(load = windowsApps, fallback = extraApps, start = launch) {
    this.load = load;
    this.fallback = fallback;
    this.start = start;
  }
  clear() {
    this.controller.abort();
    this.controller = new AbortController();
    this.cache = undefined;
    this.extra = undefined;
  }
  warm() {
    if (!this.cache || Date.now() >= this.expires) {
      const signal = this.controller.signal;
      this.expires = Date.now() + 300000;
      this.extra = undefined;
      this.cache = this.load(signal)
        .then(({ entries, partial }) => ({ apps: index(entries), partial }))
        .catch(() => {
          if (!signal.aborted) this.expires = Date.now() + 30000;
          return { apps: [] as App[], partial: true };
        });
    }
    return this.cache;
  }
  private async match(query: string, signal: AbortSignal) {
    const q = key(query);
    if (!q || q.length > 100 || /[\\/:*?\x00-\x1f]/.test(q))
      throw Error("请提供应用名称，不要传路径");
    signal.throwIfAborted();
    const scope = this.controller.signal;
    let { apps, partial } = await this.warm();
    signal.throwIfAborted();
    scope.throwIfAborted();
    const exact = (app: App) => app.keys.includes(q);
    const near = (app: App) => app.keys.some((k) => k.includes(q));
    let hits = apps.filter(exact);
    if (!hits.length) {
      try {
        this.extra ??= this.fallback(scope).then(index);
        const extra = await this.extra;
        const known = new Set(apps.map((a) => a.target.toLowerCase()));
        apps = apps.concat(
          extra.filter((a) => !known.has(a.target.toLowerCase())),
        );
        hits = apps.filter(exact);
      } catch {
        partial = true;
      }
      scope.throwIfAborted();
      signal.throwIfAborted();
    }
    const byName = hits.filter((a) => key(a.name) === q);
    if (byName.length) hits = byName;
    const options = hits.length ? hits : apps.filter(near);
    return {
      names: options.slice(0, 5).map((a) => a.name),
      partial,
      unique: hits.length === 1 ? hits[0] : undefined,
    };
  }
  async find(query: string, signal: AbortSignal) {
    const { names, partial } = await this.match(query, signal);
    return { names, partial };
  }
  async command(
    request: NonNullable<ReturnType<typeof appCommand>>,
    cfg: Permissions,
    signal: AbortSignal,
    log: (action: string) => void,
  ) {
    const answer = (text: string, emoji = "focus", split = true) => ({
      content: split ? splitReply([text]).join("\n") : text,
      emoji,
    });
    if (cfg.appSearch !== true)
      return answer("在「工具与权限」开启本机应用搜索后，我就能帮你找啦。");
    if (request.open && cfg.appOpen !== true)
      return answer(
        "先在「工具与权限」开启「按指令打开应用」吧，之后不用逐次确认。",
      );
    log("find_app");
    const { names, unique, partial } = await this.match(request.name, signal);
    signal.throwIfAborted();
    if (!names.length)
      return answer(
        partial
          ? "部分应用目录读取失败，暂时没找到。"
          : "常用位置里没找到这个应用，可能是便携版或还没装。",
        "shy",
      );
    if (!request.open) {
      if (request.locate && unique)
        return answer(
          unique.store
            ? `找到了${unique.name}。这是商店应用，没有普通可见的 EXE 安装目录。`
            : `找到了${unique.name}。\n安装目录：${path.dirname(unique.target)}\n启动文件：${unique.target}`,
          "happy",
          false,
        );
      if (request.locate)
        return answer(
          "找到多个匹配项；请补充完整软件名再查路径：" + names.join("、"),
        );
      return answer("找到了：" + names.join("、"), "happy");
    }
    if (!unique)
      return answer("还没启动。请说「打开+完整名称」：" + names.join("、"));
    if (!cfg.appSearch || !cfg.appOpen) throw Error("应用权限已撤销");
    log("open_app");
    try {
      await this.start(unique, signal);
      return answer(`已请求启动${unique.name}。`, "happy");
    } catch {
      signal.throwIfAborted();
      this.clear();
      return answer(
        "启动失败了，可能已移动或需要额外权限。下次会重新查找。",
        "shy",
      );
    }
  }
}

export const appCatalog = new AppCatalog();
