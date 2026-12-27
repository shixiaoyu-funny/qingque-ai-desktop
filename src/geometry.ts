import { clamp, defaults, letters } from "./common.ts";

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

// The visible figure occupies ~97.5% of the 2160 x 3840 portrait canvas.
// Leave headroom for breathing, turning and rounding on scaled displays.
export const petView = { zoom: 0.965, panX: 0, panY: -0.01 };
const coverage = 0.975 * petView.zoom;
export const minSize = 18,
  maxSize = 85;
export function sizePercent(value: number) {
  return Number.isFinite(value)
    ? clamp(Math.round(value), minSize, maxSize)
    : defaults.heightPercent;
}
export function petSize(a: Rect, percent: number) {
  const height = Math.round(
    Math.min(
      (a.height * sizePercent(percent)) / (100 * coverage),
      (a.width * 16) / 9,
    ),
  );
  return { width: Math.round((height * 9) / 16), height };
}
export function homeBounds(a: Rect, percent: number) {
  const { width, height } = petSize(a, percent);
  return {
    x: a.x + a.width - width,
    y: a.y + a.height - height,
    width,
    height,
  };
}
export function anchorResize(
  b: Rect,
  next: ReturnType<typeof petSize>,
  cursor?: Point,
) {
  const fx = cursor ? clamp((cursor.x - b.x) / b.width, 0, 1) : 0.5;
  const fy = cursor ? clamp((cursor.y - b.y) / b.height, 0, 1) : 0.5;
  return {
    x: Math.round(b.x + fx * (b.width - next.width)),
    y: Math.round(b.y + fy * (b.height - next.height)),
    ...next,
  };
}
export function fitBounds(b: Rect, a: Rect, snap: boolean, partial: boolean) {
  function axis(
    value: number,
    start: number,
    span: number,
    length: number,
    overflow: number,
  ) {
    const end = start + span - length;
    if (snap && Math.abs(value - start) < 10) return start;
    if (snap && Math.abs(value - end) < 10) return end;
    // Leave a substantial part of the character reachable even after a large drag.
    const extra = partial ? Math.floor(length * overflow) : 0;
    return Math.round(clamp(value, start - extra, end + extra));
  }
  return {
    ...b,
    x: axis(b.x, a.x, a.width, b.width, 0.35),
    y: axis(b.y, a.y, a.height, b.height, 0.6),
  };
}

// Positions are screen DIPs. The caption window ends at the tip of its tail.
export function captionLayout(
  b: Rect,
  area: Rect,
  percent: number,
  baseFont: number,
  text = "",
) {
  const scale = sizePercent(percent) / maxSize;
  const chars = letters(text);
  const limit = Math.min(area.width, Math.round(142 + 168 * scale));
  let font = Math.max(
    11,
    Math.round(
      clamp(baseFont, 12, 22) *
        (0.6 + 0.4 * scale) *
        (1.2 - (0.34 * chars.length) / 25),
    ),
  );
  const centerY =
    b.y +
    b.height *
      ((1 - petView.zoom - petView.panY) / 2 + (petView.zoom * 39) / 3840);
  const bottom = Math.round(centerY - 20 * scale);
  const room = Math.max(62, bottom - area.y);
  // Reserve space for the inset border, leaf and tail before choosing line breaks.
  function wrap(size: number) {
    const capacity = Math.max(1, Math.floor((limit - 56) / (size * 1.1)));
    const count = Math.max(1, Math.ceil(chars.length / capacity));
    const lines: string[] = [];
    let start = 0;
    for (let i = 0; i < count; i++) {
      let end = start + Math.ceil((chars.length - start) / (count - i));
      if (
        end - start < capacity &&
        /^[，。！、？…；：”）]/.test(chars[end] || "")
      )
        end++;
      lines.push(chars.slice(start, end).join(""));
      start = end;
    }
    return lines;
  }
  let lines = wrap(font);
  while (font > 10 && lines.length * Math.ceil(font * 1.42) + 35 > room)
    lines = wrap(--font);
  const height = lines.length * Math.ceil(font * 1.42) + 35;
  const width = !chars.length
    ? limit
    : Math.min(
        limit,
        Math.max(
          100,
          Math.ceil(
            Math.max(...lines.map((s) => letters(s).length)) * font * 1.1,
          ) + 56,
        ),
      );
  const center = b.x + b.width / 2;
  const x = Math.round(
    clamp(center - width / 2, area.x, area.x + area.width - width),
  );
  const y = clamp(bottom - height, area.y, area.y + area.height - height);
  return {
    bounds: { x, y, width, height },
    lines,
    font,
    tip: Math.round(clamp(center - x, 36, width - 36)),
  };
}
