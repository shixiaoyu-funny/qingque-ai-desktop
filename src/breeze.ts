// Model coordinates. Use the same field across overlapping cloth layers.
const ease = (x: number) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
export function breeze(renderer: any) {
  const draw = renderer.drawPartMesh;
  if (typeof draw !== "function") return () => {};
  const copies = new WeakMap<object, Float32Array>();
  let time = 0,
    strength = 0,
    stance = 0;
  // Same bind-space field on both sides of each seam, including the sock cuff.
  let shift = 0,
    bounce = 0;
  const heels = [0, 0];
  renderer.drawPartMesh = function (part: any, ...args: any[]) {
    const id = part.meta.id;
    const sleeve = /^arm_[LR](?:_(?:100|103|105|108))?$/.test(id);
    const fashion = id === "fashion_top";
    const lower =
      /^fashion_(left|right|bottom)$/.test(id) ||
      /^lower_(11[5-9]|12[0-5])$/.test(id);
    if (
      !fashion &&
      !lower &&
      !sleeve &&
      id !== "jacket_torso" &&
      !id.startsWith("pajama_")
    )
      return draw.call(this, part, ...args);
    const rest = part.basePositions,
      src = part.deformedPositions;
    let dst = copies.get(part);
    if (!(lower ? stance : strength)) {
      if (dst) {
        part.bufferDirty = true;
        copies.delete(part);
      }
      return draw.call(this, part, ...args);
    }
    if (!dst || dst.length !== src.length) {
      dst = new Float32Array(src.length);
      copies.set(part, dst);
    }
    const gust =
      strength *
      (0.72 +
        0.19 * Math.sin(time * 1.21) +
        0.09 * Math.sin(time * 2.42 + 0.75));
    for (let i = 0; i < src.length; i += 2) {
      const x = rest[i],
        y = rest[i + 1];
      if (lower) {
        const side = x < 1080 ? -1 : 1;
        const pelvis = ease((y - 1680) / 320) * (1 - ease((y - 2000) / 1280));
        const knee = ease((y - 1990) / 510) * (1 - ease((y - 2500) / 840));
        const heel = heels[side > 0 ? 1 : 0];
        // Shift the free knee inward and roll its heel up around the planted toe.
        const ankle = ease((y - 2500) / 850) * (1 - ease((y - 3410) / 332));
        const free = Math.max(0, -side * shift);
        dst[i] =
          src[i] +
          pelvis * shift * 29 -
          knee * side * (free * 21 + heel * 16) +
          ankle * heel * side * 9;
        dst[i + 1] =
          src[i + 1] +
          pelvis * bounce +
          knee * (free * 7 - heel * 8) -
          ankle * heel * 29;
        continue;
      }
      // A shared field for the continuous coat. Pin cuffs, collar and tucked hems.
      const weight = fashion
        ? ease((y - 850) / 540) * ease((1650 - y) / 300) * 0.48
        : sleeve
          ? ease((y - 840) / 510) * ease((1660 - y) / 200) * 0.49
          : ease((y - 820) / 940);
      const wave = time * 3.1 - (x - 680) * 0.005 - (y - 900) * 0.0028;
      const ripple = Math.sin(wave * 1.76 + 0.53);
      dst[i] = src[i] + weight * gust * (16 + 11 * Math.sin(wave) + 4 * ripple);
      dst[i + 1] =
        src[i + 1] + weight * gust * (-5 + 7 * Math.cos(wave) + 3 * ripple);
    }
    // Swap only during GPU upload. Leave physics and the next frame's mesh intact.
    part.deformedPositions = dst;
    part.bufferDirty = true;
    try {
      return draw.call(this, part, ...args);
    } finally {
      part.deformedPositions = src;
    }
  };
  return (now: number, wind: number, amount = 0) => {
    stance = Math.max(0, Math.min(1.5, amount / 100));
    const phase = now * 0.62 + 0.32 * Math.sin(now * 0.21);
    shift = stance * Math.sin(phase);
    bounce = stance * (4 + 4 * Math.cos(phase * 2));
    // Alternate the free foot. Only lift on selected weight transfers.
    for (let i = 0; i < 2; i++) {
      const load = (i === 0 ? 1 : -1) * Math.sin(phase);
      heels[i] =
        stance *
        ease((load - 0.78) / 0.22) *
        ease((0.25 + Math.cos(0.37 * now + i)) / 1.1);
    }
    time = now;
    strength = Math.min(1.5, Math.max(0, wind / 100));
  };
}
