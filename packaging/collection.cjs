// Re-bake the offline bundles after updating the registered art. No runtime dependency on qa/.
const fs = require("node:fs"),
  path = require("node:path"),
  sharp = require("sharp");
const root = process.argv[2] || "qa/collection26/Qingque",
  target = "public/collection";
const manifest = {};
async function bake(id) {
  const { layers } = JSON.parse(
    fs.readFileSync(path.join(root, id, "layers.json"), "utf8"),
  );
  const files = {},
    bounds = (manifest[id] = {});
  async function pack(key, ids) {
    const group = layers.filter((p) => ids.includes(p.id));
    if (!group.length && key === "back") return;
    if (group.length !== ids.length) throw Error(id + " " + key);
    const x = Math.min(...group.map((p) => p.left)),
      y = Math.min(...group.map((p) => p.top));
    const w = Math.max(...group.map((p) => p.left + p.width)) - x,
      h = Math.max(...group.map((p) => p.top + p.height)) - y;
    if (x < 0 || y < 0 || w + x > 2160 || h + y > 3840) throw Error("bounds");
    bounds[key] = { x, y, w, h };
    const inputs = group.map((p) => ({
      input: path.join(root, id, p.id + ".png"),
      left: p.left - x,
      top: p.top - y,
    }));
    // Keep contiguous sleeves and cuffs on one lattice to avoid independent seam drift.
    const png = await sharp({
      create: { width: w, height: h, channels: 4, background: "#00000000" },
    })
      .composite(inputs)
      .png()
      .toBuffer();
    files[key] = "data:image/png;base64," + png.toString("base64");
  }
  await pack("top", ["LS", "RS", "LC", "RC", "body"]);
  await pack("back", ["back"]);
  await pack("bottom", ["bottom"]);
  await pack("left", ["LF"]);
  await pack("right", ["RF"]);
  await sharp(path.join(root, "looks", id + ".png"))
    .extract({ left: 400, top: 482, width: 1380, height: 1390 })
    .resize(256)
    .png()
    .toFile(target + "/" + id + ".png");
  fs.writeFileSync(
    target + "/" + id + ".js",
    "(window.qqClothes??={})." + id + "=" + JSON.stringify(files) + ";",
  );
}
(async () => {
  fs.mkdirSync(target, { recursive: true });
  for (const id of ["lounge", "academy", "city", "winter", "rider"])
    await bake(id);
  fs.writeFileSync(
    "src/collection.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
})();
