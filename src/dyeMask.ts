// Each rule is calibrated against a single original texture, never the tinted result.
// x/y are local coordinates in the half-size atlas preview, before mesh deformation.
type Rule = (r: number, g: number, b: number, x: number, y: number) => number;
const ramp = (v: number, lo: number, hi: number) =>
  Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
const blue: Rule = (r, g, b) => ramp(g - r, 6, 13) * ramp(b - r, 10, 19);
const camel: Rule = (r, g, b) => ramp(r - g, 26, 40) * ramp(g - b, 15, 26);

// Cool blue fabric on the original pajama layers. Leave warm piping and buttons intact.
const pajamaFabric: Rule = (r, g, b) => ramp(b - r, 0, 13);
const tops: Record<string, Rule> = {
  original: pajamaFabric,
  // Protect the white tee (including cool grey shadows and print), the diagonal
  // teal strap, the orange satchel, white windbreaker panels and hood lining.
  city(r, g, b, x, y) {
    if (x > 254 && x < 366 && y < 397) return 0;
    if (y < 156 && x > 250 && x < 372) return 0;
    if (y > 106 && y < 354 && x > 205 && x < 391 && (g - r > 31 || g < 108))
      return 0;
    if (x > 394 && x < 504 && y > 342 && g - r > 31) return 0;
    return blue(r, g, b, x, y) * ramp(40 - (g - r), 0, 10);
  },
  // Only the oatmeal knit. The oxford shirt has neutral highlights, blue-violet
  // shadows. Its cuffs, the navy V stripes, tie and badge keep their original inks.
  academy(r, g, b, x, y) {
    if (x < 122 || x > 463 || y > 523) return 0;
    if (y < 161 && x > 230 && x < 353 && g - b < 10) return 0;
    if (x >= 365 && x < 403 && y >= 165 && y < 206) {
      const dx = Math.abs(x - 383);
      if (
        (dx < 16 && y >= 165 + dx * 0.37 && y <= 206 - dx * 0.45) ||
        (y >= 192 + dx * 0.22 && y < 198 + dx * 0.29)
      )
        return 0;
    }
    return ramp(r - b, 10, 23) * ramp(g - b, 4, 10) * ramp(47 - (r - g), 0, 15);
  },
  // Ivory hoodie, preserving the drawstrings, embroidery, gold stars and cuff bands.
  lounge(r, g, b, x, y) {
    if (x > 345 && x < 423 && y > 399 && y < 488) {
      if ((x - 390) ** 2 + (y - 417) ** 2 < 17 ** 2) return 0;
      if (
        y > 435 &&
        y < 485 &&
        x > 348 &&
        x < 421 &&
        ((x - 373) ** 2 + (y - 459) ** 2 < 23 ** 2 ||
          (x > 377 && y > 449 + (x - 377) * 0.52 && y < 483 - (x - 377) * 0.16))
      )
        return 0;
    }
    if (y < 244 && x > 248 && x < 375 && (r - g > 28 || g - b > 28)) return 0;
    return ramp(r - g, 1, 8) * ramp(g - b, 1, 7);
  },
  // Camel wool only. The ivory fleece, patterned scarf and leather toggles
  // have different undertones, even under the same shadow.
  winter(r, g, b, x, y) {
    if (
      y < 87 ||
      (x > 185 && x < 411 && y < Math.min(130, 90 + (x - 185) * 0.72))
    )
      return 0;
    // Scarf's woven snowflakes and the fleece pocket faces also contain warm shadows.
    if (x > 337 && x < 400 + (y - 92) * 0.17 && y < 252) return 0;
    if (x > 336 && x < 437 && y < 319 && r - g > g - b + 38) return 0;
    if (y > 428 && y < 537 && ((x > 137 && x < 201) || (x > 404 && x < 464)))
      return 0;
    if (x > 283 && x < 320 && y > 137 && y < 571) return 0;
    return camel(r, g, b, x, y) * ramp(r, 91, 139) * ramp(86 - (r - g), 0, 21);
  },
  // Blue-black shell. Keep the black undershirt, cream insert, reflective teal
  // piping, gold badge and zip teeth.
  rider(r, g, b, x, y) {
    if (y < 40 && x > 211 && x < 382) return 0;
    if (y > 387 && x > 187 && x < 407) return 0;
    if (x > 288 && x < 301 && y > 148 && y < 194) return 0;
    return ramp(b - r, 5, 13) * ramp(g - r, 2, 8) * ramp(35 - (g - r), 0, 12);
  },
};
const bottoms: Record<string, Rule> = {
  original: pajamaFabric,
  lounge: (r, g, b) => ramp(g - b, 4, 13) * ramp(g - r, -3, 4),
  city: (r, g, b) => ramp(b - r, 6, 14) * ramp(g - r, 2, 9),
  academy: (r, g, b) => ramp(b - r, 6, 18) * ramp(g - r, 0, 6),
  winter: (r, g, b) => ramp(r - b, 7, 19),
  rider(r, g, b, x, y) {
    // Black webbing, zipper hardware, buckles and pendant.
    if (y < 77 || g > r + 4) return 0;
    if (
      y > 206 &&
      y < 284 &&
      x > 200 &&
      x < 332 &&
      y > 259 - (x - 200) * 0.32 &&
      y < 285 - (x - 200) * 0.32
    )
      return 0;
    if (x > 268 && x < 304 && y > 111 && y < 155) return 0;
    return ramp(g, 26, 45) * ramp(150 - g, 0, 36);
  },
};
const shoes: Record<string, Rule> = {
  lounge: (r, g, b) => ramp(g - r, -3, 3) * ramp(g - b, 6, 15),
  city: blue,
  academy: (r, g) => ramp(r - g, 15, 29),
  winter: (r, g, b, x, y) =>
    y > 68 && y < 259 ? camel(r, g, b, x, y) * ramp(r, 116, 158) : 0,
  rider: (r, g, b, x, y) =>
    y < 256 ? ramp(11 - (g - r), 0, 6) * ramp(g, 18, 38) : 0,
};
export function materialRule(id: string, piece: string): Rule | undefined {
  const rules =
    piece === "top"
      ? tops
      : piece === "bottom"
        ? bottoms
        : piece === "left" || piece === "right"
          ? shoes
          : null;
  return rules && Object.hasOwn(rules, id) ? rules[id] : undefined;
}
