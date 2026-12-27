import { cleanCloset, looks } from "./closet.ts";
import { look } from "./collection.ts";
import { legDefaults } from "./legwear.ts";
import { colorDefaults, cleanColors } from "./palette.ts";

export const locks = {
  top: ["outfit"],
  bottom: ["bottom"],
  shoes: ["shoes"],
  socks: ["sockCut", "sockFabric", "sockTone", "sockTrim"],
  leg: ["legCharm"],
  hair: ["hairCharm"],
  neck: ["neckCharm"],
  pocket: ["pocketCharm"],
  cuff: ["cuffCharm"],
  color: Object.keys(colorDefaults),
};
export const fields = Object.values(locks).flat();
export const uses = ["daily", "day", "night", "auto", "random"] as const;
export const modes = ["off", "suggest", "ask", "direct"] as const;
export const prefs = {
  favorites: true,
  daily: false,
  cycle: false,
  share: false,
  random: false,
  locked: false,
  mode: "off",
  day: "08:00",
  night: "21:00",
  at: "15:00",
};
export type Dress = Record<string, string>;
type Favorite = {
  id: number;
  name: string;
  dress: Dress;
  revision: number;
  uses: string[];
};
type Proposal = {
  id: number;
  name: string;
  dress: Dress;
  token: number;
  day: string;
  mode: string;
};
export function fresh() {
  return {
    prefs: { ...prefs },
    locks: [] as string[],
    items: [] as Favorite[],
    seq: 0,
    dayDone: "",
    periodDone: "",
    autoDone: "",
    deferred: "",
    skip: "",
    hold: 0,
    proposal: null as Proposal | null,
    last: "",
  };
}
export type Book = ReturnType<typeof fresh>;
const clock = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function patchPrefs(b: Book, params: any) {
  const p = { ...b.prefs };
  for (const [key, value] of Object.entries(params)) {
    if (
      !Object.hasOwn(prefs, key) ||
      typeof value !== typeof (prefs as any)[key]
    )
      throw Error("穿搭设置无效");
    if (
      typeof value === "string" &&
      !(key === "mode" ? modes.some((m) => m === value) : clock(value))
    )
      throw Error("请选择有效的时间或模式");
    (p as any)[key] = value;
  }
  if (p.day === p.night) throw Error("白天和夜间的开始时间不能相同");
  b.prefs = p;
}
export function snapshot(c: any): Dress {
  const a: any = { ...legDefaults, ...colorDefaults, ...c };
  cleanColors(a);
  cleanCloset(a, true);
  return Object.fromEntries(fields.map((k) => [k, a[k]]));
}
function label(v: unknown) {
  if (
    typeof v !== "string" ||
    !v.trim() ||
    v.trim().length > 24 ||
    /[\x00-\x1f]/.test(v)
  )
    throw Error("名称请用 1 到 24 个字");
  return v.trim();
}
function checked(value: any, custom = false) {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== fields.length
  )
    throw Error("穿搭字段不完整");
  const d = snapshot(value);
  if (
    fields.some((k) => typeof value[k] !== "string" || d[k] !== value[k]) ||
    (!custom && d.outfit === "custom")
  )
    throw Error("含有不支持的穿搭字段");
  return d;
}
export function restoreBook(raw: string | undefined): Book {
  const b = fresh();
  if (!raw) return b;
  const a = JSON.parse(raw);
  patchPrefs(b, a.prefs);
  b.locks = a.locks.filter((x: string) => Object.hasOwn(locks, x));
  for (const x of a.items) {
    if (
      !Number.isSafeInteger(x.id) ||
      !Number.isSafeInteger(x.revision) ||
      x.id <= 0 ||
      b.items.some((i) => i.id === x.id)
    )
      throw Error("收藏记录无效");
    b.items.push({
      id: x.id,
      name: label(x.name),
      revision: x.revision,
      dress: checked(x.dress, true),
      uses: uses.filter((k) => x.uses.includes(k)),
    });
  }
  b.seq = Math.max(
    ...b.items.map((x) => x.id),
    Number.isSafeInteger(a.seq) ? a.seq : 0,
  );
  for (const k of [
    "dayDone",
    "periodDone",
    "autoDone",
    "deferred",
    "skip",
    "last",
  ] as const)
    if (typeof a[k] === "string") b[k] = a[k];
  b.hold = Number.isFinite(a.hold) ? a.hold : 0;
  if (
    a.proposal &&
    a.proposal.mode === b.prefs.mode &&
    b.items.some((i) => i.id === a.proposal.id && i.uses.includes("auto"))
  ) {
    b.proposal = { ...a.proposal, dress: checked(a.proposal.dress, true) };
  }
  return b;
}
const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (d: Date) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
function at(d: Date, t: string, offset = 0) {
  const a = new Date(d);
  a.setDate(a.getDate() + offset);
  a.setHours(+t.slice(0, 2), +t.slice(3), 0, 0);
  return a;
}
export function phase(b: Book, d: Date) {
  const times = (["day", "night"] as const)
    .map((slot) => {
      const t = b.prefs[slot],
        future = at(d, t) > d;
      return {
        slot,
        start: at(d, t, future ? -1 : 0),
        end: at(d, t, future ? 0 : 1),
      };
    })
    .sort((a, b) => +b.start - +a.start);
  return {
    key: dateKey(times[0].start) + times[0].slot,
    slot: times[0].slot,
    next: Math.min(...times.map((t) => +t.end)),
  };
}
export function manual(b: Book, now: Date) {
  b.proposal = null;
  b.hold = b.prefs.cycle ? phase(b, now).next : +at(now, "00:00", 1);
  b.last = "手动穿搭优先";
}
export function validItem(x: Favorite, rev: number) {
  return x.dress.outfit !== "custom" || (!!rev && x.revision === rev);
}
function limited(b: Book, x: Favorite, c: Dress) {
  const d = { ...x.dress };
  for (const k of b.locks) for (const f of (locks as any)[k]) d[f] = c[f];
  // Pajama and imported tops and bottoms form one inseparable garment.
  if (
    (b.locks.includes("top") || b.locks.includes("bottom")) &&
    (!look(c.outfit) || !look(d.outfit))
  ) {
    d.outfit = c.outfit;
    d.bottom = c.bottom;
  }
  if (
    b.locks.includes("color") &&
    looks.some((o) => o.id === c.outfit) &&
    looks.some((o) => o.id === d.outfit)
  )
    d.outfit = c.outfit;
  const r = snapshot(d);
  return fields.some((k) => r[k] !== c[k]) ? r : null;
}
function choose(
  b: Book,
  c: any,
  rev: number,
  use: string,
  now: Date,
  rand: () => number,
) {
  const current = snapshot(c);
  const choices = b.items
    .filter((x) => x.uses.includes(use) && validItem(x, rev))
    .map((x) => ({ x, dress: limited(b, x, current) }))
    .filter((o) => o.dress);
  if (!choices.length) return;
  let pool = choices;
  if (use === "auto") {
    const night = phase(b, now).slot === "night";
    const preferred = choices.filter(({ dress }) =>
      night
        ? !look(dress!.outfit) || dress!.outfit === "lounge"
        : ["city", "rider", "academy", "winter"].includes(dress!.outfit),
    );
    if (preferred.length) pool = preferred;
  }
  return pool[Math.floor(rand() * pool.length)];
}
export function tick(
  b: Book,
  c: any,
  rev: number,
  now: Date,
  start = false,
  rand = Math.random,
) {
  const p = b.prefs,
    day = dateKey(now),
    period = phase(b, now);
  if (
    b.proposal &&
    (b.proposal.day !== day ||
      !b.items.some((x) => x.id === b.proposal?.id && validItem(x, rev)))
  )
    b.proposal = null;
  if (!p.favorites || p.locked || b.hold > +now) {
    if (start && p.daily) b.dayDone = day;
    return;
  }
  const schedule = p.cycle && b.periodDone !== period.key;
  const once = p.daily && start && b.dayDone !== day;
  const auto =
    p.mode !== "off" &&
    b.autoDone !== day &&
    b.deferred !== day &&
    b.skip !== day &&
    now >= at(now, p.at);
  if (once) b.dayDone = day;
  if (schedule) {
    b.periodDone = period.key;
    b.proposal = null;
  }
  if (auto) b.autoDone = day;
  if (!schedule && !once && !auto) return;
  for (const use of [
    schedule ? period.slot : "",
    once ? "daily" : "",
    auto ? "auto" : "",
  ]) {
    if (!use) continue;
    const pool = b.items.filter(
      (x) => x.uses.includes(use) && validItem(x, rev),
    );
    if (!pool.length) continue;
    const selected = choose(b, c, rev, use, now, rand);
    if (!selected?.dress) {
      b.last = "已是指定穿搭，或部位已锁定";
      return;
    }
    const { x, dress } = selected;
    if (use === "auto" && p.mode !== "direct") {
      b.proposal = {
        id: x.id,
        name: x.name,
        dress,
        day,
        token: ++b.seq,
        mode: p.mode,
      };
      b.last = p.mode === "ask" ? "等待同意" : "仅建议";
      return {
        message:
          p.mode === "ask"
            ? "想换上「" + x.name + "」，可以吗？去装扮页看看吧。"
            : "今天试试「" + x.name + "」怎么样？在装扮页可以预览。",
      };
    }
    b.proposal = null;
    b.last =
      ({ day: "白天", night: "夜间", daily: "今日", auto: "青雀自选" } as any)[
        use
      ] +
      " · " +
      x.name;
    return { dress, message: "换好啦，今天穿「" + x.name + "」！" };
  }
  b.last = "本时段没有获准的收藏，保持原样";
}
export function manage(
  b: Book,
  c: any,
  rev: number,
  op: string,
  a: any,
  now = new Date(),
) {
  const p = b.prefs;
  if (op === "prefs") {
    patchPrefs(b, a);
    const n = b.prefs;
    const timing =
      n.cycle !== p.cycle || n.day !== p.day || n.night !== p.night;
    if (timing && b.hold > +now)
      b.hold = n.cycle ? phase(b, now).next : +at(now, "00:00", 1);
    const access = n.locked !== p.locked || n.favorites !== p.favorites;
    if (timing || access) b.periodDone = phase(b, now).key;
    if (n.mode !== p.mode || n.at !== p.at)
      b.deferred = now >= at(now, n.at) ? dateKey(now) : "";
    if (access || timing || n.mode !== p.mode || n.at !== p.at)
      b.proposal = null;
    if (access && now >= at(now, n.at)) b.deferred = dateKey(now);
    return {};
  }
  if (op === "lock") {
    if (!Object.hasOwn(locks, a)) throw Error("未知部位");
    b.locks = b.locks.includes(a)
      ? b.locks.filter((k) => k !== a)
      : [...b.locks, a];
    b.proposal = null;
    return {};
  }
  if (!p.favorites) throw Error("请先开启我的收藏");
  const x = b.items.find((i) => i.id === a?.id);
  if (op === "save" || op === "import") {
    let name, dress;
    if (op === "import") {
      if (!p.share || typeof a !== "string" || a.length > 8192)
        throw Error("分享已关闭或方案过大");
      let v;
      try {
        v = JSON.parse(a);
      } catch {
        throw Error("穿搭方案不是有效 JSON");
      }
      if (v?.format !== "qingque-look-1" || Object.keys(v).length !== 3)
        throw Error("不支持的分享格式");
      name = label(v.name);
      dress = checked(v.dress);
    } else {
      name = label(a);
      dress = snapshot(c);
    }
    if (b.items.length >= 100) throw Error("收藏已满 100 套");
    if (b.items.some((i) => i.name === name)) {
      if (op !== "import") throw Error("名称已存在");
      let n = 2;
      while (b.items.some((i) => i.name === name.slice(0, 19) + " " + n)) n++;
      name = name.slice(0, 19) + " " + n;
    }
    b.items.push({
      name,
      dress,
      id: ++b.seq,
      revision: dress.outfit === "custom" ? rev : 0,
      uses: [],
    });
    return { saved: name };
  }
  if (op === "random") {
    if (!p.random || p.locked) throw Error("随机穿搭已关闭或已锁定");
    const picked = choose(b, c, rev, "random", now, Math.random);
    if (!picked?.dress)
      throw Error("请先给不同的收藏开启随机权限，并检查部位锁");
    return { dress: picked.dress };
  }
  if (op === "decline" || op === "accept") {
    const q = b.proposal;
    if (!q || q.token !== a || q.day !== dateKey(now))
      throw Error("这条建议已失效");
    if (op === "decline") {
      b.proposal = null;
      b.skip = dateKey(now);
      b.last = "今天不再提议";
      return {};
    }
    const v = b.items.find((i) => i.id === q.id);
    if (
      p.locked ||
      p.mode !== "ask" ||
      !v ||
      !validItem(v, rev) ||
      !v.uses.includes("auto") ||
      JSON.stringify(limited(b, v, snapshot(c))) !== JSON.stringify(q.dress)
    )
      throw Error("建议已失效");
    return { dress: q.dress };
  }
  if (!x) throw Error("找不到收藏");
  if (op === "delete") {
    b.items = b.items.filter((i) => i !== x);
    if (b.proposal?.id === x.id) b.proposal = null;
    return {};
  }
  if (op === "rename") {
    const name = label(a.name);
    if (b.items.some((i) => i !== x && i.name === name))
      throw Error("名称已存在");
    x.name = name;
    if (b.proposal?.id === x.id) b.proposal.name = name;
    return {};
  }
  if (op === "allow") {
    if (!uses.includes(a.use) || typeof a.on !== "boolean")
      throw Error("范围无效");
    x.uses = x.uses.filter((k) => k !== a.use);
    if (a.on) x.uses.push(a.use);
    if (!a.on && a.use === "auto" && b.proposal?.id === x.id) b.proposal = null;
    return {};
  }
  if (!validItem(x, rev)) throw Error("原自定义贴图已被替换，请重新收藏");
  if (op === "wear") return { dress: x.dress };
  if (op === "export" && p.share && x.dress.outfit !== "custom")
    return {
      text: JSON.stringify(
        { format: "qingque-look-1", name: x.name, dress: x.dress },
        null,
        2,
      ),
    };
  throw Error("分享未开启或该方案使用了本地自定义贴图");
}
