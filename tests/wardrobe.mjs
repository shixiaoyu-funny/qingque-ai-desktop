import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/common.ts";
import {
  fresh,
  manage,
  tick,
  phase,
  restoreBook,
  manual,
  snapshot,
  locks,
} from "../src/wardrobeBook.ts";
import { suit, collectionKey, wardrobeSets } from "../src/collection.ts";
import { tone } from "../src/palette.ts";
const time = (h, d = 8) => new Date(2026, 10, d, h);
function setup(prefs = {}, allowed = ["daily", "day", "auto", "random"]) {
  const b = fresh(),
    c = { ...defaults, ...suit("lounge") },
    r = {
      ...defaults,
      ...suit("rider"),
      bottom: "academy",
      topColor: "iris",
      sockTone: "black",
    };
  const cmd = (op, a, now = time(7)) => manage(b, c, 0, op, a, now);
  manage(b, r, 0, "save", "夜骑");
  for (const use of allowed) cmd("allow", { id: 1, use, on: true });
  cmd("prefs", prefs);
  return { b, c, r, cmd };
}
test("wardrobe defaults and per-look opt in", () => {
  const { b, c, cmd } = setup({}, []);
  assert.deepEqual(b.items[0].uses, []);
  assert.equal(b.prefs.favorites, true);
  assert.equal(b.prefs.mode, "off");
  for (const k of ["cycle", "daily", "random", "share"])
    assert.equal(b.prefs[k], false);
  assert.equal(tick(b, c, 0, time(20), true), undefined);
  assert.throws(() => cmd("random"));
  assert.throws(() => cmd("export", { id: 1 }));
  cmd("prefs", { cycle: true, daily: true, random: true, mode: "direct" });
  assert.equal(tick(b, c, 0, time(20), true), undefined);
  assert.throws(() => cmd("random"));
  cmd("prefs", { favorites: false });
  assert.throws(() => cmd("wear", { id: 1 }));
  assert.equal(b.items.length, 1);
});
test("first launch once only, including restart", () => {
  let { b, c } = setup({ daily: true });
  assert.equal(tick(b, c, 0, time(8)), undefined);
  assert.equal(tick(b, c, 0, time(9), true).dress.outfit, "rider");
  b = restoreBook(JSON.stringify(b));
  assert.equal(tick(b, c, 0, time(10), true), undefined);
  assert.equal(tick(b, c, 0, time(9, 9), true).dress.topColor, "iris");
});
test("day/night wins collisions, remains night after midnight", () => {
  const { b, c, cmd } = setup({ cycle: true, daily: true, mode: "direct" }, [
    "day",
  ]);
  manage(b, { ...defaults, ...suit("city") }, 0, "save", "出门");
  for (const use of ["night", "daily", "auto"])
    cmd("allow", { id: 2, use, on: true });
  assert.equal(phase(b, time(0)).key, phase(b, time(22, 7)).key);
  assert.equal(tick(b, c, 0, time(16), true).dress.outfit, "rider");
  assert.equal(tick(b, c, 0, time(17), true), undefined);
  assert.equal(tick(b, c, 0, time(21)).dress.outfit, "city");
  assert.equal(tick(b, c, 0, time(2, 9)), undefined);
  assert.throws(() => cmd("prefs", { night: "08:00" }));
  assert.throws(() => cmd("prefs", { at: "25:30" }));
});
test("manual hold, schedule changes, sticky lock, no catch up on unlock", () => {
  const { b, c, cmd } = setup({ daily: true, mode: "direct" });
  manual(b, time(7));
  assert.equal(b.hold, +time(0, 9));
  cmd("prefs", { cycle: true });
  assert.equal(b.hold, +time(8));
  assert.equal(tick(b, c, 0, time(7), true), undefined);
  assert.equal(tick(b, c, 0, time(8)).dress.outfit, "rider");
  cmd("prefs", { locked: true, random: true }, time(9));
  assert.throws(() => cmd("random"));
  assert.ok(cmd("wear", { id: 1 }));
  assert.equal(
    tick(restoreBook(JSON.stringify(b)), c, 0, time(18, 9), true),
    undefined,
  );
  cmd("prefs", { locked: false }, time(18, 9));
  assert.equal(tick(b, c, 0, time(18, 9)), undefined);
});
test("partial locks protect decor, colors and linked original outfit", () => {
  const { b, c, cmd } = setup({ random: true });
  for (const k of ["top", "socks", "color"]) cmd("lock", k);
  const d = cmd("random").dress;
  assert.equal(d.outfit, "lounge");
  assert.equal(d.topColor, c.topColor);
  assert.equal(d.sockTone, c.sockTone);
  assert.equal(d.bottom, "academy");
  Object.assign(c, { outfit: "tea", bottom: "" });
  assert.equal(cmd("random").dress.bottom, "");
  for (const k of Object.keys(locks)) if (!b.locks.includes(k)) cmd("lock", k);
  assert.throws(() => cmd("random"));
});
test("ask mode requires fresh consent, decline prevents repeat, suggest cannot dress", () => {
  for (const mode of ["ask", "suggest"]) {
    const { b, c, cmd } = setup({ mode });
    assert.equal(tick(b, c, 0, time(14)), undefined);
    assert.equal(tick(b, c, 0, time(16)).dress, undefined);
    const q = b.proposal;
    assert.ok(q);
    assert.throws(() => cmd("accept", q.token + 1, time(17)));
    if (mode === "ask")
      assert.equal(
        manage(
          restoreBook(JSON.stringify(b)),
          c,
          0,
          "accept",
          q.token,
          time(17),
        ).dress.outfit,
        "rider",
      );
    else assert.throws(() => cmd("accept", q.token, time(17)));
    cmd("decline", q.token, time(17));
    cmd("prefs", { at: "18:00" }, time(17));
    assert.equal(tick(b, c, 0, time(20)), undefined);
    assert.ok(tick(b, c, 0, time(20, 9)));
    cmd("allow", { id: 1, use: "auto", on: false }, time(20, 9));
    assert.equal(b.proposal, null);
  }
});
test("autonomy direct requires explicit permission, follows local time", () => {
  const { b, c } = setup({ mode: "direct" });
  assert.equal(tick(b, c, 0, time(15)).dress.outfit, "rider");
  assert.equal(tick(b, c, 0, time(16)), undefined);
});
test("share excludes private data, stale costumes, invalid fields and permissions", () => {
  const { b, c, cmd } = setup({ share: true });
  const { text } = cmd("export", { id: 1 });
  const v = JSON.parse(text);
  assert.deepEqual(Object.keys(v), ["format", "name", "dress"]);
  assert.deepEqual(v.dress, snapshot(b.items[0].dress));
  assert.equal(cmd("import", text).dress, undefined);
  assert.deepEqual(b.items[1].uses, []);
  for (const patch of [
    { outfit: "custom" },
    { shoeColor: "invalid" },
    { apiKey: "test" },
    { hairCharm: "path" },
  ])
    assert.throws(() =>
      cmd("import", JSON.stringify({ ...v, dress: { ...v.dress, ...patch } })),
    );
  manage(b, { ...c, outfit: "custom" }, 3, "save", "local");
  assert.throws(() => manage(b, c, 3, "export", { id: 3 }));
  assert.throws(() => manage(b, c, 4, "wear", { id: 3 }));
  cmd("prefs", { share: false });
  assert.throws(() => cmd("import", text));
});
test("tint changes render key, preserves alpha and contour", () => {
  const { c } = setup();
  assert.notEqual(collectionKey(c), collectionKey({ ...c, topColor: "iris" }));
  const data = new Uint8ClampedArray([1, 2, 3, 255, 145, 132, 110, 100]);
  tone(data, "iris", "lounge", "top", 2);
  assert.deepEqual([...data.slice(0, 4)], [1, 2, 3, 255]);
  assert.equal(data[7], 100);
  assert.notEqual(data[6], 110);
});

test("rescheduling cannot trigger a second autonomous change or suggestion on the same date", () => {
  const { b, c, cmd } = setup({ mode: "ask" });
  assert.ok(tick(b, c, 0, time(15)));
  cmd("prefs", { at: "18:00" }, time(16));
  assert.equal(b.proposal, null);
  assert.equal(tick(restoreBook(JSON.stringify(b)), c, 0, time(19)), undefined);
  assert.ok(tick(b, c, 0, time(19, 9)));
});
test("scheduled first start during manual hold skips daily even after a restart", () => {
  const { b, c } = setup({ daily: true, cycle: true }, ["daily"]);
  manual(b, time(7));
  assert.equal(tick(b, c, 0, time(7), true), undefined);
  assert.equal(tick(b, c, 0, time(8)), undefined);
  assert.equal(tick(b, c, 0, time(10), true), undefined);
});

import { pajamaPiece, fabrics } from "../src/fabric.ts";
import { describeLook } from "../src/mirror.ts";
import { garmentFiles } from "../src/closet.ts";
test("Six wardrobe cards reset only the garment and dye slots", () => {
  assert.equal(wardrobeSets.length, 6);
  const cfg = { ...defaults, sockTone: "black", hairCharm: "moon" };
  for (const card of wardrobeSets) {
    const next = {
      ...cfg,
      topColor: "iris",
      bottomColor: "sky",
      shoeColor: "ember",
      ...suit(card.id),
    };
    assert.deepEqual(
      [next.topColor, next.bottomColor, next.shoeColor],
      ["base", "base", "base"],
    );
    assert.equal(next.sockTone, "black");
    assert.equal(next.hairCharm, "moon");
    assert.equal(next.shoes, card.id === "original" ? "" : card.id);
    assert.equal(next.bottom, card.id === "original" ? "" : card.id);
  }
});
test("Pajamas keep separate top, shorts and shoe colors through favorites, share and restore", () => {
  const c = {
    ...defaults,
    ...suit("original"),
    topColor: "rose",
    bottomColor: "iris",
    shoes: "lounge",
    shoeColor: "jade",
  };
  const b = fresh();
  manage(b, c, 0, "save", "午睡");
  manage(b, c, 0, "prefs", { share: true });
  const { text } = manage(b, c, 0, "export", { id: 1 });
  manage(b, c, 0, "import", text);
  const { dress } = manage(
    restoreBook(JSON.stringify(b)),
    defaults,
    0,
    "wear",
    { id: 2 },
  );
  assert.deepEqual(dress, snapshot(c));
  assert.match(describeLook(dress), /绯樱.*藤紫.*青瓷/);
  assert.doesNotMatch(describeLook(dress), /晨雾蓝/);
  assert.notEqual(
    collectionKey(c),
    collectionKey({ ...c, bottomColor: "base" }),
  );
});
test("Pajama colors exclude moon, hands and stockings and leave original unmodified", async () => {
  const files = Object.keys(garmentFiles);
  assert.equal(files.filter((f) => pajamaPiece(f) === "top").length, 19);
  assert.deepEqual(
    files.filter((f) => pajamaPiece(f) === "bottom"),
    ["115.png", "116.png", "117.png"],
  );
  for (const f of ["096.png", "111.png", "119.png", "125.png"])
    assert.equal(pajamaPiece(f), undefined);
  assert.deepEqual(await fabrics({}, defaults), {});
  for (const part of ["top", "bottom"]) {
    const pixels = new Uint8ClampedArray([
      177, 206, 221, 200, 250, 226, 202, 215,
    ]);
    tone(pixels, "iris", "original", part, 2);
    assert.notEqual(pixels[1], 206);
    assert.deepEqual([...pixels.slice(3)], [200, 250, 226, 202, 215]);
  }
});
