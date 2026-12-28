// Verify the packaged main service with an in-memory profile and mock windows.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { EventEmitter } = require("node:events");
const testDir = fs.mkdtempSync(path.resolve("qa/test-"));
let cmd;
let cursor = { x: 0, y: 0 };
const legacy = path.join(testDir, "profile");
fs.mkdirSync(legacy, { recursive: true });
fs.writeFileSync(
  path.join(legacy, "settings.json"),
  JSON.stringify({ size: 680, eyes: 72, persona: "你是青雀，一位爱摸鱼、喜欢打麻将的桌面伙伴。自然地用中文聊天，偶尔俏皮，正事优先。简洁诚实，不要每句话都加口头禅。" }),
);
const emitter = () => new EventEmitter();
class Window extends EventEmitter {
  static all = [];
  static getAllWindows() {
    return Window.all;
  }
  constructor() {
    super();
    Window.all.push(this);
    this.webContents = Object.assign(emitter(), {
      setWindowOpenHandler() {},
      send() {},
    });
  }
  setBounds(b) {
    this.bounds = b;
  }
  getBounds() {
    return { ...this.bounds };
  }
  getPosition() {
    return [this.bounds.x, this.bounds.y];
  }
  showInactive() {}
  isVisible() {
    return false;
  }
  setOpacity() {}
  isDestroyed() {
    return false;
  }
  setAlwaysOnTop() {}
  hide() {}
  setIgnoreMouseEvents() {}
  loadFile(p, { query }) {
    assert.ok(fs.existsSync(p));
    assert.ok(["studio", "pet", "caption"].includes(query.role));
    stub.index = p;
    return Promise.resolve();
  }
}
const captures = [],
  clicks = [];
let takeover = false;
const fakeWin = {
  GetForegroundWindow: () => 101,
  GetWindowRect: (_, rect) =>
    Object.assign(rect, { left: 0, top: 0, right: 800, bottom: 600 }),
  GetWindowTextW: (_, buf) => buf.write("Demo", "utf16le") / 2,
  GetCursorPos: (point) => Object.assign(point, cursor),
  SetCursorPos: (x, y) => {
    cursor = { x: x + (takeover ? 30 : 0), y };
    return 1;
  },
  WindowFromPoint: () => 101,
  GetAncestor: () => 101,
  mouse_event: (flag) => clicks.push(flag),
};
const externalLinks=[];
const stub = {
  shell: { openExternal: async (url) => { externalLinks.push(url); } },
  desktopCapturer: {
    getSources: async ({ types }) => {
      captures.push(types[0]);
      return [
        {
          id: "window:101:0",
          display_id: "7",
          thumbnail: {
            isEmpty: () => false,
            getSize: () => ({ width: 800, height: 600 }),
            toPNG: () => Buffer.from("mock"),
          },
        },
      ];
    },
  },
  protocol: {
    registerSchemesAsPrivileged() {},
    handle(k, f) {
      stub.read = f;
    },
  },
  app: Object.assign(emitter(), {
    getPath: () => testDir,
    requestSingleInstanceLock: () => true,
    whenReady: async () => {},
    exit: process.exit,
  }),
  ipcMain: { handle: (name, f) => (cmd = f) },
  session: { defaultSession: { setPermissionRequestHandler() {} } },
  Menu: { setApplicationMenu() {}, buildFromTemplate: (x) => x },
  screen: Object.assign(emitter(), {
    getCursorScreenPoint: () => ({ ...cursor }),
    getPrimaryDisplay: () => ({
      id: 7,
      workArea: { x: 0, y: 0, width: 1920, height: 1018 },
    }),
    getDisplayMatching: () => stub.screen.getPrimaryDisplay(),
  }),
  safeStorage: {
    encryptString: (x) => Buffer.from(x),
    decryptString: (b) => b.toString(),
  },
  BrowserWindow: Window,
  Tray: class extends EventEmitter {
    setToolTip() {}
    setContextMenu() {}
  },
  dialog: {
    showOpenDialog: async () => ({
      filePaths: ["089.png", "101.png"].map((f) =>
        path.resolve("public/qingque/parts", f),
      ),
    }),
  },
  nativeImage: {
    createFromBuffer: () => ({ isEmpty: () => false }),
    createFromPath: () => ({ resize() {} }),
  },
  powerMonitor: emitter(),
  globalShortcut: { unregisterAll() {}, register: () => true },
};
const loader = require("node:module"),
  orig = loader._load;
loader._load = function (s, ...rest) {
  if (s === "koffi")
    return {
      struct: () => {},
      load: () => ({
        func: (decl) => fakeWin[decl.split("(")[0].split(" ").at(-1)],
      }),
    };
  if (s === "electron") return stub;
  return orig.call(this, s, ...rest);
};
process.env.DEEPSEEK_API_KEY = "MOCK";
let observed = [];
global.fetch = async (url, opts) => {
  if (url.startsWith("https://model.test/v1/")) {
    assert.equal(opts.headers.Authorization, "Bearer EXAMPLE_TOKEN");
    if (url.endsWith("/models"))
      return Response.json({ data: [{ id: "test-chat" }] });
    assert.ok(url.endsWith("/chat/completions"));
    const body = JSON.parse(opts.body);
    assert.equal(body.model, "test-chat");
    assert.ok(!body.tools.some((t) => t.function.name === "balance"));
    return Response.json({
      choices: [
        { message: { content: '{"seg1":"新模型已启用","seg2":"嗯？","seg3":"我在呢。","emoji":"happy"}' } },
      ],
    });
  }
  assert.equal(opts.headers.Authorization, "Bearer MOCK");
  if (url.endsWith("/balance"))
    return Response.json({
      balance_infos: [{ currency: "CNY", total_balance: "8.00" }],
    });
  const body = JSON.parse(opts.body);
  observed.push(body);
  const text = JSON.stringify({ content: "测试通过", emoji: "happy" });
  const output =
    observed.length === 1
      ? [
          {
            type: "function_call",
            arguments: "{}",
            name: "time",
            call_id: "one",
          },
        ]
      : [{ type: "message", content: [{ type: "output_text", text }] }];
  const result = {
    type: "response.completed",
    response: { output, usage: { input_tokens: 10, output_tokens: 4 } },
  };
  return Response.json(result.response);
};
require(
  process.env.QQ_PACK_TEST
    ? "../out-public-1.0.1/win-unpacked/resources/app.asar/build/main.cjs"
    : "../build/main.cjs",
);
setImmediate(async () => {
  const run = async (k, ...a) => {
    const r = await cmd({ sender: Window.all[0].webContents }, k, ...a);
    assert.ok(!r?.fail, r?.fail);
    return r;
  };
  assert.equal(Window.all.length, 2);
  const base = path.dirname(stub.index);
  const html = fs.readFileSync(stub.index, "utf8");
  assert.ok(!html.includes("crossorigin") && !html.includes('type="module"'));
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g))
    assert.ok(fs.existsSync(path.join(base, m[1])));
  const rig = JSON.parse(
    fs
      .readFileSync(path.join(base, "character.js"), "utf8")
      .slice("window.qingqueRig=".length, -1),
  );
  assert.equal(rig.parts.length, 128);
  const originals = require("../public/qingque/rig.json").parts;
  assert.equal(rig.parts.length, originals.length);
  for (const [index, p] of rig.parts.entries()) {
    assert.ok(p.src.startsWith("data:image/png;base64,iVBOR"));
    const original = originals[index];
    assert.equal(p.id, original.id);
    const png = path.resolve(
      "public/qingque/parts",
      path.basename(original.src),
    );
    assert.ok(
      Buffer.from(p.src.split(",")[1], "base64").equals(fs.readFileSync(png)),
      original.id,
    );
  }
  console.log("PASS embedded offline images", rig.parts.length);
  const snapshot = structuredClone(await run("state"));
  assert.ok(snapshot.cfg && snapshot.chats.length);
  const preload = path.join(base, "..", "build", "preload.cjs");
  let bridge;
  const ipcRenderer = Object.assign(emitter(), {
    invoke: async (channel, k) => {
      assert.equal(channel, "cmd");
      return run(k);
    },
  });
  require("node:vm").runInNewContext(fs.readFileSync(preload, "utf8"), {
    require(name) {
      assert.equal(name, "electron");
      return {
        ipcRenderer,
        contextBridge: {
          exposeInMainWorld(key, api) {
            assert.equal(key, "qq");
            bridge = api;
          },
        },
      };
    },
  });
  assert.equal((await bridge.call("state")).id, snapshot.id);
  let updates = 0;
  const unsub = bridge.on((k) => {
    if (k === "page") updates++;
  });
  ipcRenderer.emit("update", {}, "page", "首页");
  unsub();
  ipcRenderer.emit("update", {}, "page", "首页");
  assert.equal(updates, 1);
  console.log("PASS preload contract, initial state and event cleanup");
  const pet = Window.all[0];
  await run("settings", {
    hairCharm: "moon",
    neckCharm: "bow",
    pocketCharm: "tile",
    cuffCharm: "fish",
    outfit: "rose", sockCut:"mid",sockTone:"black",sockFabric:"silk",sockTrim:"wave",legCharm:"bird",
  });
  const readCfg = () =>
    JSON.parse(fs.readFileSync(path.join(legacy, "settings.json"), "utf8"));
  assert.equal(readCfg().hairCharm, "moon");
  assert.equal(readCfg().outfit, "rose");
  assert.deepEqual(["sockCut","sockTone","sockFabric","sockTrim","legCharm"].map(k=>readCfg()[k]),["mid","black","silk","wave","bird"]);
  for(const item of ["lounge","academy","city","winter","rider"]){
    for(const ext of ["png","js"])assert.ok(fs.statSync(path.join(base,"collection",item+"."+ext)).size>10000);
    await run("settings",{outfit:item,bottom:"academy",shoes:"winter"});
    const persisted=readCfg(), actual=(await run("state")).cfg;
    for(const field of ["outfit","bottom","shoes"])assert.equal(persisted[field],actual[field]);
    assert.equal(actual.outfit,item);assert.equal(actual.bottom,"academy");assert.equal(actual.shoes,"winter")
  }
  console.log("PASS outfit files, IPC and saved mix");
  const bookOp=async(op,arg)=>{
    const r=await cmd({sender:Window.all[1].webContents},"wardrobe",op,arg);
    assert.ok(!r?.fail,r?.fail);return r
  };
  await run("settings",{topColor:"iris",shoeColor:"jade"});
  await bookOp("save","Night");
  const savedLook=(await run("state")).wardrobe.items[0];
  assert.deepEqual(savedLook.uses,[]);assert.equal(savedLook.dress.topColor,"iris");
  await bookOp("prefs",{locked:true,share:true});
  await run("settings",{outfit:"winter",topColor:"sky"});
  await bookOp("wear",{id:savedLook.id});
  assert.equal(readCfg().topColor,"iris");assert.equal(readCfg().outfit,"rider");
  assert.equal((await run("state")).wardrobe.prefs.locked,true);
  const shared=await bookOp("export",{id:savedLook.id});
  await bookOp("import",shared.text);
  assert.equal((await run("state")).wardrobe.items.length,2);
  console.log("PASS wardrobe IPC, permission defaults, locks, dye and share");
  const imported = await cmd(
    { sender: Window.all[1].webContents },
    "importClothes",
  );
  assert.equal(imported.count, 2, imported.fail);
  assert.equal(readCfg().outfit, "custom");
  assert.equal(readCfg().shoes,"");assert.equal(readCfg().bottom,"");
  assert.equal(Object.keys(await run("garments")).length, 2);
  assert.ok(!JSON.stringify(await run("state")).includes("data:image/png"));
  await run("settings", { hairCharm: "fish", outfit: "original" });
  assert.equal(readCfg().hairCharm, "");
  assert.equal(readCfg().cuffCharm, "fish");
  assert.equal(readCfg().outfit, "original");
  console.log(
    "PASS wardrobe persistence, partial import and independent ornament slots",
  );
  const origin = pet.getBounds();
  assert.equal(snapshot.cfg.heightPercent, 52);
  assert.equal(snapshot.cfg.eyes, 72);
  assert.equal(origin.y + origin.height, 1018);
  assert.equal(origin.x + origin.width, 1920);
  assert.ok(origin.height > 550 && origin.height < 575);
  const drag = async (dx, dy) => {
    const b = pet.getBounds();
    cursor = {
      x: b.x + Math.round(b.width / 2),
      y: b.y + Math.round(b.height * 0.4),
    };
    await run("startDrag", { ...cursor });
    cursor.x += dx;
    cursor.y += dy;
    await run("endDrag");
    assert.equal(pet.bounds.x, b.x + dx);
    assert.equal(pet.bounds.y, b.y + dy);
  };
  await drag(-500, -210);
  const moved = pet.getBounds();
  await run("zoom", 1);
  assert.ok(Math.abs(pet.bounds.y + pet.bounds.height * 0.4 - cursor.y) <= 1);
  await run("settings", { heightPercent: 100 });
  assert.equal((await run("state")).cfg.heightPercent, 85);
  assert.ok(pet.bounds.height < 1018);
  await drag(50, 150);
  await drag(-30, -240);
  const saved = pet.getBounds();
  stub.screen.emit("display-metrics-changed");
  assert.deepEqual(pet.getBounds(), saved);
  stub.screen.emit("display-removed");
  assert.equal(pet.bounds.y + pet.bounds.height, 1018);
  assert.equal(pet.bounds.x + pet.bounds.width, 1920);
  console.log(
    "PASS previous profile, default",
    origin,
    "zoom, max size, 2-axis drag, persistence and recall",
  );
  await run("settings", { fps: 60, game: false });
  await run("memo", "青雀", "昵称");
  await run("send", "现在几点？");
  const s = await run("state");
  assert.equal(s.error, "");
  assert.equal(s.rows[0].emoji, "happy");
  assert.equal(s.usage.today.n, 2);
  assert.equal(observed[1].input.at(-1).type, "function_call_output");
  await run("send", "文字");
  await run("regenerate");
  assert.equal((await run("state")).rows.length, 2);
  assert.equal(observed.at(-1).tools?.length ?? 0, 0);
  await run("new");
  const pic = rig.parts[0].src;
  const studio = (k, ...args) =>
    cmd({ sender: Window.all[1].webContents }, k, ...args);
  const petRequest = (k, key) => cmd({sender:Window.all[0].webContents},k,key);
  assert.equal((await studio("state")).welcomePending,true);
  assert.ok((await petRequest("welcomeDone")).fail);
  assert.ok((await petRequest("aboutLink","project")).fail);
  assert.ok((await studio("aboutLink","https://example.invalid/")).fail);
  assert.ok((await studio("aboutLink","constructor")).fail);
  for(const key of ["author","project","langcore","player","policy"]) assert.equal(await studio("aboutLink", key),true);
  assert.deepEqual(externalLinks,["https://space.bilibili.com/517323821","https://github.com/shixiaoyu-funny/qingque-ai-desktop","https://github.com/Misakago/langcore-live2d-studio","https://github.com/banana-live2d/banana-live2d-player","https://www.bilibili.com/opus/1089707102255972370"]);
  await studio("welcomeDone");
  assert.equal((await studio("state")).welcomePending,false);
  console.log("PASS welcome dismissal and trusted project links");
  const sent = await studio("send", "图片测试", pic);
  assert.equal(sent?.sent, true);
  const wire = observed.at(-1).input.at(-1).content[1].image_url;
  assert.match(wire, /^data:image\/webp;base64,/);
  const fresh = await run("state");
  const address = { chat: fresh.id, temp: false, turn: fresh.rows.at(-1).id };
  assert.equal(await studio("messageImage", address), pic);
  assert.equal(fresh.rows.at(-1).imageSource, "sent");
  assert.ok(!JSON.stringify(fresh).includes("base64,"));
  await studio("regenerate");
  assert.ok(observed.at(-1).input.at(-1).content[1].image_url === wire);
  await studio("send", "继续");
  assert.ok(
    observed.at(-1).input.some((m) => m.content?.[1]?.image_url === wire),
  );
  assert.equal(await studio("removePicture", address), true);
  const requests = observed.length;
  assert.ok(!(await studio("localPicture", address, pic))?.sent);
  assert.equal(observed.length, requests);
  await studio("send", "本地补图不上传");
  assert.ok(!JSON.stringify(observed.at(-1)).includes("base64,"));
  await run("temp");
  await run("new");
  const batch = rig.parts.slice(0, 15).map((p) => p.src);
  const before = observed.length;
  assert.match((await studio("send", "超限", [...batch, pic])).fail, /15/);
  assert.equal(observed.length, before);
  assert.ok((await studio("send", "多图", batch)).sent);
  const sentBatch = observed
    .at(-1)
    .input.at(-1)
    .content.slice(1)
    .map((x) => x.image_url);
  assert.equal(sentBatch.length, 15);
  const multi = await run("state");
  assert.equal(multi.rows.at(-1).imageCount, 15);
  const item = {
    chat: multi.id,
    temp: false,
    turn: multi.rows.at(-1).id,
    index: 7,
  };
  assert.equal(await studio("messageImage", item), batch[7]);
  await studio("send", "多图追问", pic);
  assert.deepEqual(
    observed
      .at(-1)
      .input.find((m) => m.content?.[0]?.text === "多图")
      .content.slice(1)
      .map((x) => x.image_url),
    sentBatch,
  );
  assert.equal(await studio("removePicture", item), true);
  assert.equal(await studio("messageImage", item), batch[8]);
  console.log("PASS 15 images, 16 rejected, followup and removal");
  await run("temp");
  await studio("send", "临时图片", pic);
  await studio("send", "追问");
  assert.ok(observed.at(-1).input[0].content[1].image_url === wire);
  await run("new");
  assert.ok((await studio("messageImage", address)).fail);
  console.log(
    "PASS image preview, prior-turn vision, removed supplement and temporary isolation",
  );
  await run("funds");
  assert.equal((await run("state")).funds[0].total_balance, "8.00");
  const spec = {
    id: "sample",
    base: "https://model.test/v1",
    secret: "EXAMPLE_TOKEN",
    protocol: "chat",
    model: "test-chat",
  };
  assert.deepEqual(await studio("models", spec), ["test-chat"]);
  assert.equal((await run("state")).model, "deepseek-flash");
  assert.ok(
    (await cmd({ sender: Window.all[0].webContents }, "applyProvider", spec))
      .fail,
  );
  assert.equal(await studio("applyProvider", spec), true);
  assert.equal((await run("state")).model, "test-chat");
  assert.ok(!JSON.stringify(await run("state")).includes("EXAMPLE_TOKEN"));
  assert.ok((await studio("funds")).fail);
  const events = [];
  Window.all[0].webContents.send = (_, kind, value) => {
    if (kind === "stream" || (kind === "face" && value === "happy")) events.push(kind);
  };
  assert.ok((await studio("send", "你好")).sent);
  assert.deepEqual(events, ["stream", "face", "stream", "stream"]);
  assert.equal((await run("state")).rows.at(-1).a, "新模型已启用\n嗯？\n我在呢。");
  const dir = await run("backup");
  assert.ok(!fs.existsSync(path.join(dir, "llm.json")));
  assert.equal(await studio("removeProvider", "sample"), true);
  assert.equal((await run("state")).model, "deepseek-flash");

  await run("temp");
  await run("settings", { vision: false, control: false });
  await studio("send", "看看我的桌面");
  assert.equal(captures.length, 0);
  assert.ok(
    !observed
      .at(-1)
      .tools.some((t) => ["desktop", "observe", "mouse"].includes(t.name)),
  );
  await run("settings", { vision: true });
  assert.ok((await studio("send", "看看我的桌面")).sent);
  assert.deepEqual(captures, ["screen"]);
  assert.ok(
    observed
      .at(-1)
      .input.at(-1)
      .content.at(-1)
      .image_url.startsWith("data:image/png;base64,"),
  );
  await run("settings", { control: true });
  const visionTools = (body) => (body.tools || []).map(t => t.name)
    .filter(n => ["desktop", "observe", "mouse"].includes(n)).sort();
  await studio("send", "不要截图，猜猜窗口里有什么");
  assert.deepEqual(visionTools(observed.at(-1)), []);
  await studio("send", "只看当前青雀窗口，别截整个桌面。左侧有哪三个入口？");
  assert.deepEqual(visionTools(observed.at(-1)), ["mouse", "observe"]);
  assert.deepEqual(captures, ["screen"]);
  const priorFetch = global.fetch;
  let queue = ["observe", "mouse", "observe", "mouse", "observe"];
  global.fetch = async (url, opts) => {
    if (queue.length === 5)
      assert.deepEqual(visionTools(JSON.parse(opts.body)), ["mouse", "observe"]);
    const name = queue.shift();
    if (!name) return priorFetch(url, opts);
    const args =
      name === "mouse"
        ? { action: "click", x: 200 + queue.length, y: 150 }
        : {};
    return Response.json({
      output: [
        {
          type: "function_call",
          name,
          call_id: "tool" + queue.length,
          arguments: JSON.stringify(args),
        },
      ],
    });
  };
  assert.ok((await studio("send", "点击活动窗口两次，禁止截全屏")).sent);
  assert.deepEqual(captures, ["screen", "window", "window", "window"]);
  assert.deepEqual(clicks, [2, 4, 2, 4]);
  queue = ["observe", "mouse"];
  takeover = true;
  await studio("send", "点击活动窗口");
  assert.match((await run("state")).error, /用户接管/);
  assert.equal(clicks.length, 4);
  await run("settings", { vision: false });
  assert.equal((await run("state")).cfg.control, false);
  global.fetch = priorFetch;
  assert.ok((await run("state")).cfg.loreEnabled);
  await run("new");
  assert.ok((await studio("send", "你那个粉头发的小领导是谁")).sent);
  const story = observed.at(-1);
  assert.match(story.instructions, /你心里的小算盘/);
  assert.match(story.instructions, /符玄从不陪你打牌/);
  assert.doesNotMatch(JSON.stringify(story.input), /最棒的牌手|犀焰|犀照/);
  assert.match(JSON.stringify(story.input), /符玄.*直属上司/);
  assert.equal(story.tools?.length ?? 0, 0);
  await run("settings", {loreEnabled:false});
  await run("new");
  assert.ok((await studio("send", "你那个粉头发的小领导是谁")).sent);
  assert.doesNotMatch(JSON.stringify(observed.at(-1).input), /角色往事|直属上司/);
  console.log("PASS factory persona upgrade, BM25 context and opt-out");
  console.log(
    "PASS no-dialog screen, repeated window capture, mouse control, takeover and revoke",
  );
  assert.ok(fs.statSync(path.join(dir, "qingque.db")).size > 0);
  const backupDb = new (require('node:sqlite').DatabaseSync)(path.join(dir, "qingque.db"), {readOnly:true});
  const savedWardrobe=JSON.parse(backupDb.prepare("select v from meta where k=?").get("wardrobe-1").v);
  assert.equal(savedWardrobe.items.length,2);
  assert.equal(savedWardrobe.prefs.locked,true);
  assert.equal(savedWardrobe.items[0].dress.topColor,"iris");
  backupDb.close();
  console.log("PASS saved favorites and preferences in SQLite backup");
  assert.ok(!JSON.stringify(s).includes("MOCK"));
  console.log(
    "PASS main IPC + both model protocols + SQLite + backup + balance",
  );
  stub.app.emit("before-quit");
  stub.app.emit("will-quit");
  process.exit(0);
});
