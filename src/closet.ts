import { cleanColors } from "./palette.ts";
import { cleanPieces, look, applyCollection } from "./collection.ts";
import { legStyle, legDefaults, legSvg } from "./legwear.ts";
import clothes from "./clothes.json" with { type: "json" };
import { slots, charmParts } from "./ornaments.ts";
export const looks = [
  { id: "original", label: "晨雾蓝", color: "#bcd6e1" },
  { id: "tea", label: "浅竹青", color: "#99cebc" },
  { id: "rose", label: "晚樱粉", color: "#e6b9c6" },
  { id: "midnight", label: "午夜星蓝", color: "#303951", trim: "#e6ca93" },
  { id: "wine", label: "暮色酒红", color: "#703b50", trim: "#fff1dc" },
  { id: "bamboo", label: "墨竹青", color: "#234b46", trim: "#ead6a1" },
] as const;
export const emptySlots = Object.fromEntries(slots.map((s) => [s.key, ""]));
export function cleanCloset(c: any, custom: boolean) {
  Object.assign(c, legStyle(c));
  for (const slot of slots)
    if (!slot.items.some(([id]) => id === c[slot.key])) c[slot.key] = "";
  if (
    !(custom && c.outfit === "custom") &&
    !look(c.outfit) &&
    !looks.some((o) => o.id === c.outfit)
  )
    c.outfit = "original";
  cleanPieces(c);
  cleanColors(c);
}
export function charmStates(c: any) {
  return slots.flatMap((slot) =>
    slot.items.map(([id]) => ({
      id: "wear_" + id,
      visible: c[slot.key] === id,
    })),
  );
}
export const isStockLeg = (cfg: any) =>
  JSON.stringify(legStyle(cfg)) === JSON.stringify(legDefaults);
export function dressManifest(
  source: any,
  textures: Record<string, string>,
  cfg: any = {},
  images: Record<string, Record<string, string>> = {},
) {
  const style = legStyle(cfg);
  const stock = isStockLeg(style);
  return {
    ...source,
    parts: applyCollection(
      [
        ...source.parts
          .filter(
            (p: any) =>
              stock || !/^lower_(118|119|121|122|123|125)$/.test(p.id),
          )
          .map((p: any) => {
            if (!stock && (p.id === "lower_120" || p.id === "lower_124")) {
              const right = p.id === "lower_120";
              return {
                ...p,
                meshCols: 10,
                meshRows: 46,
                bounds: { x: right ? 1088 : 700, y: 1860, w: 416, h: 1930 },
                src:
                  "data:image/svg+xml;charset=utf-8," +
                  encodeURIComponent(
                    legSvg(style, right, look(cfg.shoes)?.cut),
                  ),
              };
            }
            return textures[p.id] ? { ...p, src: textures[p.id] } : p;
          }),
        ...charmParts(),
      ],
      cfg,
      images,
    ),
  };
}
export const garmentFiles = clothes;
