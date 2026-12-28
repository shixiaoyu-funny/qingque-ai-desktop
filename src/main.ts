import {
  fresh,
  fields,
  manage,
  manual as manualDress,
  restoreBook,
  tick,
  type Book,
} from "./wardrobeBook.ts";
import {
  app,
  safeStorage,
  BrowserWindow,
  screen,
  Menu,
  Tray,
  nativeImage,
  dialog,
  globalShortcut,
  ipcMain,
  session,
  shell,
  powerMonitor,
} from "electron";
import fs from "node:fs";
import path from "node:path";
import { backup } from "node:sqlite";
import { Providers } from "./providers.ts";
import { qwenBeijing, listModels, isDeepSeek, builtin } from "./llm.ts";
import { Store } from "./store.ts";
import {
  context,
  readDashScope,
  readKey,
  balance,
  request,
  runLoop,
} from "./agent.ts";
import { fullscreen, toolbox } from "./tools.ts";
import { appCatalog, appCommand } from "./apps.ts";
import { upgradePersona } from "./persona.ts";
import { defaults, faces, clamp, isNight } from "./common.ts";
import {
  captionLayout,
  anchorResize,
  fitBounds,
  homeBounds,
  petSize,
  sizePercent,
} from "./geometry.ts";
import { cleanCloset } from "./closet.ts";
import { readGarments } from "./outfitImport.ts";
let costume = { revision: 0, count: 0 };
const qa = process.argv.includes("--preview-test");
const base = path.resolve(__dirname, "../dist");
const appFolder = path.dirname(process.execPath);
const portable =
  process.env.PORTABLE_EXECUTABLE_DIR ||
  (app.isPackaged && fs.existsSync(path.join(appFolder, "portable.flag"))
    ? appFolder
    : "");
// Keep existing installations on their original profile, including Electron storage.
if (!qa && !portable) {
  const legacy = path.join(app.getPath("appData"), "青雀 · 再眯一刻");
  const hasProfile = (dir: string) =>
    ["qingque.db", "settings.json", "llm.json"].some((file) =>
      fs.existsSync(path.join(dir, "profile", file)),
    );
  if (!hasProfile(app.getPath("userData")) && hasProfile(legacy))
    app.setPath("userData", legacy);
}
const data = qa
  ? path.resolve("qa")
  : portable
    ? path.join(portable, "QingqueData")
    : path.join(app.getPath("userData"), "profile");
fs.mkdirSync(data, { recursive: true });
if (qa || portable) app.setPath("userData", data);
if (qa) {
  app.commandLine.appendSwitch("enable-unsafe-swiftshader");
  app.commandLine.appendSwitch("disable-background-timer-throttling");
}
if (!qa && !app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(init)
    .catch((e) => {
      console.error(e);
      app.exit(1);
    });
let providers: Providers;
let ready = false;
function refreshProvider() {
  key = "";
  ready = false;
  funds = null;
  try {
    key = providers.key;
    ready =
      !!key ||
      (providers.active.id !== builtin.id &&
        providers.active.base !== qwenBeijing);
  } catch {}
}
let db: Store,
  key = "",
  pet: BrowserWindow,
  studio: BrowserWindow | undefined,
  bubble: BrowserWindow | undefined,
  tray: Tray;
let cfg = { ...defaults },
  busy = "",
  error = "",
  warning = "",
  memoryError = "",
  stream = "",
  face = "default",
  task: AbortController | undefined,
  keeper: AbortController | undefined;
let manual = false,
  game = false,
  ignored = false,
  hit = true,
  drag: any = null,
  reset: any,
  timer: any,
  dir = "",
  funds: any = null,
  id = 0,
  temp = false,
  volatile: any[] = [],
  log: string[] = [];
const config = path.join(data, "settings.json");
import { MAX_IMAGES } from "./common.ts";
let pending: { q: string; picture?: string[] } | undefined;
const temporaryImages = new Map<number, string[]>();
function checkPicture(value: unknown): asserts value is string {
  if (typeof value !== "string" || value.length > 8000030)
    throw Error("图片不能超过 6 MB");
  const header = /^data:image\/(png|jpeg|webp);base64,/.exec(value);
  if (!header) throw Error("只支持 PNG、JPEG、WebP");
  const body = value.slice(header[0].length);
  if (
    !body.length ||
    body.length > 8000000 ||
    body.length % 4 !== 0 ||
    /[^a-zA-Z0-9+/=]/.test(body)
  )
    throw Error("图片内容无效，请重新选择");
  const bytes = Buffer.from(body.slice(0, 24), "base64");
  const signature =
    header[1] === "png"
      ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : header[1] === "jpeg"
        ? bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        : bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP";
  if (!signature) throw Error("图片格式与内容不一致，请重新选择");
}
function emit(...args: any[]) {
  for (const w of BrowserWindow.getAllWindows())
    if (w !== caption && !w.isDestroyed())
      w.webContents.send("update", ...args);
}
function usage() {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const sum = (sql: string, ...args: any[]) =>
    db.one(
      "select count(*) n,sum(input) i,sum(output) o,sum(cached) c from usage where " +
        sql,
      ...args,
    );
  return {
    today: sum("stamp>=?", midnight),
    month: sum(
      "stamp>=?",
      new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
    ),
    chat: sum("chat=?", id),
    jobs: sum("kind!='对话'"),
  };
}
let welcomePending = false;
const aboutLinks = new Map(
  Object.entries({
    author: "https://space.bilibili.com/517323821",
    project: "https://github.com/shixiaoyu-funny/qingque-ai-desktop",
    langcore: "https://github.com/Misakago/langcore-live2d-studio",
    player: "https://github.com/banana-live2d/banana-live2d-player",
    policy: "https://www.bilibili.com/opus/1089707102255972370",
  }),
);
function state() {
  return {
    welcomePending,
    cfg,
    costume,
    wardrobe,
    id,
    temp,
    chats: db.chats(),
    rows: temp ? volatile : db.history(id),
    pending: pending
      ? {
          q: pending.q,
          imageCount: pending.picture?.length || 0,
          imageSource: pending.picture ? "pending" : null,
          id: 0,
        }
      : null,
    mem: db.all("select * from memory order by pin desc,stamp desc"),
    funds,
    usage: usage(),
    hasKey: ready,
    providers: providers.publicInfo(),
    model: providers.active.model,
    host: new URL(providers.active.base).host,
    deepseek: isDeepSeek(providers.active.base),
    dir,
    face,
    busy,
    error,
    warning,
    memoryError,
    stream,
    log,
    qa,
  };
}
function sync() {
  emit("state", state());
}
function express(name: string, ms = 4500) {
  clearTimeout(reset);
  face = Object.hasOwn(faces, name) ? name : "default";
  emit("face", face);
  if (face !== "default" && ms)
    reset = setTimeout(() => express("default"), ms);
}
function bootLog(role: string, stage: string) {
  try {
    fs.appendFileSync(
      path.join(data, "startup.log"),
      new Date().toISOString() + " 1.0.1 " + role + " " + stage + "\n",
    );
  } catch {}
}
function windowFor(role: string, opts: any, page = "首页") {
  const w = new BrowserWindow({
    show: false,
    autoHideMenuBar: true,
    ...opts,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: role === "studio" && !qa,
      devTools: !app.isPackaged,
    },
  });
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  if (qa)
    w.webContents.on("console-message", (_e, d: any) => console.log(d.message));
  bootLog(role, "start");
  w.webContents.on("preload-error", () => bootLog(role, "preload-error"));
  w.webContents.on("render-process-gone", (_, d) =>
    bootLog(role, "renderer-" + d.reason),
  );
  w.webContents.on("did-fail-load", (_, n) => bootLog(role, "load-" + n));
  w.webContents.on("console-message", (_e, d: any, legacy?: string) => {
    const line = d?.message ?? legacy ?? "";
    if (/^QQ_BOOT:[a-z-]+$/.test(line)) bootLog(role, line.slice(8));
  });
  w.webContents.once("did-finish-load", () => bootLog(role, "document-ready"));
  w.loadFile(path.join(base, "index.html"), { query: { role, page } }).catch(
    () => bootLog(role, "navigation-failed"),
  );
  return w;
}
function titleColors(dark: boolean) {
  return dark
    ? { color: "#12231f", symbolColor: "#dbefe6" }
    : { color: "#f5f8f6", symbolColor: "#214a40" };
}
function open(page = "首页") {
  if (!studio || studio.isDestroyed()) {
    studio = windowFor(
      "studio",
      {
        width: 1150,
        height: 790,
        minWidth: 890,
        minHeight: 640,
        backgroundColor: titleColors(isNight(cfg.theme)).color,
        titleBarStyle: "hidden",
        titleBarOverlay: {
          ...titleColors(isNight(cfg.theme)),
          height: 38,
        },
      },
      page,
    );
    const w = studio;
    w.on("closed", () => {
      welcomePending = false;
      studio = undefined;
    });
    w.webContents.once("did-finish-load", () => {
      w.webContents.send("update", "page", page);
      if (!qa) w.show();
    });
  } else {
    studio.webContents.send("update", "page", page);
    if (!qa) {
      studio.show();
      studio.focus();
    }
  }
}
let caption: BrowserWindow | undefined;
let captionText = "",
  captionReady = false;
let captionTimeout: ReturnType<typeof setTimeout> | undefined;
function clearCaption() {
  clearTimeout(captionTimeout);
  captionText = "";
  caption?.hide();
}
function placeCaption() {
  if (!caption || !captionReady || !captionText || manual || game) return;
  const b = pet.getBounds();
  const { bounds, font, tip, lines } = captionLayout(
    b,
    screen.getDisplayMatching(b).workArea,
    cfg.heightPercent,
    cfg.font,
    captionText,
  );
  caption.setBounds(bounds);
  caption.webContents.send("update", "caption", {
    lines,
    width: bounds.width,
    height: bounds.height,
    font,
    tip,
  });
  if (!qa && !caption.isVisible()) caption.showInactive();
}
function speak(text: string) {
  if (!text.trim() || manual || game) return;
  clearTimeout(captionTimeout);
  captionText = text;
  if (!caption) {
    caption = windowFor("caption", {
      width: 310,
      height: 100,
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      resizable: false,
      alwaysOnTop: cfg.top,
    });
    caption.setIgnoreMouseEvents(true);
    caption.on("closed", () => {
      caption = undefined;
      captionReady = false;
    });
  }
  placeCaption();
}
let chatMoved = false;
function placeBubble() {
  if (!bubble || chatMoved) return;
  const b = pet.getBounds(),
    d = screen.getDisplayMatching(b).workArea;
  const left = b.x - 350;
  bubble.setPosition(
    Math.round(
      clamp(left > d.x ? left : b.x + b.width - 8, d.x, d.x + d.width - 350),
    ),
    Math.round(clamp(b.y + 20, d.y, d.y + d.height - 282)),
  );
}
function talk() {
  if (!bubble) {
    bubble = windowFor("bubble", {
      width: 350,
      height: 282,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
    });
    bubble.on("will-move", () => {
      chatMoved = true;
    });
    bubble.on("closed", () => {
      chatMoved = false;
      bubble = undefined;
    });
  }
  placeBubble();
  bubble.show();
  bubble.focus();
  bubble.webContents.send("update", "focus");
}
function visibility() {
  const hide = manual || game;
  if (hide) {
    clearCaption();
    pet.hide();
    bubble?.hide();
    drag = null;
    task?.abort();
  } else if (!qa) pet.showInactive();
  emit("pause", hide);
  tray?.setContextMenu(menu());
}
const positionKey = "pet-position-v2";
function applyBounds(b: Electron.Rectangle, save = true) {
  pet.setBounds(b);
  placeCaption();
  if (save) db.put(positionKey, JSON.stringify([b.x, b.y]));
  placeBubble();
}
function restorePosition() {
  const saved = JSON.parse(db.get(positionKey) || "null");
  if (!saved) {
    applyBounds(
      homeBounds(screen.getPrimaryDisplay().workArea, cfg.heightPercent),
    );
    return;
  }
  const [x, y] = saved;
  const a = screen.getDisplayMatching({
    x,
    y,
    ...petSize(screen.getPrimaryDisplay().workArea, cfg.heightPercent),
  }).workArea;
  applyBounds(
    fitBounds({ x, y, ...petSize(a, cfg.heightPercent) }, a, false, true),
  );
}
function moveDrag(p: Electron.Point, end: boolean) {
  const { b, p: start } = drag;
  const a = screen.getDisplayMatching({ ...p, width: 1, height: 1 }).workArea;
  const next = anchorResize(b, petSize(a, cfg.heightPercent), start);
  next.x += p.x - start.x;
  next.y += p.y - start.y;
  applyBounds(fitBounds(next, a, end && cfg.snap, true), end);
}
function pass() {
  const value = cfg.pass || (!drag && !hit);
  if (value !== ignored) {
    pet.setIgnoreMouseEvents(value, { forward: true });
    ignored = value;
  }
}
function shortcuts() {
  globalShortcut.unregisterAll();
  warning = "";
  for (const [acc, fn] of [
    [
      cfg.hotkey,
      () => {
        manual = !manual;
        visibility();
      },
    ],
    [cfg.stopkey, () => task?.abort()],
  ] as const) {
    try {
      if (!globalShortcut.register(acc, fn)) throw Error();
    } catch {
      warning += " 快捷键不可用 " + acc;
    }
  }
}
let wardrobe = fresh(),
  firstWardrobeTick = true;
const wardrobeSlot = "wardrobe-1";
function storeBook(next: Book) {
  db.put(wardrobeSlot, JSON.stringify(next));
  wardrobe = next;
}
function wardrobeTick() {
  if (qa || quitting || task || busy || drag || manual || game) return;
  try {
    const b = structuredClone(wardrobe),
      now = new Date();
    const result = tick(b, cfg, costume.revision, now, firstWardrobeTick);
    firstWardrobeTick = false;
    if (JSON.stringify(b) === JSON.stringify(wardrobe)) return;
    storeBook(b);
    if (result?.dress) change(result.dress, undefined, true);
    else sync();
    if (result?.message) {
      speak(result.message);
      setTimeout(() => {
        if (captionText === result.message) clearCaption();
      }, 12000);
    }
  } catch {
    warning = "自动换装未完成，请检查本地存储。";
  }
}
function change(p: any, cursor?: Electron.Point, automatic = false) {
  if (!qa && !automatic && fields.some((k) => Object.hasOwn(p, k))) {
    const b = structuredClone(wardrobe);
    manualDress(b, new Date());
    storeBook(b);
  }
  const old = { ...cfg };
  for (const k of Object.keys(p))
    if (Object.hasOwn(defaults, k) && typeof p[k] === typeof defaults[k]) {
      if (
        typeof p[k] === "number" &&
        (!Number.isFinite(p[k]) || p[k] < 0 || p[k] > 10000)
      )
        continue;
      cfg[k] = p[k];
    }
  cleanCloset(cfg, !!costume.count);
  cfg.heightPercent = sizePercent(cfg.heightPercent);
  cfg.opacity = clamp(cfg.opacity, 25, 100);
  for (const k of [
    "batch",
    "compress",
    "steps",
    "budget",
    "summaryTokens",
    "keep",
  ])
    cfg[k] = Math.max(1, Math.floor(cfg[k]));
  if (!qa) {
    if (!cfg.vision) cfg.control = false;
    if (!cfg.appSearch) cfg.appOpen = false;
    if (old.appSearch !== cfg.appSearch) {
      if (cfg.appSearch) void appCatalog.warm();
      else appCatalog.clear();
    }
    if (old.launch !== cfg.launch)
      app.setLoginItemSettings({
        openAtLogin: cfg.launch,
        path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath,
        args: app.isPackaged ? [] : [app.getAppPath()],
      });
    if (old.hotkey !== cfg.hotkey || old.stopkey !== cfg.stopkey) shortcuts();
    if (old.heightPercent !== cfg.heightPercent) {
      const b = pet.getBounds();
      const a = screen.getDisplayMatching(b).workArea;
      const partial =
        b.x < a.x ||
        b.y < a.y ||
        b.x + b.width > a.x + a.width ||
        b.y + b.height > a.y + a.height;
      const next = anchorResize(b, petSize(a, cfg.heightPercent), cursor);
      applyBounds(fitBounds(next, a, false, partial));
    }
    if (old.game && !cfg.game) {
      game = false;
      visibility();
    }
    if (
      ["files", "system", "control", "vision", "appSearch", "appOpen"].some(
        (k) => old[k] && !cfg[k],
      )
    )
      task?.abort();
    pet.setOpacity(cfg.opacity / 100);
    pet.setAlwaysOnTop(cfg.top);
    caption?.setAlwaysOnTop(cfg.top);
    if (old.font !== cfg.font) placeCaption();
    if (old.mirror && !cfg.mirror && task) task.abort();
    if (old.tts && !cfg.tts && playback) task?.abort();
    pass();
    fs.writeFileSync(config + ".tmp", JSON.stringify(cfg, null, 2));
    fs.renameSync(config + ".tmp", config);
    tray.setContextMenu(menu());
  }
  sync();
}
function menu() {
  return Menu.buildFromTemplate([
    { label: "打开工作台", click: () => open() },
    { label: "和青雀聊天", click: talk },
    { label: "衣橱与配饰", click: () => open("装扮") },
    {
      label: "表情",
      submenu: Object.entries(faces).map(([k, label]) => ({
        label,
        click: () => express(k),
      })),
    },
    ...Object.entries({
      lock: "锁定位置",
      pass: "鼠标穿透",
      follow: "眼神跟随",
      top: "总在最前",
    }).map(([k, label]) => ({
      label,
      type: "checkbox" as const,
      checked: cfg[k],
      click: () => change({ [k]: !cfg[k] }),
    })),
    {
      label: manual ? "显示青雀" : "暂时隐藏",
      click: () => {
        manual = !manual;
        visibility();
      },
    },
    {
      label: "召回主屏",
      click: () => {
        manual = false;
        const a = screen.getPrimaryDisplay().workArea;
        change({ pass: false });
        applyBounds(homeBounds(a, cfg.heightPercent));
        visibility();
      },
    },
    { label: "停止任务", click: () => task?.abort() },
    { type: "separator" },
    { label: "退出青雀", click: () => app.quit() },
  ]);
}
async function maintain() {
  if (keeper || !ready || qa) return;
  const selected = providers.active,
    token = key;
  const c = (keeper = new AbortController());
  try {
    await db.maintain(cfg, async (kind, input, chat, max_output_tokens) => {
      c.signal.throwIfAborted();
      const r = await request(
        token,
        db,
        { input, max_output_tokens, reasoning: { effort: "none" } },
        chat,
        kind,
        c.signal,
        selected,
      );
      c.signal.throwIfAborted();
      return r.text;
    });
    memoryError = "";
  } catch (e: any) {
    if (!c.signal.aborted) memoryError = e.message;
  } finally {
    keeper = undefined;
    sync();
  }
}
import { fileToolLabels } from "./common.ts";
import { asksForDesktop, captureScope, allowsCaptureTool } from "./desktop.ts";
import { asksAboutSelf, mirrorKey, attachLook } from "./mirror.ts";
import { prepareImages, clearVision } from "./vision.ts";
import { deliver } from "./delivery.ts";
let utteranceId = 0;
let playback: { id: number; done: (ok: boolean) => void } | undefined;
function playLine(text: string, signal: AbortSignal) {
  return new Promise<boolean>((resolve, reject) => {
    const id = ++utteranceId;
    const stop = () => {
      if (!pet.isDestroyed()) pet.webContents.send("update", "silence");
      finish(
        false,
        signal.aborted ? signal.reason : Error("语音播放超时，已停止"),
      );
    };
    function finish(ok: boolean, reason?: Error) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", stop);
      playback = undefined;
      if (reason) reject(reason);
      else resolve(ok);
    }
    const timeout = setTimeout(stop, 60000);
    playback = { id, done: finish };
    signal.addEventListener("abort", stop, { once: true });
    pet.webContents.send("update", "readLine", { id, text });
  });
}
let mirrorId = 0;
let mirrorRequest: { id: number; finish: (url?: string) => void } | undefined;
function currentPortrait(signal: AbortSignal) {
  return new Promise<string | undefined>((resolve) => {
    if (
      signal.aborted ||
      manual ||
      game ||
      pet.isDestroyed() ||
      !pet.isVisible()
    )
      return resolve(undefined);
    const id = ++mirrorId;
    function stop() {
      finish();
    }
    function finish(url?: string) {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      mirrorRequest = undefined;
      if (!url && !pet.isDestroyed())
        pet.webContents.send("update", "cancelMirror", id);
      resolve(url);
    }
    const timer = setTimeout(stop, 3500);
    signal.addEventListener("abort", stop, { once: true });
    mirrorRequest = { id, finish };
    pet.webContents.send("update", "mirror", id);
  });
}
async function ask(q: string, raw?: string | string[], retry = false) {
  if (task) throw Error("请等当前回复结束");
  if (!q?.trim() || q.length > 24000)
    throw Error("请发送 1 到 24000 字符的消息");
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  if (list.length > MAX_IMAGES) throw Error("每条消息最多上传 15 张图片");
  for (const url of list) checkPicture(url);
  const picture = list.length ? list : undefined;
  // Only the current, plain user message can start an app. Never replay history or a tool output.
  const direct = !retry && !picture ? appCommand(q) : undefined;
  if (!direct && !ready) throw Error("请在智能体页面配置语言模型和密钥");
  if (!temp && !db.one("select id from chats where id=?", id))
    throw Error("当前会话不存在");
  const job = (task = new AbortController()),
    signal = job.signal;
  pending = retry ? undefined : { q, picture };
  const chat = id;
  error = "";
  stream = "";
  log = [];
  clearCaption();
  busy = "正在输入…";
  express("focus", 0);
  sync();
  try {
    const previous = temp
      ? volatile.at(-1)?.q
      : db.one("select q from turns where chat=? order by id desc limit 1", id)
          ?.q;
    const self = !direct && asksAboutSelf(q, previous);
    const scope = captureScope(q);
    const desktopRequested =
      cfg.vision &&
      !self &&
      !retry &&
      !picture &&
      ready &&
      asksForDesktop(q) &&
      !(cfg.control && /点击|单击|双击|右击|右键|鼠标|滚动|点一下/.test(q));
    const tools = toolbox(
      cfg,
      key,
      dir,
      signal,
      () => usage().today,
      providers.active.base,
    );
    tools.available = tools.available.filter((t) =>
      allowsCaptureTool(self ? "none" : scope, t.name),
    );
    if (warning.includes(cfg.stopkey))
      tools.available = tools.available.filter((t) => t.name !== "mouse");
    if (retry) tools.available = [];
    const history = direct
      ? []
      : context(
          db,
          id,
          q,
          cfg,
          picture,
          temp ? volatile : undefined,
          temporaryImages,
          retry,
        );
    await prepareImages(history, signal);
    let look = "";
    if (self) {
      let url: string | undefined;
      if (ready && cfg.mirror && scope === "normal") {
        busy = "正在看自己的装扮";
        sync();
        url = await currentPortrait(signal);
        signal.throwIfAborted();
        if (url) log.push("mirror");
      }
      look = attachLook(history, cfg, url);
      busy = "正在输入…";
      sync();
    }
    const r = direct
      ? await appCatalog.command(direct, cfg, signal, (name) => {
          log.push(name);
          busy = name === "find_app" ? "正在查找本机应用" : "正在启动应用";
          sync();
        })
      : await runLoop({
          signal,
          input: history,
          look,
          desktopRequested,
          cfg,
          ...tools,
          log: (name: string) => {
            log.push(name);
            busy = fileToolLabels[name]
              ? "正在" + fileToolLabels[name]
              : name === "desktop"
                ? "正在查看主屏"
                : name === "observe"
                  ? "正在查看活动窗口"
                  : name === "mouse"
                    ? "正在操作鼠标"
                    : name === "find_app"
                      ? "正在查找本机应用"
                      : "调用工具 · " + name;
            sync();
          },
          send: (body: any) =>
            request(
              key,
              db,
              body,
              temp ? 0 : chat,
              "对话",
              signal,
              providers.active,
            ),
        });
    signal.throwIfAborted();
    busy = "正在输入…";
    sync();
    await deliver(
      direct?.locate ? r.content.split("\n")[0] : r.content,
      signal,
      (line, visible, first) => {
        stream = visible;
        emit("stream", stream);
        if (first) express(r.emoji);
        speak(line);
      },
      cfg.tts ? (line) => playLine(line, signal) : undefined,
    );
    signal.throwIfAborted();
    if (retry) {
      if (temp)
        Object.assign(volatile.at(-1), { a: r.content, emoji: r.emoji });
      else
        db.run(
          "update turns set a=?,emoji=? where id=(select max(id) from turns where chat=?)",
          r.content,
          r.emoji,
          id,
        );
    } else if (temp) {
      const turnId = Date.now();
      if (picture) temporaryImages.set(turnId, picture);
      volatile.push({
        id: turnId,
        imageCount: picture?.length || 0,
        imageSource: picture ? "sent" : null,
        q,
        a: r.content,
        emoji: r.emoji,
        tools: JSON.stringify(log),
      });
    } else db.add(chat, q, r, log, cfg.auto, picture);
    captionTimeout = setTimeout(clearCaption, cfg.bubble * 1000);
    if (!temp && !direct?.locate) void maintain();
    return { sent: true };
  } catch (e: any) {
    clearCaption();
    error = signal.aborted ? "任务已停止" : e.message;
    express("default");
  } finally {
    pending = undefined;
    task = undefined;
    busy = "";
    stream = "";
    sync();
  }
}
async function backupData() {
  const folder = path.join(data, "backups", String(Date.now()));
  fs.mkdirSync(folder, { recursive: true });
  await backup(db.db, path.join(folder, "qingque.db"));
  fs.writeFileSync(
    path.join(folder, "settings.json"),
    JSON.stringify({
      ...cfg,
      vision: false,
      control: false,
      files: false,
      appOpen: false,
    }),
  );
  return folder;
}
async function command(
  sender: Electron.WebContents,
  k: string,
  a: any,
  b: any,
) {
  if (
    k === "mirrorFrame" &&
    sender === pet?.webContents &&
    mirrorRequest &&
    a === mirrorRequest.id
  ) {
    if (
      cfg.mirror &&
      b?.key === mirrorKey(cfg, costume.revision) &&
      typeof b.url === "string" &&
      b.url.length <= 8000000 &&
      b.url.startsWith("data:image/png;base64,")
    )
      mirrorRequest.finish(b.url);
    else mirrorRequest.finish();
    return;
  }
  if (sender === caption?.webContents && k === "captionReady") {
    captionReady = true;
    placeCaption();
    return;
  }
  if (sender === studio?.webContents && k === "themeColor") {
    studio?.setTitleBarOverlay(titleColors(!!a));
    return;
  }
  if (![pet, studio, bubble].some((w) => w && w.webContents === sender))
    throw Error("未知窗口");
  if (
    k === "readDone" &&
    sender === pet.webContents &&
    playback &&
    playback.id === a
  ) {
    playback.done(b === true);
    return;
  }
  if (k === "state") return state();
  if (k === "wardrobe") {
    if (sender !== studio?.webContents || qa) throw Error("请在工作台使用衣橱");
    const next = structuredClone(wardrobe);
    const result = manage(next, cfg, costume.revision, a, b);
    if (result.dress) change(result.dress);
    else if (!result.text) {
      storeBook(next);
      sync();
    }
    return result;
  }
  if (
    ["models", "applyProvider", "removeProvider", "resetProvider"].includes(k)
  ) {
    if (sender !== studio?.webContents || qa) throw Error("请在工作台中配置");
    if (k === "models") {
      const { p, key: token } = providers.resolve(a, false);
      return listModels(p.base, token);
    }
    if (task) throw Error("请先结束当前回复再切换模型");
    if (k === "applyProvider") providers.apply(a);
    if (k === "removeProvider") providers.remove(a);
    if (k === "resetProvider") providers.reset();
    keeper?.abort();
    refreshProvider();
    sync();
    return true;
  }
  if (k === "messageImage" || k === "removePicture") {
    if (sender !== studio?.webContents && sender !== bubble?.webContents)
      throw Error("不支持的窗口");
    if (!a || a.chat !== id || a.temp !== temp || !Number.isSafeInteger(a.turn))
      throw Error("会话已切换");
    const index = a.index ?? 0;
    if (!Number.isInteger(index) || index < 0 || index >= MAX_IMAGES)
      throw Error("图片序号无效");
    if (k === "messageImage")
      return a.turn === 0
        ? pending?.picture?.[index]
        : temp
          ? temporaryImages.get(a.turn)?.[index]
          : db.image(id, a.turn, index);
    if (!a.turn || temp || sender !== studio?.webContents)
      throw Error("只能修改普通对话的图片");
    clearVision();
    db.run(
      "delete from turn_images where rowid=(select i.rowid from turn_images i join turns t on i.turn=t.id where t.id=? and t.chat=? order by i.slot limit 1 offset ?)",
      a.turn,
      id,
      index,
    );
    sync();
    return true;
  }
  if (k === "garments") return JSON.parse(db.get("garments-v1") || "{}");
  if (k === "importClothes" && !qa && studio?.webContents === sender) {
    const files = await dialog.showOpenDialog({
      title: "选择已对齐的服装图层",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "服装 PNG", extensions: ["png"] }],
    });
    if (files.canceled || !files.filePaths.length) return null;
    const textures = readGarments(
      files.filePaths,
      (b) => !nativeImage.createFromBuffer(b).isEmpty(),
    );
    const next = {
      revision: costume.revision + 1,
      count: Object.keys(textures).length,
    };
    db.tx(() => {
      db.put("garments-v1", JSON.stringify(textures));
      db.put("garment-info-v1", JSON.stringify(next));
    });
    costume = next;
    change({ outfit: "custom", bottom: "", shoes: "" });
    return next;
  }
  if (k === "hit") {
    hit = !!a;
    pass();
    return;
  }
  if (k === "open") {
    open(a);
    return;
  }
  if (k === "face") {
    express(a);
    return;
  }
  if (qa) return;
  if (k === "closeBubble") {
    bubble?.hide();
    return;
  }
  if (k === "talk") {
    talk();
    return;
  }
  if (k === "menu") {
    menu().popup({ window: pet });
    return;
  }
  if (
    k === "zoom" &&
    sender === pet.webContents &&
    !drag &&
    (a === 1 || a === -1)
  ) {
    change(
      { heightPercent: cfg.heightPercent + 3 * a },
      screen.getCursorScreenPoint(),
    );
    return;
  }
  if (k === "startDrag" && !cfg.lock && sender === pet.webContents) {
    const cursor = screen.getCursorScreenPoint();
    const p =
      Number.isFinite(a?.x) &&
      Number.isFinite(a?.y) &&
      Math.hypot(a.x - cursor.x, a.y - cursor.y) < 100
        ? a
        : cursor;
    drag = { p, b: pet.getBounds() };
    pass();
    return;
  }
  if (k === "endDrag" && drag) {
    moveDrag(screen.getCursorScreenPoint(), true);
    drag = null;
    pass();
    return;
  }
  if (k === "cancel") {
    task?.abort();
    return;
  }
  if (k === "settings") {
    if (a.auto === false) keeper?.abort();
    change(a);
    return;
  }
  if (k === "regenerate") {
    const last = (temp ? volatile : db.history(id)).at(-1);
    if (last && JSON.parse(last.tools).length === 0)
      return ask(last.q, undefined, true);
    throw Error("只能重写未使用工具的回复");
  }
  if (k === "send") return ask(a, b);
  if (k === "funds") {
    if (!isDeepSeek(providers.active.base))
      throw Error("当前服务不支持 DeepSeek 余额查询");
    const selected = providers.active;
    const value = await balance(key);
    if (selected === providers.active) funds = value;
  }
  if (k === "directory") {
    const r = await dialog.showOpenDialog({ properties: ["openDirectory"] });
    if (!r.canceled) {
      dir = r.filePaths[0];
      task?.abort();
    }
  }
  if (k === "revoke") {
    dir = "";
    task?.abort();
    change({
      files: false,
      control: false,
      vision: false,
      appSearch: false,
      appOpen: false,
    });
  }
  if (k === "exportMemo") {
    const r = await dialog.showSaveDialog({
      defaultPath: "青雀-长期记忆.json",
    });
    if (r.filePath)
      fs.writeFileSync(
        r.filePath,
        JSON.stringify(
          db.all("select body,category,score from memory"),
          null,
          2,
        ),
      );
    return;
  }
  if (k === "importMemo") {
    const r = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [{ name: "记忆文件", extensions: ["json"] }],
    });
    const file = r.filePaths[0];
    if (!file) return;
    if (fs.statSync(file).size > 1500000) throw Error("记忆文件过大");
    const items = JSON.parse(fs.readFileSync(file, "utf8"));
    if (
      !Array.isArray(items) ||
      items.length > 1000 ||
      items.some((x) => typeof x?.body !== "string" || !x.body.trim())
    )
      throw Error("不是有效的记忆文件");
    if (
      (
        await dialog.showMessageBox({
          message:
            "导入 " +
            items.length +
            " 条记忆？这些内容可能发送给当前模型服务，请确认来源。",
          buttons: ["取消", "导入"],
          cancelId: 0,
        })
      ).response === 1
    )
      db.tx(() => {
        for (const m of items)
          db.remember(
            m.body,
            String(m.category || "其他"),
            "手动导入",
            clamp(+m.score || 5, 1, 10),
          );
      });
  }
  if (k === "backup") return backupData();
  if (k === "welcomeDone" || k === "aboutLink") {
    if (sender !== studio?.webContents) throw Error("请在工作台使用此功能");
    if (k === "welcomeDone") {
      welcomePending = false;
      sync();
      return;
    }
    const url = aboutLinks.get(a);
    if (!url) throw Error("未知的项目链接");
    try {
      await shell.openExternal(url);
      return true;
    } catch {
      throw Error("未能打开浏览器，请访问 " + url);
    }
  }
  if (k === "folder") return shell.openPath(data);
  if (k === "removeMemos") {
    keeper?.abort();
    if (!Array.isArray(a) || a.length > 1000) throw Error("选择无效");
    db.tx(() => {
      for (const x of a) db.updateMemory(x, { remove: true });
    });
  }
  if (k === "memo") db.remember(a, b);
  if (k === "editMemo") {
    keeper?.abort();
    db.updateMemory(a, b);
  }
  if (k === "retryMemory") void maintain();
  if (k === "search")
    return db.all(
      "select chat,substr(q,1,70) q from turns where instr(lower(q||a),lower(?))>0 order by id desc limit 60",
      a,
    );
  if (k === "export") {
    const r = await dialog.showSaveDialog({
      defaultPath: "青雀-" + id + "." + a,
    });
    if (r.filePath) {
      const rows = db.history(id);
      fs.writeFileSync(
        r.filePath,
        a === "json"
          ? JSON.stringify(rows, null, 2)
          : rows
              .map(
                (t) =>
                  "## 我\n\n" +
                  (t.imageSource ? "［图片未随文本导出］\n\n" : "") +
                  t.q +
                  "\n\n## 青雀\n\n" +
                  t.a,
              )
              .join("\n\n"),
      );
    }
  }
  if (["chat", "new", "delete", "rename", "temp"].includes(k)) {
    if (task) throw Error("请先停止当前回复");
    if (k === "delete") {
      keeper?.abort();
      db.run("delete from chats where id=?", a);
      if (a === id) id = db.chats()[0]?.id || db.create();
    }
    if (k === "new") id = db.create();
    if (k === "rename")
      db.run("update chats set title=? where id=?", a.slice(0, 60), id);
    if (k === "chat" && db.chats().some((c) => c.id === a)) id = a;
    clearCaption();
    temp = k === "temp";
    volatile = [];
    temporaryImages.clear();
    clearVision();
    error = "";
  }
  sync();
}
async function init() {
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  Menu.setApplicationMenu(null);
  db = new Store(qa ? ":memory:" : path.join(data, "qingque.db"));
  const modelFile = path.join(data, "llm.json");
  const persist = (v: string) => {
    fs.writeFileSync(modelFile + ".tmp", v, "utf8");
    fs.renameSync(modelFile + ".tmp", modelFile);
  };
  const envKey = qa ? "" : readKey();
  try {
    providers = new Providers(
      envKey,
      safeStorage,
      persist,
      !qa && fs.existsSync(modelFile)
        ? fs.readFileSync(modelFile, "utf8")
        : undefined,
      qa ? "" : readDashScope(),
    );
  } catch {
    providers = new Providers("", safeStorage, persist);
    memoryError = "模型配置损坏，已暂停发送，请在智能体页面重新配置。";
  }
  refreshProvider();
  id = db.chats()[0].id;
  if (db.get("garment-info-v1"))
    costume = JSON.parse(db.get("garment-info-v1"));
  ipcMain.handle("cmd", async (e, k, a, b) => {
    try {
      return await command(e.sender, k, a, b);
    } catch (err: any) {
      return { fail: err.message };
    }
  });
  if (qa) {
    cfg.theme = "light";
    open();
    const w = studio!;
    w.webContents.on("did-fail-load", (_e, n, s) => console.error(n, s));
    const shot = async (name: string, target = w) => {
      const img = await target.webContents.capturePage(undefined, {
        stayHidden: true,
      });
      fs.writeFileSync(path.join(data, name + ".png"), img.toPNG());
    };
    setTimeout(async () => {
      await shot("home");
      change({ theme: "dark", heightPercent: 85 });
      pet = windowFor("pet", {
        ...homeBounds(screen.getPrimaryDisplay().workArea, 85),
        frame: false,
        transparent: true,
      });
      speak("牌堆都没摆开。要不咱凑一局？");
      await new Promise((r) => setTimeout(r, 3500));
      await shot("night");
      await shot("caption", caption!);
      await shot("figure", pet);
      change({
        outfit: "rider",
        bottom: "rider",
        shoes: "rider",
        sockCut: "bare",
        wind: 150,
        stance: 150,
      });
      w.webContents.send("update", "page", "装扮");
      await new Promise((r) => setTimeout(r, 4000));
      await shot("wardrobe");
      await shot("night-rider", pet);
      console.log("QA bounds", pet.getBounds(), caption!.getBounds());
      change({ theme: "light" });
      for (const [page, name] of [
        ["角色", "role"],
        ["对话", "chat"],
        ["设置", "prefs"],
      ]) {
        w.webContents.send("update", "page", page);
        await new Promise((r) => setTimeout(r, 2000));
        await shot(name);
      }
      app.exit(0);
    }, 6500);
    return;
  }

  try {
    const saved = JSON.parse(fs.readFileSync(config, "utf8"));
    cfg = {
      ...cfg,
      ...saved,
      ...upgradePersona(saved),
      pass: false,
      control: false,
      vision: false,
      files: false,
    };
  } catch {}
  cfg.appSearch = cfg.appSearch === true;
  cfg.appOpen = cfg.appSearch && cfg.appOpen === true;
  cfg.heightPercent = sizePercent(cfg.heightPercent);
  cleanCloset(cfg, !!costume.count);
  try {
    wardrobe = restoreBook(db.get(wardrobeSlot));
  } catch {
    warning = "收藏读取失败，已停用自动换装。";
    const raw = db.get(wardrobeSlot);
    if (raw) db.put(wardrobeSlot + "-backup-" + Date.now(), raw);
  }
  pet = windowFor("pet", {
    ...homeBounds(screen.getPrimaryDisplay().workArea, cfg.heightPercent),
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: cfg.top,
  });
  pet.on("close", (e) => {
    if (!quitting) {
      e.preventDefault();
      manual = true;
      visibility();
    }
  });
  restorePosition();
  pet.setOpacity(cfg.opacity / 100);
  tray = new Tray(
    nativeImage
      .createFromPath(path.join(base, "qingque/avatar.png"))
      .resize({ width: 24, height: 24 }),
  );
  tray.setToolTip("青雀");
  tray.on("double-click", () => open());
  tray.setContextMenu(menu());
  shortcuts();
  app.on("second-instance", () => open());
  pet.once("ready-to-show", visibility);
  if (cfg.appSearch) void appCatalog.warm();
  app.once("before-quit", () => appCatalog.clear());
  screen.on("display-removed", () => {
    chatMoved = false;
    drag = null;
    applyBounds(
      homeBounds(screen.getPrimaryDisplay().workArea, cfg.heightPercent),
    );
    pass();
  });
  screen.on("display-metrics-changed", () => {
    if (!drag) restorePosition();
  });
  powerMonitor.on("lock-screen", () => task?.abort());
  timer = setInterval(() => {
    if (!pet.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    if (drag) moveDrag(p, false);
    const b = pet.getBounds();
    pet.webContents.send(
      "update",
      "cursor",
      (p.x - b.x) / b.width,
      (p.y - b.y) / b.height,
    );
  }, 30);
  setInterval(() => {
    const next = cfg.game && fullscreen();
    if (game !== next) {
      game = next;
      visibility();
    }
  }, 1600);
  setTimeout(wardrobeTick, 8500);
  setInterval(wardrobeTick, 30000);
  setTimeout(maintain, 5000);
  setInterval(() => {
    if (!task && !keeper) void maintain();
  }, 3600000);
  if (!db.get("welcome-1.1.1")) {
    welcomePending = true;
    open();
    db.put("welcome-1.1.1", 1);
  }
}
let quitting = false;
app.on("before-quit", () => {
  quitting = true;
  task?.abort();
  keeper?.abort();
  clearInterval(timer);
  globalShortcut.unregisterAll();
});
app.on("will-quit", () => db?.close());
