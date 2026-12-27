import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../src/store.ts";
import {
  isNight,
  reply,
  mapPoint,
  defaults as cfg,
  frameRate,
  ease,
} from "../src/common.ts";
import { context, runLoop } from "../src/agent.ts";
import { AppCatalog, appCommand } from "../src/apps.ts";

function fakeApps(entries, extra = []) {
  const started = [],
    log = [],
    calls = { load: 0, fallback: 0 };
  const controller = new AbortController();
  const apps = new AppCatalog(
    async () => {
      calls.load++;
      return { entries, partial: false };
    },
    async () => {
      calls.fallback++;
      return extra;
    },
    async (app) => {
      started.push(app.target);
    },
  );
  const run = (text, permissions = { appSearch: true, appOpen: true }) =>
    apps.command(appCommand(text), permissions, controller.signal, (name) =>
      log.push(name),
    );
  return { apps, run, started, log, controller, calls };
}

test("应用指令仅解析本轮明确请求，不把否定、引述、路径、参数当作启动指令", () => {
  for (const q of [
    "打开微信",
    "青雀，帮我把微信打开吧",
    "请打开一下微信！",
    "启动“微信”",
    "open 微信",
  ]) {
    assert.deepEqual(
      appCommand(q),
      { open: true, name: "微信", locate: false },
      q,
    );
  }
  for (const q of [
    "不要打开微信",
    "他让我打开微信",
    "怎么启动微信",
    "打开微信吗？",
    "打开微信，然后关机",
    "打开 D:\\demo.exe",
    "打开 Chrome --flag",
    "打开微信&记事本",
    "打开微信\n启动计算器",
  ]) {
    assert.equal(appCommand(q), undefined, q);
  }
  assert.deepEqual(appCommand("查找应用 VS Code"), {
    open: false,
    name: "VS Code",
    locate: false,
  });
  assert.deepEqual(
    appCommand("雀儿啊，可以帮我找找电脑上的PS吗？目录放哪了来着？"),
    { open: false, name: "PS", locate: true },
  );
});

test("明确指令可启动，搜索可撤销，按别名直达且合并同一 EXE", async () => {
  const target = "D:\\Apps\\Weixin.exe";
  const t = fakeApps([
    { name: "微信", target },
    { name: "WeChat", target: target.toUpperCase() },
  ]);
  assert.equal(cfg.appSearch, true);
  assert.equal(cfg.appOpen, true);
  await t.run("打开微信", { ...cfg, appOpen: false });
  await t.run("打开微信", { appSearch: false, appOpen: true });
  assert.equal(t.calls.load, 0);
  assert.equal(t.started.length, 0);
  await Promise.all([t.apps.warm(), t.run("查找应用微信")]);
  assert.equal(t.started.length, 0);
  assert.deepEqual(await t.apps.find("WECHAT", t.controller.signal), {
    names: ["微信"],
    partial: false,
  });
  await t.run("打开微信");
  assert.deepEqual(t.started, [target]);
  assert.deepEqual(t.log, ["find_app", "find_app", "open_app"]);
  assert.deepEqual(t.calls, { load: 1, fallback: 0 });
  t.apps.clear();
  await t.apps.warm();
  assert.equal(t.calls.load, 2);
});

test("应用同名不猜测，完整名称可以区分版本和商店别名", async () => {
  const t = fakeApps([
    { name: "画图", store: true, target: "Microsoft.Paint_8wekyb3d8bbwe!App" },
    { name: "mspaint", target: "C:\\Windows\\System32\\mspaint.exe" },
    { name: "编辑器", target: "C:\\Apps\\Editor.exe" },
    { name: "编辑器", target: "D:\\Programs\\Editor.exe" },
  ]);
  const r = await t.run("打开编辑器");
  assert.match(r.content, /编辑器（D盘 2）/);
  assert.equal(t.started.length, 0);
  await t.run("打开编辑器（D盘 2）");
  await t.run("打开画图");
  assert.deepEqual(t.started, [
    "D:\\Programs\\Editor.exe",
    "Microsoft.Paint_8wekyb3d8bbwe!App",
  ]);
});

test("应用索引未命中才补查，模糊结果不自动启动，不向模型返回路径", async () => {
  const t = fakeApps(
    [],
    Array.from({ length: 7 }, (_, i) => ({
      name: `Studio ${i}`,
      target: `C:\\Apps\\Studio${i}.exe`,
    })),
  );
  await t.run("打开Studio");
  assert.equal(t.started.length, 0);
  const hits = await t.apps.find("studio", t.controller.signal);
  assert.equal(hits.names.length, 5);
  assert.doesNotMatch(JSON.stringify(hits), /target|Apps|exe/);
  await t.run("打开Studio 3");
  await t.run("打开不存在的软件");
  assert.equal(t.calls.fallback, 1);
  assert.deepEqual(t.started, ["C:\\Apps\\Studio3.exe"]);
});

test("不启动卸载、脚本、网络路径、无效商店入口，取消即停", async () => {
  const t = fakeApps([
    ...[
      "C:\\Apps\\unins000.exe",
      "C:\\Apps\\cmd.exe",
      "C:\\Apps\\a.cmd",
      "\\\\server\\a.exe",
      "C:\\Temp\\a.exe",
      "C:\\Apps\\x.exe -arg",
    ].map((target) => ({ target, name: "演示" })),
    { name: "演示", store: true, target: "bad!App -args" },
    { name: "编辑器", target: "D:\\Apps\\editor.exe" },
  ]);
  await t.run("打开演示");
  const pending = t.run("打开编辑器");
  t.controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(t.started.length, 0);
});

test("启动失败不回传系统路径，清空旧索引，撤权中止异步查找", async () => {
  let loads = 0;
  const apps = new AppCatalog(
    async () => {
      loads++;
      return {
        entries: [{ name: "示例", target: "D:\\Apps\\demo.exe" }],
        partial: false,
      };
    },
    async () => [],
    async () => {
      throw Error("D:\\Apps\\demo.exe");
    },
  );
  const run = () =>
    apps.command(
      appCommand("打开示例"),
      { appSearch: true, appOpen: true },
      new AbortController().signal,
      () => {},
    );
  const result = await run();
  assert.match(result.content, /失败/);
  assert.doesNotMatch(result.content, /demo.exe/);
  const pending = run();
  apps.clear();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(loads, 2);
});

test("用户明确问软件路径时由本机目录直接返回，不询问文件工具权限或调用模型", async () => {
  const t = fakeApps([
    {
      name: "Adobe Photoshop",
      target: "C:\\Program Files\\Adobe\\Photoshop.exe",
    },
  ]);
  const q = appCommand("雀儿啊，可以帮我找找电脑上的PS吗？目录放哪了来着？");
  const answer = await t.apps.command(
    q,
    { appSearch: true, appOpen: true },
    t.controller.signal,
    (name) => t.log.push(name),
  );
  assert.match(
    answer.content,
    /安装目录：C:\\Program Files\\Adobe\n启动文件：C:\\Program Files\\Adobe\\Photoshop\.exe/,
  );
  assert.deepEqual(t.started, []);
  assert.deepEqual(t.log, ["find_app"]);
});

test("多种安装位置问法只查询；普通文件和否定语句不当作查软件", () => {
  for (const [q, name] of [
    ["PS 的安装路径", "PS"],
    ["帮我找电脑上的PS，目录在哪？", "PS"],
    ["雀儿啊，可以帮我找找电脑上的PS吗？ 目录放哪了来着？", "PS"],
    ["Photoshop装在哪个盘？", "Photoshop"],
    ["微信在哪里？", "微信"],
    ["Blender 的安装目录在哪？", "Blender"],
    ["查找应用 VS Code 的安装位置", "VS Code"],
  ])
    assert.deepEqual(appCommand(q), { name, open: false, locate: true }, q);
  for (const q of [
    "我的文件夹在哪？",
    "找找电脑上的合同，目录在哪？",
    "不要查PS的安装目录",
    "PS怎么安装？",
  ])
    assert.equal(appCommand(q), undefined, q);
});

test("本机路径保留在聊天原文，不进入模型上下文、摘要和记忆", async () => {
  const d = new Store();
  const target = "D:\\PersonalFolder\\Photoshop.exe";
  const t = fakeApps([{ name: "Photoshop", target }]);
  const result = await t.run("PS 的安装路径");
  d.add(1, "PS 的安装路径", result, t.log);
  assert.ok(d.history(1)[0].a.includes(target));
  for (const history of [undefined, d.history(1)]) {
    assert.doesNotMatch(
      JSON.stringify(context(d, 1, "谢谢", cfg, undefined, history)),
      /PersonalFolder/,
    );
  }
  const jobs = [];
  await d.maintain(
    { ...cfg, compress: 1, keep: 0, batch: 1 },
    async (kind, body) => {
      jobs.push(kind);
      assert.doesNotMatch(body, /PersonalFolder/);
      return kind === "长期记忆" ? '{"memories":[]}' : "摘要";
    },
  );
  assert.deepEqual(jobs, ["上下文压缩", "长期记忆"]);
  d.close();
});

const answer = { content: "好", emoji: "wink" };
test("400 轮压缩及记忆仅执行 13 次，原文完整", async () => {
  const d = new Store(),
    jobs = [];
  for (let i = 1; i <= 400; i++) {
    d.add(1, String(i), answer, []);
    await d.maintain(cfg, async (k) => {
      jobs.push(k);
      return k === "长期记忆"
        ? '{"memories":[{"content":"测试记忆"}]}'
        : "摘要";
    });
    if (i === 50 || i === 100)
      assert.equal(context(d, 1, "下一句", cfg)[1].content, String(i - 4));
  }
  assert.equal(jobs.length, 13);
  assert.equal(jobs.filter((k) => k === "长期记忆").length, 5);
  assert.equal(d.history(1).length, 400);
  assert.equal(d.all("select * from memory").length, 1);
  d.close();
});
test("跨会话 30+35+15 和中断重试", async () => {
  const d = new Store();
  for (const n of [30, 35, 15]) {
    const id = d.create();
    for (let i = 0; i < n; i++) d.add(id, "数据", answer, []);
  }
  await assert.rejects(
    d.maintain(cfg, async () => {
      throw Error("模拟中断");
    }),
  );
  assert.equal(d.get("floor"), undefined);
  await d.maintain(cfg, async () => '{"memories":[{"content":"我的项目"}]}');
  assert.equal(d.get("floor"), "80");
  d.updateMemory(1, { remove: true });
  await d.maintain(cfg, () => assert.fail());
  assert.equal(d.all("select * from memory").length, 0);
  d.close();
});
test("临时聊天隔离个人资料", () => {
  const d = new Store();
  d.remember("背景");
  assert.equal(context(d, 0, "x", cfg, undefined, []).length, 1);
  d.close();
});
test("记忆删除时使排队结果失效", async () => {
  const d = new Store();
  d.remember("旧事实");
  d.add(1, "q", answer, []);
  await d.maintain({ ...cfg, batch: 1 }, async () => {
    d.updateMemory(1, { remove: true });
    return '{"memories":[{"content":"旧事实"}]}';
  });
  assert.equal(d.all("select * from memory").length, 0);
  d.close();
});
test("格式与表情", () => {
  assert.deepEqual(reply(JSON.stringify(answer)), answer);
  assert.throws(() => reply('{"content":"hi","cmd":1}'));
  assert.equal(reply('{"content":"hi","emoji":"odd"}').emoji, "default");
});
test("跨屏坐标及隐藏帧率", () => {
  const r = { x: -1920, y: 10, width: 1920, height: 1080 };
  assert.deepEqual(mapPoint(400, 300, 800, 600, r), { x: -960, y: 550 });
  assert.throws(() => mapPoint(-1, 4, 800, 600, r));
  assert.equal(frameRate(false, false, 30), 30);
  assert.equal(frameRate(true, true, 60), 0);
  assert.equal(ease(0.5), 0.5);
});
const tool = {
  out: [{ name: "time", type: "function_call", arguments: "{}", call_id: "a" }],
};
const params = () => ({
  input: [],
  cfg,
  signal: new AbortController().signal,
  available: [{ name: "time" }],
  log: () => {},
  execute: async () => 1,
  send: async () => tool,
});
test("两步 ReAct 后提交表情", async () => {
  let count = 0;
  const res = await runLoop({
    ...params(),
    send: async () =>
      ++count < 3 ? tool : { text: JSON.stringify(answer), out: [] },
  });
  assert.deepEqual(res, answer);
  assert.equal(count, 3);
});
test("拒绝未授权、循环和取消", async () => {
  await assert.rejects(runLoop({ ...params(), available: [] }), /未授权/);
  await assert.rejects(runLoop(params()), /重复/);
  await assert.rejects(runLoop({ ...params(), signal: AbortSignal.abort() }));
});
test("格式修复关闭工具", async () => {
  let n = 0;
  await runLoop({
    ...params(),
    send: async (b) => {
      if (n++) assert.equal(b.tools, undefined);
      return { text: n === 1 ? "oops" : JSON.stringify(answer), out: [] };
    },
  });
  assert.equal(n, 2);
});

import {
  minSize,
  maxSize,
  captionLayout,
  homeBounds,
  anchorResize,
  fitBounds,
  petSize,
  petView,
} from "../src/geometry.ts";
const desktop = { x: 0, y: 0, width: 1920, height: 1018 };
test("默认 52% 右下角，角色可见高度约 530px", () => {
  const b = homeBounds(desktop, cfg.heightPercent);
  assert.equal(b.x + b.width, desktop.width);
  assert.equal(b.y + b.height, desktop.height);
  assert.ok(Math.abs(b.height * 0.975 * petView.zoom - 530) < 2);
});
test("不同缩放、负坐标和竖屏下最大尺寸仍留有垂直移动空间", () => {
  for (const a of [
    desktop,
    { x: 0, y: 0, width: 1280, height: 679 },
    { x: -1080, y: -256, width: 1080, height: 1872 },
  ]) {
    for (let size = minSize; size <= maxSize; size++) {
      const b = homeBounds(a, size);
      assert.ok(b.height < a.height && b.width <= a.width);
      assert.equal(fitBounds({ ...b, y: b.y - 40 }, a, true, true).y, b.y - 40);
      assert.equal(fitBounds({ ...b, y: b.y + 40 }, a, true, true).y, b.y + 40);
    }
  }
});
test("滚轮保持指针对应部位，设置保持中心，拖至屏外仍可找回", () => {
  const b = { ...homeBounds(desktop, 32), x: 400, y: 300 };
  const next = petSize(desktop, 50);
  const c = anchorResize(b, next, {
    x: b.x + b.width * 0.44,
    y: b.y + b.height * 0.17,
  });
  assert.ok(Math.abs(c.y + c.height * 0.17 - b.y - b.height * 0.17) <= 0.51);
  assert.ok(Math.abs(c.x + c.width * 0.44 - b.x - b.width * 0.44) <= 0.51);
  const mid = anchorResize(b, next);
  assert.ok(Math.abs(mid.y + mid.height / 2 - b.y - b.height / 2) <= 0.5);
  const edge = fitBounds({ ...b, x: 9999, y: 9999 }, desktop, true, true);
  assert.ok(
    edge.y + b.height * 0.4 <= desktop.height &&
      edge.x + b.width * 0.65 <= desktop.width,
  );
});

test("角色发顶和袜尖在默认及最大窗口内留有余量", () => {
  const rig = JSON.parse(
    readFileSync(
      new URL("../public/qingque/rig.json", import.meta.url),
      "utf8",
    ),
  );
  const visible = rig.parts.filter((p) => p.visible).map((p) => p.bounds);
  const top = Math.min(...visible.map((p) => p.y));
  const bottom = Math.max(...visible.map((p) => p.y + p.h));
  for (const percent of [minSize, cfg.heightPercent, maxSize]) {
    const { width, height } = petSize(desktop, percent);
    const scale =
      Math.min(width / rig.canvasWidth, height / rig.canvasHeight) *
      petView.zoom;
    const screenY = (y) =>
      (height * (1 - petView.panY)) / 2 + (y - rig.canvasHeight / 2) * scale;
    assert.ok(screenY(top) >= 0.02 * height);
    assert.ok(screenY(bottom) <= 0.98 * height);
    assert.ok(
      Math.abs(
        (screenY(bottom) - screenY(top)) / desktop.height - percent / 100,
      ) < 0.01,
    );
  }
});

import { parseRigManifest } from "../vendor/player/dist/index.js";
import { slots, charmParts } from "../src/ornaments.ts";
import {
  dressManifest,
  garmentFiles,
  charmStates,
  cleanCloset,
} from "../src/closet.ts";
import { readGarments } from "../src/outfitImport.ts";
test("12 件挂饰绑定有效，四处独立佩戴，默认不显示", () => {
  const raw = JSON.parse(readFileSync("public/qingque/rig.json", "utf8"));
  const model = parseRigManifest(dressManifest(raw, {}), "qingque");
  assert.equal(model.parts.length, 140);
  assert.equal(raw.parts.length, 128);
  const parts = charmParts();
  assert.equal(new Set(parts.map((p) => p.id)).size, 12);
  for (const p of parts) {
    assert.ok(!p.visible);
    assert.ok(p.src.startsWith("data:image/svg+xml"));
    assert.ok(model.parts.find((t) => t.id === p.id)?.grip?.at2);
  }
  for (let i = 0; i < 3; i++) {
    const suit = {
      ...cfg,
      ...Object.fromEntries(slots.map((slot) => [slot.key, slot.items[i][0]])),
    };
    cleanCloset(suit, false);
    assert.equal(charmStates(suit).filter((s) => s.visible).length, 4);
    suit.hairCharm = suit.cuffCharm;
    cleanCloset(suit, false);
    assert.equal(charmStates(suit).filter((s) => s.visible).length, 3);
  }
});
test("服装模板与 29 张原图一致，拒绝重复文件、非服装、损坏图片", () => {
  const folder = "public/qingque/parts/";
  const files = Object.keys(garmentFiles).map((n) => folder + n);
  const textures = readGarments(files, () => true);
  assert.equal(Object.keys(textures).length, 29);
  const raw = JSON.parse(readFileSync("public/qingque/rig.json", "utf8"));
  for (const [file, [id, w, h]] of Object.entries(garmentFiles)) {
    const p = raw.parts.find((p) => p.id === id);
    assert.equal(p.bounds.w, w);
    assert.equal(p.bounds.h, h);
    assert.equal(p.src.split("/").at(-1), file);
  }
  const suit = dressManifest(raw, { jacket_torso: "new" });
  assert.equal(suit.parts.find((p) => p.id === "jacket_torso").src, "new");
  assert.equal(
    suit.parts.find((p) => p.id === "face_base").src,
    raw.parts.find((p) => p.id === "face_base").src,
  );
  assert.throws(() => readGarments([files[0], files[0]], () => true), /重复/);
  assert.throws(() => readGarments([folder + "001.png"], () => true), /不属于/);
  assert.throws(() => readGarments([files[0]], () => false), /透明 PNG/);
});

test("历史图片按轮次重发，50轮压缩后仅保留末5轮图片，不进入摘要或记忆", async () => {
  const db = new Store();
  const data = (n) =>
    "data:image/png;base64," +
    Buffer.from("placeholder" + n).toString("base64");
  const urls = (input) =>
    input.flatMap((m) =>
      Array.isArray(m.content)
        ? m.content
            .filter((x) => x.type === "input_image")
            .map((x) => x.image_url)
        : [],
    );
  for (let i = 1; i <= 50; i++)
    db.add(
      1,
      "q" + i,
      answer,
      [],
      true,
      [1, 45, 46, 50].includes(i) ? data(i) : undefined,
    );
  assert.deepEqual(
    urls(context(db, 1, "下一张", cfg, data(51))),
    [1, 45, 46, 50, 51].map(data),
  );
  assert.deepEqual(
    urls(context(db, 1, "q50", cfg, undefined, undefined, undefined, true)),
    [1, 45, 46, 50].map(data),
  );
  let prompts = [];
  await db.maintain({ ...cfg, batch: 50 }, async (kind, prompt) => {
    prompts.push(prompt);
    return kind === "上下文压缩" ? "摘要" : '{"memories":[]}';
  });
  assert.equal(prompts.length, 2);
  assert.ok(!JSON.stringify(prompts).includes("base64"));
  assert.deepEqual(urls(context(db, 1, "之后", cfg)), [46, 50].map(data));
  assert.equal(db.image(1, 1), data(1));
  assert.equal(db.image(2, 1), undefined);
  assert.ok(!JSON.stringify(db.history(1)).includes("base64"));
  const id = db.create();
  assert.deepEqual(urls(context(db, id, "新会话", cfg)), []);
  db.run("delete from chats where id=1");
  assert.equal(db.one("select count(*) n from turn_images").n, 0);
});
test("临时对话只携带其内存中的图片", () => {
  const db = new Store();
  const pic = "data:image/png;base64,TEST";
  const rows = [{ id: 10, q: "问题", a: "答案", imageSource: "sent" }];
  assert.equal(
    context(db, 1, "再看", cfg, undefined, rows, new Map([[10, pic]]))[0]
      .content[1].image_url,
    pic,
  );
  assert.equal(db.history(1).length, 0);
});

import sharp from "sharp";
import { visionImage } from "../src/vision.ts";
import { breeze } from "../src/breeze.ts";
test("无损 WebP 保留颜色、尺寸和半透明像素", async () => {
  const pixels = Buffer.from([120, 202, 15, 255, 7, 66, 245, 77]);
  const png = await sharp(pixels, { raw: { width: 2, height: 1, channels: 4 } })
    .png()
    .toBuffer();
  const out = Buffer.from(
    (
      await visionImage("data:image/png;base64," + png.toString("base64"))
    ).split(",")[1],
    "base64",
  );
  assert.equal(out.toString("ascii", 12, 16), "VP8L");
  assert.deepEqual(await sharp(out).ensureAlpha().raw().toBuffer(), pixels);
});
test("49轮长文本不提前压缩，摘要失败保留所有图片，成功后仍可查缩略图", async () => {
  const db = new Store();
  for (let i = 0; i < 49; i++)
    db.add(1, "x".repeat(1450), answer, [], false, "pic" + i);
  await db.maintain(cfg, async () => {
    throw Error("early");
  });
  db.add(1, "last", answer, [], false, "last");
  await assert.rejects(
    db.maintain(cfg, async () => ""),
    /摘要为空/,
  );
  assert.equal(
    context(db, 1, "ask", cfg).filter((m) => Array.isArray(m.content)).length,
    50,
  );
  await db.maintain(cfg, async () => "摘要");
  assert.equal(db.history(1).filter((r) => r.imageCount === 1).length, 50);
  assert.equal(db.image(1, 1), "pic0");
  assert.equal(
    context(db, 1, "ask", cfg).filter((m) => Array.isArray(m.content)).length,
    5,
  );
});
test("风力只改变衣料，领口袖口固定，无累计漂移", () => {
  const renderer = { drawPartMesh: (p) => Array.from(p.deformedPositions) };
  const set = breeze(renderer);
  const rest = new Float32Array([1040, 745, 1180, 1440, 1380, 1775]);
  const render = (id) =>
    renderer.drawPartMesh({
      meta: { id },
      basePositions: rest,
      deformedPositions: rest,
    });
  set(3, 100);
  const first = render("jacket_torso");
  assert.deepEqual(first.slice(0, 2), [1040, 745]);
  assert.notEqual(first[4], 1380);
  assert.deepEqual(render("pajama_97"), first);
  assert.equal(render("arm_L_100")[4], 1380);
  assert.deepEqual(render("lower_115"), Array.from(rest));
  set(4, 100);
  assert.notDeepEqual(render("jacket_torso"), first);
  set(5, 0);
  assert.deepEqual(render("jacket_torso"), Array.from(rest));
});

test("自动主题使用本机时钟，手动模式不受时段影响", () => {
  for (let h = 0; h < 24; h++) {
    assert.equal(isNight("auto", h), h < 7 || h >= 19);
    assert.equal(isNight("dark", h), true);
    assert.equal(isNight("light", h), false);
  }
});
test("85% 时尖端距头顶约 20px，拖动及缩放跟随角色", () => {
  const b = homeBounds(desktop, 85);
  const { bounds, font, tip } = captionLayout(b, desktop, 85, 15);
  const head = b.y + b.height * 0.0323;
  assert.ok(Math.abs(head - bounds.y - bounds.height - 20) < 1);
  assert.ok(Math.abs(bounds.x + tip - b.x - b.width / 2) <= 1);
  const shifted = captionLayout(
    { ...b, x: b.x - 130, y: b.y + 45 },
    desktop,
    85,
    15,
  );
  assert.equal(shifted.bounds.x, bounds.x - 130);
  assert.equal(shifted.bounds.y, bounds.y + 45);
  const small = captionLayout(homeBounds(desktop, 18), desktop, 18, 15);
  assert.ok(
    small.font < font && small.font >= 11 && small.bounds.width < bounds.width,
  );
});
test("气泡在负坐标副屏及屏幕顶边保持可见", () => {
  const area = { ...desktop, x: -1920, y: -200 };
  for (const x of [-2060, -200]) {
    const { bounds: r } = captionLayout(
      { ...homeBounds(area, 85), x, y: -200 },
      area,
      85,
      15,
    );
    assert.ok(r.x >= area.x && r.x + r.width <= 0 && r.y >= area.y);
  }
});

import {
  asksForDesktop,
  captureScope,
  allowsCaptureTool,
  primarySource,
  screenImage,
  declinesCapture,
} from "../src/desktop.ts";
test("桌面视觉请求与硬件、教程、禁止截图区分", () => {
  for (const q of [
    "猜猜我的桌面啥样",
    "你看看我的桌面",
    "我现在的壁纸好看吗",
    "屏幕上有什么窗口？",
  ])
    assert.equal(asksForDesktop(q), true, q);
  for (const q of [
    "看看屏幕分辨率",
    "怎么截图",
    "实现桌面截图功能",
    "不要截图，猜猜我的桌面",
    "你盲猜我桌面啥样",
    "今天几点",
  ])
    assert.equal(asksForDesktop(q), false, q);
  assert.ok(declinesCapture("别用截图工具，猜猜我的桌面"));
});
test("限制主屏时仅保留已授权的窗口工具，全面拒绝时不开放视觉", () => {
  const tools = ["desktop", "observe", "mouse", "time"];
  for (const q of [
    "雀儿，只看当前青雀窗口，别截整个桌面。左侧有哪些入口？",
    "请仅用 observe 看当前青雀窗口，单击搜索框。仅限本窗口，禁止截全屏。",
    "禁止全屏截图，只观察当前窗口",
    "只看当前窗口，屏幕上有什么？",
    "仅限当前青雀对话窗口，其他地方都别动",
  ]) {
    const allow = (name) => allowsCaptureTool(captureScope(q), name);
    assert.deepEqual(tools.filter(allow), ["observe", "mouse", "time"], q);
    assert.deepEqual(["desktop", "time"].filter(allow), ["time"]);
    assert.equal(asksForDesktop(q), false);
  }
  for (const q of [
    "禁止截全屏",
    "只看当前窗口，不准截图",
    "不要截图，禁止截全屏，看看窗口",
    "不许看窗口，别截整个桌面",
    "禁止任何截图，只看窗口",
    "别用截图工具，猜猜我的桌面",
  ]) {
    assert.deepEqual(
      tools.filter((n) => allowsCaptureTool(captureScope(q), n)),
      ["time"],
      q,
    );
    assert.equal(asksForDesktop(q), false);
  }
  assert.equal(captureScope("看看我的桌面"), "normal");
});
test("文件调用按操作记录，不保存路径和关键词并兼容旧记录", async () => {
  const { fileToolLabels } = await import("../src/common.ts");
  const ops = ["list", "search", "read"];
  const log = [],
    actual = [];
  await runLoop({
    ...params(),
    cfg: { ...cfg, steps: 5 },
    available: [{ name: "file" }],
    log: (name) => log.push(name),
    execute: async (name, a) => {
      actual.push([name, a.op]);
      return "test";
    },
    send: async () =>
      ops.length
        ? {
            out: [
              {
                type: "function_call",
                name: "file",
                call_id: String(ops.length),
                arguments: JSON.stringify({
                  op: ops.shift(),
                  path: "private.txt",
                  keyword: "private",
                }),
              },
            ],
          }
        : { text: JSON.stringify(answer), out: [] },
  });
  assert.deepEqual(actual, [
    ["file", "list"],
    ["file", "search"],
    ["file", "read"],
  ]);
  assert.deepEqual(log, ["file_list", "file_search", "file_read"]);
  assert.deepEqual(
    log.map((n) => fileToolLabels[n]),
    ["列出目录", "搜索文件", "读取文件"],
  );
  assert.equal(fileToolLabels.file, "文件操作");
});
test("双屏按主屏 ID 取图，无法识别时不回退到副屏", () => {
  const sources = [{ display_id: "2" }, { display_id: "5" }];
  assert.equal(primarySource(sources, 5), sources[1]);
  assert.equal(primarySource(sources, 8), undefined);
});
const visualParams = () => ({
  ...params(),
  available: [{ name: "desktop" }],
  input: [{ role: "user", content: "猜猜我的桌面啥样" }],
  desktopRequested: true,
});
test("直接观察主屏时首个请求即含完整 PNG，图片不会变成截断的文本", async () => {
  const pixels = Buffer.alloc(256 * 256 * 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = ((i * i) >> 7) % 256;
  const png = await sharp(pixels, {
    raw: { width: 256, height: 256, channels: 3 },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const capture = screenImage("主屏", 256, 256, png);
  assert.ok(capture[1].image_url.length > 18000);
  for (const direct of [true, false]) {
    let n = 0,
      shots = 0;
    await runLoop({
      ...visualParams(),
      desktopRequested: direct,
      execute: async (name) => {
        assert.equal(name, "desktop");
        shots++;
        return capture;
      },
      send: async ({ input, tools }) => {
        if (!direct && !n++)
          return { out: [{ ...tool.out[0], name: "desktop" }] };
        assert.equal(tools.length, 0);
        const msg = input.at(-1);
        assert.equal(msg.role, "user");
        const img = msg.content.at(-1);
        assert.equal(img.type, "input_image");
        assert.deepEqual(
          Buffer.from(img.image_url.split(",")[1], "base64"),
          png,
        );
        if (direct) assert.equal(msg.content[0].text, "猜猜我的桌面啥样");
        else assert.equal(input.at(-2).type, "function_call_output");
        return { out: [], text: JSON.stringify(answer) };
      },
    });
    assert.equal(shots, 1);
  }
});
test("拒绝或取消观察不发送图片", async () => {
  let sent = 0;
  for (const abort of [true, false]) {
    const ctrl = new AbortController();
    await assert.rejects(
      runLoop({
        ...visualParams(),
        signal: ctrl.signal,
        execute: async () => {
          if (!abort) throw Error("未授权");
          ctrl.abort();
          return [];
        },
        send: async () => {
          sent++;
        },
      }),
    );
  }
  assert.equal(sent, 0);
});

import { letters, replyHistory } from "../src/common.ts";
import { deliver, typingMs } from "../src/delivery.ts";
import { request } from "../src/agent.ts";
test("连续分段按编号排列，一字可发，整条120字且不拆复合表情", () => {
  const a = reply(
    JSON.stringify({ seg2: "👩‍💻".repeat(125), emoji: "shy", seg1: "嗯" }),
  );
  const lines = a.content.split("\n");
  assert.equal(lines[0], "嗯");
  assert.ok(lines.every((s) => letters(s).length <= 25));
  assert.equal(letters(lines.join("")).length, 120);
  assert.deepEqual(reply(replyHistory(a.content, a.emoji)), a);
  for (const value of [
    { seg2: "缺失" },
    { seg1: "<think>草稿</think>正文" },
    { seg1: "你好", reasoning: "推理" },
  ])
    assert.throws(() => reply(JSON.stringify(value)));
});
test("模型推理项和非正文部分不会进入回复", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      output: [
        { type: "reasoning", content: [{ type: "output_text", text: "草稿" }] },
        {
          type: "message",
          role: "assistant",
          content: [
            { type: "reasoning_text", text: "思考" },
            { type: "output_text", text: '{"seg1":"好呀"}' },
          ],
        },
      ],
    }),
  );
  const res = await request(
    "mock",
    { run() {} },
    {},
    0,
    "test",
    new AbortController().signal,
  );
  assert.equal(reply(res.text).content, "好呀");
});
test("每轮只有首段触发表情，重复消息、语音播放与回退均不重触发", async () => {
  for (const voice of [undefined, async () => true, async () => false]) {
    const flags = [];
    await deliver(
      "嗯\n嗯\n好呀",
      new AbortController().signal,
      (_, __, first) => flags.push(first),
      voice,
      async () => {},
    );
    assert.deepEqual(flags, [true, false, false]);
  }
});
test("无语音逐段延迟1到7秒，停止后不再显示下一句", async () => {
  const ctrl = new AbortController(),
    events = [];
  assert.equal(typingMs("嗯", 0), 1000);
  assert.equal(typingMs("字".repeat(25), 1), 7000);
  await deliver(
    "甲\n乙",
    ctrl.signal,
    (line, shown) => events.push(shown),
    undefined,
    async (ms) => {
      assert.ok(ms >= 1000 && ms <= 7000);
      events.push("等");
    },
  );
  assert.deepEqual(events, ["等", "甲", "等", "甲\n乙"]);
  await assert.rejects(
    deliver(
      "丙",
      ctrl.signal,
      () => assert.fail(),
      undefined,
      async () => ctrl.abort(),
    ),
    { name: "AbortError" },
  );
});
test("语音播完才展示下句，末句也要等播放结束", async () => {
  const events = [];
  let finish;
  const p = deliver(
    "甲\n乙",
    new AbortController().signal,
    (s) => events.push(s),
    () => new Promise((resolve) => (finish = resolve)),
  );
  assert.deepEqual(events, ["甲"]);
  finish(true);
  await Promise.resolve();
  assert.deepEqual(events, ["甲", "乙"]);
  finish(true);
  await p;
});
test("气泡从1至25字全量排版，不截字，短句放大", () => {
  for (const percent of [18, 52, 85]) {
    const b = homeBounds(desktop, percent);
    for (const base of [12, 15, 22]) {
      for (let n = 1; n <= 25; n++) {
        const text = "雀".repeat(n - 1) + "！";
        const { lines, bounds, font } = captionLayout(
          b,
          desktop,
          percent,
          base,
          text,
        );
        assert.equal(lines.join(""), text);
        assert.ok(
          lines.every((s) => letters(s).length * font <= bounds.width - 50),
        );
        assert.ok(lines.length * font * 1.4 + 34 <= bounds.height);
      }
    }
    assert.ok(
      captionLayout(b, desktop, percent, 15, "嗯").font >
        captionLayout(b, desktop, percent, 15, "哈".repeat(25)).font,
    );
  }
});
test("下肢动作不依赖风力，袜口接缝一致，脚尖着地，可关闭且不漂移", () => {
  const renderer = { drawPartMesh: (p) => Array.from(p.deformedPositions) };
  const frame = breeze(renderer);
  const pos = new Float32Array([
    1290, 2190, 1320, 2500, 1350, 3380, 1350, 3760,
  ]);
  const draw = (id) =>
    renderer.drawPartMesh({
      meta: { id },
      basePositions: pos,
      deformedPositions: pos,
    });
  frame(2, 0, 100);
  const a = draw("lower_120");
  assert.notEqual(a[0], pos[0]);
  assert.deepEqual(draw("lower_119"), a);
  assert.deepEqual(a.slice(-2), Array.from(pos.slice(-2)));
  frame(4, 0, 100);
  assert.notDeepEqual(draw("lower_120"), a);
  frame(2, 0, 100);
  assert.deepEqual(draw("lower_120"), a);
  frame(2, 100, 0);
  assert.deepEqual(draw("lower_120"), Array.from(pos));
});

import {
  asksAboutSelf,
  mirrorKey,
  attachLook,
  describeLook,
} from "../src/mirror.ts";
test("给青雀换衣触发观察本人，区分用户的衣服和桌面", () => {
  const q = "我又给你换了一身衣服，怎么样，喜欢吗？";
  for (const x of [
    q,
    "看看屏幕上的自己",
    "你穿的是什么颜色？",
    "你头上戴了什么",
    "青雀这身怎么样",
  ])
    assert.ok(asksAboutSelf(x), x);
  assert.ok(asksAboutSelf("那现在呢？", q));
  for (const x of [
    "你看我这身好看吗",
    "你觉得我穿的是什么颜色",
    "你看看我的桌面",
    "我给你换了个模型",
    "我今天穿什么",
    "如何开发换装功能",
  ])
    assert.equal(asksAboutSelf(x), false, x);
});
test("当前青雀画面放在历史图、用户图之后，指明衣橱和挂件", async () => {
  const c = { ...cfg, outfit: "tea", hairCharm: "clover", pocketCharm: "tile" };
  const history = [
    { role: "assistant", content: "以前是紫裙子" },
    {
      role: "user",
      content: [
        { type: "input_text", text: "衣服好看吗？" },
        { type: "input_image", image_url: "old" },
      ],
    },
  ];
  const look = attachLook(history, c, "data:image/png;base64,AQ==");
  assert.match(look, /浅竹青/);
  assert.match(look, /短裤/);
  assert.match(look, /四叶草/);
  assert.match(look, /一叶牌/);
  assert.doesNotMatch(look, /青缎结/);
  await runLoop({
    ...params(),
    cfg: c,
    look,
    input: history,
    send: async (body) => {
      assert.match(body.instructions, /青雀本人画面为准/);
      assert.equal(
        body.input.at(-1).content.at(-1).image_url,
        "data:image/png;base64,AQ==",
      );
      assert.equal(body.input.at(-1).content[1].image_url, "old");
      return { text: '{"seg1":"这身浅竹青好看！","emoji":"happy"}', out: [] };
    },
  });
});
test("换装版本和配饰变化使旧帧失效，缺图时不捏造自定义颜色", () => {
  const c = { ...cfg, outfit: "custom" };
  assert.notEqual(mirrorKey(c, 1), mirrorKey(c, 2));
  assert.notEqual(mirrorKey(c, 1), mirrorKey({ ...c, cuffCharm: "fish" }, 1));
  const input = [{ role: "user", content: "你穿什么？" }];
  assert.match(attachLook(input, c), /不能声称已看过/);
  assert.match(describeLook(c), /颜色图案未知/);
  assert.equal(input[0].content.length, 1);
});

import { createServer } from "node:http";
import { Providers } from "../src/providers.ts";
import {
  builtin,
  normalizeBase,
  listModels,
  payload,
  profile,
} from "../src/llm.ts";
test("提供商配置持久化，密钥仅限原地址，切换不影响 TTS", () => {
  let raw = "";
  const vault = {
    encryptString: (v) => Buffer.from(v),
    decryptString: (b) => b.toString(),
  };
  const p = new Providers("env-secret", vault, (v) => (raw = v));
  const item = {
    id: "demo",
    name: "测试",
    protocol: "chat",
    base: "https://example.test/v1",
    model: "m",
  };
  assert.equal(p.key, "env-secret");
  assert.equal(p.resolve(item).key, "");
  p.apply({ ...item, secret: "new-secret", tts: true });
  assert.equal(p.key, "new-secret");
  assert.ok(!JSON.stringify(p.publicInfo()).includes("secret"));
  const next = new Providers("env-secret", vault, () => {}, raw);
  assert.equal(next.key, "new-secret");
  assert.ok(!("tts" in next.active));
  assert.equal(
    next.resolve({ ...item, editId: "demo", base: "https://other.test/v1" })
      .key,
    "",
  );
  assert.throws(() =>
    next.resolve({ ...builtin, editId: "deepseek", base: item.base }),
  );
  next.remove("demo");
  assert.equal(next.key, "env-secret");
});
test("规范接口和两种协议，排除语音类模型", () => {
  assert.equal(
    normalizeBase("https://api.openai.com"),
    "https://api.openai.com/v1",
  );
  assert.equal(
    normalizeBase("http://localhost:8000/v1/chat/completions/"),
    "http://localhost:8000/v1",
  );
  assert.equal(
    normalizeBase("https://example.org/api/v1/responses"),
    "https://example.org/api/v1",
  );
  for (const u of [
    "http://example.org",
    "https://me:pw@example.org",
    "https://example.org/?key=abc",
  ])
    assert.throws(() => normalizeBase(u));
  assert.throws(() => profile({ ...builtin, protocol: "gemini" }));
  assert.throws(() => profile({ ...builtin, model: "gpt-4o-mini-tts" }));
  const b = payload(
    { ...builtin, protocol: "chat", base: "https://api.openai.com/v1" },
    {
      input: "总结",
      max_output_tokens: 512,
      text: { format: { type: "json_object" } },
    },
  );
  assert.equal(b.messages[0].content, "总结");
  assert.equal(b.max_completion_tokens, 512);
  assert.equal(b.response_format.type, "json_object");
});
test("本地 HTTP 服务验证模型发现、图文、两种协议多轮工具及用量", async (t) => {
  const requests = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const data = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString())
      : {};
    requests.push({ path: req.url, auth: req.headers.authorization, data });
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/v1/models")
      return res.end(
        JSON.stringify({
          data: [{ id: "tts-1" }, { id: "z" }, { id: "z" }, { id: "a" }],
        }),
      );
    const chat = req.url.endsWith("/chat/completions");
    const again = chat
      ? data.messages.at(-1).role === "tool"
      : data.input.at(-1).type === "function_call_output";
    const fn = { name: "time", arguments: "{}" },
      text = '{"seg1":"好"}';
    res.end(
      JSON.stringify(
        chat
          ? {
              choices: [
                {
                  message: again
                    ? { content: text }
                    : {
                        tool_calls: [
                          { type: "function", id: "one", function: fn },
                        ],
                      },
                },
              ],
              usage: {
                prompt_tokens: 12,
                completion_tokens: 5,
                prompt_tokens_details: { cached_tokens: 2 },
              },
            }
          : {
              output: again
                ? [
                    {
                      type: "message",
                      content: [{ type: "output_text", text }],
                    },
                  ]
                : [{ type: "function_call", call_id: "one", ...fn }],
              usage: {
                input_tokens: 12,
                output_tokens: 5,
                input_tokens_details: { cached_tokens: 2 },
              },
            },
      ),
    );
  });
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  assert.deepEqual(await listModels(base, "demo"), ["a", "z"]);
  for (const protocol of ["chat", "responses"]) {
    const endpoint = { base, model: "z", protocol };
    const original = requests.length;
    const db = {
      run(...args) {
        assert.deepEqual(args.slice(3, 6), [12, 5, 2]);
      },
    };
    const signal = new AbortController().signal;
    const result = await runLoop({
      ...params(),
      signal,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: "描述" },
            { type: "input_image", image_url: "data:image/png;base64,AQ==" },
          ],
        },
      ],
      available: [
        { type: "function", name: "time", parameters: { type: "object" } },
      ],
      send: (body) => request("demo", db, body, 1, "test", signal, endpoint),
    });
    assert.equal(result.content, "好");
    const [first, last] = requests.slice(original);
    assert.equal(first.data.model, "z");
    if (protocol === "chat") {
      assert.equal(first.path, "/v1/chat/completions");
      assert.equal(first.data.messages[0].role, "system");
      assert.equal(
        first.data.messages[1].content[1].image_url.url,
        "data:image/png;base64,AQ==",
      );
      assert.equal(first.data.tools[0].function.name, "time");
      assert.equal(last.data.messages.at(-1).tool_call_id, "one");
      assert.equal(last.data.messages.at(-2).tool_calls[0].id, "one");
    } else {
      assert.equal(first.path, "/v1/responses");
      assert.equal(first.data.tools[0].name, "time");
      assert.equal(last.data.input.at(-1).call_id, "one");
    }
  }
  assert.ok(requests.every((r) => r.auth === "Bearer demo"));
});

import { qwenBeijing, isQwenBeijing } from "../src/llm.ts";
test("千问北京站留空、变量名、重启复用环境变量，密钥不落盘也不发给别的地址", () => {
  let raw = "";
  const spec = {
    base: qwenBeijing + "/",
    protocol: "chat",
    id: "qwen",
    model: "qwen-plus",
  };
  const vault = {
    encryptString: (v) => Buffer.from(v),
    decryptString: (v) => v.toString(),
  };
  const p = new Providers(
    "deep-test",
    vault,
    (v) => (raw = v),
    undefined,
    "dash-test",
  );
  assert.equal(p.resolve(spec).key, "dash-test");
  assert.equal(
    p.resolve({ ...spec, secret: "DASHSCOPE_API_KEY" }).key,
    "dash-test",
  );
  assert.equal(p.resolve({ ...spec, secret: "manual" }).key, "manual");
  for (const base of [
    "https://cn-beijing.maas.qianwenaiapi.com.example.org/compatible-mode/v1",
    qwenBeijing + "/other",
    "http://localhost:1234/v1",
  ]) {
    assert.equal(isQwenBeijing(base), false);
    assert.equal(p.resolve({ ...spec, base }).key, "");
    assert.throws(() =>
      p.resolve({ ...spec, base, secret: "DASHSCOPE_API_KEY" }),
    );
  }
  p.apply(spec);
  assert.equal(p.key, "dash-test");
  assert.ok(!raw.includes("dash-test") && !raw.includes("sealed"));
  assert.ok(!JSON.stringify(p.publicInfo()).includes("dash-test"));
  const next = new Providers("deep-test", vault, () => {}, raw, "renewed");
  assert.equal(next.key, "renewed");
  assert.throws(
    () => new Providers("deep-test", vault, () => {}).resolve(spec),
    /DASHSCOPE/,
  );
});

import {
  legChoices,
  legDefaults,
  legStyle,
  legDescription,
} from "../src/legwear.ts";
test("袜装保留原图，切换时替换连续腿部网格，镜像同步", () => {
  const raw = JSON.parse(readFileSync("public/qingque/rig.json", "utf8"));
  assert.deepEqual(legStyle({ sockCut: "unknown" }), legDefaults);
  assert.equal(dressManifest(raw, {}, legDefaults).parts.length, 140);
  for (const sockCut of Object.keys(legChoices[0].items)) {
    const cfg = { sockCut, sockTone: "black", legCharm: "bird" };
    const rig = parseRigManifest(dressManifest(raw, {}, cfg), "qingque");
    assert.equal(rig.parts.length, 134);
    assert.notEqual(mirrorKey(cfg, 0), mirrorKey({}, 0));
    assert.match(describeLook(cfg), /小鸟/);
    for (const id of ["lower_120", "lower_124"]) {
      const part = rig.parts.find((p) => p.id === id);
      assert.match(part.src, /^data:image\/svg/);
      assert.equal(part.bounds.h, 1930);
    }
  }
  assert.equal(legDescription({ sockCut: "bare" }), "光脚");
  assert.doesNotMatch(legDescription({ sockCut: "tights" }), /素边/);
});

import { dye } from "../src/fabric.ts";
test("深色睡衣保留明暗、滚边与透明度，衣橱识别名称", () => {
  for (const [outfit, name] of [
    ["midnight", "午夜星蓝"],
    ["wine", "暮色酒红"],
    ["bamboo", "墨竹青"],
  ]) {
    const cfg = { outfit };
    cleanCloset(cfg, false);
    assert.ok(describeLook(cfg).includes(name));
    const px = new Uint8ClampedArray([
      188, 204, 216, 129, 120, 140, 150, 255, 240, 232, 222, 255,
    ]);
    dye(px, outfit);
    assert.equal(px[3], 129);
    assert.ok(px[0] > px[4] && px[8] > px[0] && px[8] > 200);
  }
});

import { collection, suit } from "../src/collection.ts";
test("五套时装 × 上下装 × 鞋履组合有完整网格和配饰挂点", () => {
  const raw = JSON.parse(readFileSync("public/qingque/rig.json", "utf8"));
  const images = Object.fromEntries(
    collection.map((o) => [
      o.id,
      Object.fromEntries(
        ["left", "right", "top", "back", "bottom"].map((n) => [
          n,
          o.id + n + ".png",
        ]),
      ),
    ]),
  );
  const variants = new Set();
  for (const t of collection)
    for (const b of collection)
      for (const shoe of [...collection, null]) {
        const c = {
          ...cfg,
          ...suit(t.id),
          bottom: b.id,
          shoes: shoe?.id || "",
        };
        cleanCloset(c, false);
        variants.add(mirrorKey(c, 0));
        const m = parseRigManifest(
          dressManifest(raw, {}, c, images),
          "qingque",
        );
        const byId = new Map(m.parts.map((p) => [p.id, p]));
        assert.equal(byId.size, m.parts.length);
        for (const p of m.parts) if (p.grip) assert.ok(byId.has(p.grip.part));
        assert.equal(byId.get("fashion_top").src, images[t.id].top);
        assert.equal(byId.get("fashion_bottom").src, images[b.id].bottom);
        assert.equal(
          byId.get("fashion_left")?.src,
          shoe ? images[shoe.id].left : undefined,
        );
        assert.ok(
          !byId.has("lower_115") && !byId.has("arm_L") && byId.has("arm_L_109"),
        );
        assert.ok(
          describeLook(c).includes(t.top) &&
            describeLook(c).includes(b.bottom) &&
            describeLook(c).includes(shoe?.shoes || "未穿鞋"),
        );
      }
  assert.equal(variants.size, 150);
});
test("旧设置、无效时装、脱鞋和换袜恢复", () => {
  const c = { outfit: "tea" };
  cleanCloset(c, false);
  assert.equal(c.outfit, "tea");
  assert.equal(c.shoes, "");
  Object.assign(c, { outfit: "city", bottom: "../bad", shoes: "../rider" });
  cleanCloset(c, false);
  assert.equal(c.bottom, "city");
  assert.equal(c.shoes, "");
  assert.ok(asksAboutSelf("你这双鞋怎么样？"));
  const raw = JSON.parse(readFileSync("public/qingque/rig.json", "utf8"));
  const legs = (shoes) =>
    decodeURIComponent(
      dressManifest(
        raw,
        {},
        { shoes, sockCut: "bare" },
        { winter: { left: "a", right: "b" } },
      ).parts.find((p) => p.id === "lower_120").src,
    );
  assert.match(legs("winter"), /clipPath id="foot"/);
  assert.doesNotMatch(legs(""), /clipPath id="foot"/);
});
test("鞋子和脚踝同步，风力不拉开新款袖口", () => {
  let result;
  const renderer = {
      drawPartMesh(p) {
        result = Array.from(p.deformedPositions);
      },
    },
    set = breeze(renderer);
  function at(id, x, y) {
    renderer.drawPartMesh({
      meta: { id },
      basePositions: [x, y],
      deformedPositions: new Float32Array([x, y]),
    });
    return result;
  }
  for (let i = 0; i < 60; i++) {
    set(i * 0.3, 150, 150);
    assert.deepEqual(at("fashion_left", 844, 3390), at("lower_125", 844, 3390));
    assert.deepEqual(
      at("fashion_right", 1370, 3400),
      at("lower_121", 1370, 3400),
    );
    assert.deepEqual(at("fashion_top", 560, 1730), [560, 1730]);
  }
});
import "./wardrobe.mjs";

import "./dye.mjs";

import { softenStockKnee } from "../src/fabric.ts";
import { legSvg as renderSock } from "../src/legwear.ts";
test("Only thin white knee coverings use the local stretch gradient", () => {
  for (const sockCut of ["bare", "short", "mid", "high", "tights"])
    for (const sockTone of ["white", "black"])
      for (const sockFabric of ["matte", "light", "silk"]) {
        const svg = renderSock(
          { ...legDefaults, sockCut, sockTone, sockFabric },
          true,
        );
        assert.equal(
          svg.includes("url(#stretch)"),
          ["high", "tights"].includes(sockCut) &&
            sockTone === "white" &&
            sockFabric !== "matte",
        );
      }
});
test("Stock knee tint keeps alpha and the calf intact", () => {
  const img = new Uint8ClampedArray(310 * 800 * 4).fill(255);
  const k = (354 * 310 + 107) * 4;
  img.fill(218, k, k + 3);
  img[k + 7] = 50;
  softenStockKnee(img, 310, true);
  assert.ok(img[k] > img[k + 1]);
  assert.equal(img[k + 3], 255);
  assert.equal(img[k + 7], 50);
  assert.equal(img[k + 5], 255);
  assert.ok(img.slice(552 * 310 * 4).every((x) => x === 255));
});
import { retrieveLore, loreContext } from "../src/lore.ts";
import { persona, upgradePersona } from "../src/persona.ts";

test("旧版默认人格自动升级，保留手写内容和明确的知识库选项", () => {
  const old =
    "你是青雀，一位爱摸鱼、喜欢打麻将的桌面伙伴。自然地用中文聊天，偶尔俏皮，正事优先。简洁诚实，不要每句话都加口头禅。";
  assert.deepEqual(upgradePersona({ persona: old }), {
    persona,
    loreEnabled: true,
  });
  assert.deepEqual(upgradePersona({ persona: "自定义" }), {
    persona: "自定义",
    loreEnabled: false,
  });
  assert.equal(
    upgradePersona({ persona: "自定义", loreEnabled: true }).loreEnabled,
    true,
  );
  assert.equal(
    upgradePersona({ persona, loreEnabled: false }).loreEnabled,
    false,
  );
  assert.equal(cfg.persona, persona);
  assert.equal(cfg.loreEnabled, true);
});
test("单路 BM25 人物别名、剧情边界、短追问和不相关消息", () => {
  for (const [q, source] of [
    ["粉头发的小领导是谁", "R01"],
    ["你和小桂子熟吗", "R05"],
    ["太卜大人", "R01"],
    ["你和铖杰怎么认识的", "R23"],
    ["青总辞职创业", "R28"],
    ["为何每次都考六十分", "07"],
    ["谁发明了帝垣琼玉", "R29"],
  ])
    assert.equal(retrieveLore(q)[0]?.source, source, q);
  assert.match(loreContext("已经接任玉阙将军了？"), /尚未确认/);
  assert.equal(retrieveLore("那她呢？", "符玄")[0].source, "R01");
  assert.equal(retrieveLore("白露呢？", "符玄")[0].source, "R07");
  for (const q of [
    "今天加班好累",
    "我这次考得差",
    "我请了年假",
    "雀儿",
    "帮我看看电脑内存",
    "我回来了",
    "打开米哈游启动器",
    "你有什么功能",
  ])
    assert.equal(loreContext(q, "符玄"), "", q);
  assert.equal(retrieveLore("符玄 爻光 白露 桂乃芬 玲可").length, 3);
});
test("角色资料从用户记忆隔离，支持关闭、临时会话和重新回答", () => {
  const d = new Store(),
    id = d.chats()[0].id;
  try {
    d.remember("私人偏好");
    const prior = { q: "说说符玄", a: "嗯", emoji: "default" };
    const background = (m) =>
      m.role === "user" && m.content.startsWith("角色往事");
    const normal = context(d, id, prior.q, cfg);
    assert.ok(normal.some(background));
    assert.equal(normal.at(-1).content, prior.q);
    assert.ok(
      !context(d, id, prior.q, { ...cfg, loreEnabled: false }).some(background),
    );
    const temp = context(d, id, "那她呢", cfg, undefined, [prior]);
    assert.ok(temp.some(background));
    assert.doesNotMatch(JSON.stringify(temp), /私人偏好/);
    const retry = context(
      d,
      id,
      "那她呢",
      cfg,
      undefined,
      [prior, { ...prior, q: "那她呢" }],
      undefined,
      true,
    );
    assert.equal(retry.find(background).content, temp.find(background).content);
    assert.doesNotMatch(
      JSON.stringify(d.all("select * from memory")),
      /太卜|符玄/,
    );
    assert.equal(d.history(id).length, 0);
  } finally {
    d.close();
  }
});
test("纯角色话题不提供电脑工具，混合时间请求保留原授权", async () => {
  const d = new Store();
  try {
    for (const [q, names] of [
      ["你已经接任玉阙将军了？", []],
      ["符玄找我，顺便看下现在几点", ["time"]],
      ["帮我看看几点了", ["time"]],
    ]) {
      let requests = 0;
      await runLoop({
        ...params(),
        input: context(d, 1, q, cfg, undefined, []),
        send: async (body) => {
          requests++;
          assert.deepEqual(
            body.tools.map((t) => t.name),
            names,
          );
          assert.ok(body.instructions.startsWith(persona));
          return { out: [], text: JSON.stringify(answer) };
        },
      });
      assert.equal(requests, 1);
    }
  } finally {
    d.close();
  }
});
test("符玄的上司身份、牌手比喻与岁阳分别召回", () => {
  const ordinary = loreContext(
    "雀儿啊，你对每天说你的那个粉毛小矮子怎么说？就是太卜大人",
  );
  assert.match(ordinary, /直属上司/);
  assert.doesNotMatch(ordinary, /最棒的牌手|犀焰|岁阳/);
  for (const q of [
    "你和符玄打牌谁赢？",
    "那她牌技怎么样？",
    "你们俩打过牌吗？",
  ]) {
    const text = loreContext(q, "你躲着太卜大人吗？");
    assert.match(text, /不会陪青雀打牌/);
    assert.doesNotMatch(text, /牌风|杠上开花/);
  }
  const metaphor = loreContext(
    "那你为什么说她是最棒的牌手？",
    "你和太卜大人打过牌吗？",
  );
  assert.match(metaphor, /比喻符玄/);
  assert.doesNotMatch(metaphor, /犀焰/);
  for (const q of [
    "符玄被谁附身了？",
    "附身太卜大人的是谁？",
    "那她被谁附体了？",
    "犀焰是谁？",
  ]) {
    const text = loreContext(q, "你觉得符玄怎么样？");
    assert.match(text, /犀焰是能预测休咎的岁阳/);
    assert.match(text, /第二种解法/);
    assert.doesNotMatch(text, /犀照|帝玉集团/);
  }
  assert.match(loreContext("浮烟是谁？"), /浮烟是另一只岁阳/);
  assert.doesNotMatch(loreContext("你被岁阳附身了？"), /犀焰/);
  assert.doesNotMatch(loreContext("她呢？", "符玄和白露"), /直属上司/);
});
test("日常陪伴不因泛词插入角色剧情，明确想听趣事时有素材", () => {
  for (const q of [
    "雀儿",
    "好兄弟，我回来啦",
    "没事，就想喊你一下",
    "我今天不想升职，只想躺平",
    "我想安静地陪你待一会",
    "我手抽筋了",
    "我只想摆烂",
    "你相信命运吗",
    "今天看老板娘脸色，累了",
    "我要抓包调试",
    "我想你了",
  ])
    assert.equal(loreContext(q, "你怎么看符玄"), "", q);
  assert.match(loreContext("累了，能说点有意思的小事吗？"), /小桂子/);
});
test("1.4.5 原版人格随版本升级，用户的改动与开关保留", () => {
  const old = JSON.parse(
    readFileSync(new URL("../src/persona-145.json", import.meta.url), "utf8"),
  );
  assert.notEqual(old, persona);
  assert.deepEqual(upgradePersona({ persona: old, loreEnabled: false }), {
    persona,
    loreEnabled: false,
  });
  assert.equal(
    upgradePersona({ persona: old + "自定义称呼" }).persona,
    old + "自定义称呼",
  );
  assert.match(persona, /符玄从不陪你打牌/);
  assert.doesNotMatch(persona, /犀照/);
});
