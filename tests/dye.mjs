import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { palettes, tone } from "../src/palette.ts";

// Check the shipped textures directly, using half-scale local coordinates.
// Each fixture has a patch of fabric and protected patches of other materials.
const fixtures = {
  city: {
    cloth: [185, 138],
    protect: [
      [257, 78, 364, 385],
      [417, 364, 485, 448],
      [123, 220, 143, 263],
      [224, 137, 232, 148],
    ],
  },
  academy: {
    cloth: [288, 280],
    protect: [
      [75, 320, 134, 380],
      [248, 67, 333, 113],
      [374, 174, 393, 198],
      [273, 108, 301, 118],
    ],
  },
  lounge: {
    cloth: [310, 270],
    protect: [
      [268, 88, 273, 114],
      [360, 447, 386, 475],
      [382, 406, 398, 427],
      [261, 225, 270, 232],
    ],
  },
  winter: {
    cloth: [185, 230],
    protect: [
      [219, 54, 358, 113],
      [348, 158, 393, 236],
      [155, 447, 194, 515],
      [285, 316, 315, 356],
    ],
  },
  rider: {
    cloth: [230, 210],
    protect: [
      [354, 106, 410, 156],
      [275, 39, 312, 88],
      [214, 165, 222, 170],
      [251, 395, 335, 405],
    ],
  },
};
for (const [id, { cloth, protect }] of Object.entries(fixtures)) {
  test("fabric regions and preserved details · " + id, async () => {
    const src = readFileSync(
      new URL("../public/collection/" + id + ".js", import.meta.url),
      "utf8",
    );
    const pieces = JSON.parse(
      src
        .slice(src.indexOf("={", src.indexOf("." + id + "=")) + 1)
        .trim()
        .replace(/;$/, ""),
    );
    for (const [key, uri] of Object.entries(pieces)) {
      const { data, info } = await sharp(
        Buffer.from(uri.split(",")[1], "base64"),
      )
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const index = (x, y) => (y * info.width + x) * 4;
      for (const [color] of palettes) {
        const clamped = new Uint8ClampedArray(data);
        const result = Buffer.from(clamped.buffer);
        tone(clamped, color, id, key, info.width);
        if (key === "back" || color === "base") {
          assert.ok(data.equals(result));
          continue;
        }
        let changed = 0,
          opaque = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] !== result[i + 3]) assert.fail("alpha changed");
          if (!data[i + 3]) continue;
          opaque++;
          if (
            data[i] !== result[i] ||
            data[i + 1] !== result[i + 1] ||
            data[i + 2] !== result[i + 2]
          )
            changed++;
        }
        assert.ok(
          changed > opaque * 0.04,
          id + " " + key + " " + color + " must tint visible fabric",
        );
        if (key !== "top") continue;
        const k = index(cloth[0] * 2, cloth[1] * 2);
        assert.ok(
          !data.subarray(k, k + 3).equals(result.subarray(k, k + 3)),
          id + " fabric not tinted",
        );
        for (const [x, y, r, b] of protect) {
          for (let row = y * 2; row < b * 2; row++) {
            const from = index(x * 2, row),
              to = index(r * 2, row);
            if (!data.subarray(from, to).equals(result.subarray(from, to)))
              assert.fail(
                id +
                  " " +
                  color +
                  " leaked at patch " +
                  x +
                  "," +
                  y +
                  " row " +
                  row / 2,
              );
          }
        }
      }
    }
  });
}
