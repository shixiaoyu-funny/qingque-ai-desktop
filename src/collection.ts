import { tintPieces, colorDefaults } from "./palette.ts";
import atlas from "./collection.json" with { type: "json" };
export const collection = [
  {
    id: "lounge",
    label: "月雀暖绒",
    top: "星月卫衣",
    bottom: "竹青短裤",
    shoes: "小雀拖鞋",
    cut: 3590,
  },
  {
    id: "academy",
    label: "课间摸鱼",
    top: "针织背心",
    bottom: "格纹百褶裙",
    shoes: "乐福鞋",
    cut: 3575,
  },
  {
    id: "city",
    label: "午后漫游",
    top: "撞色风衣",
    bottom: "牛仔短裤",
    shoes: "运动鞋",
    cut: 3488,
  },
  {
    id: "winter",
    label: "冬日赖床",
    top: "羊羔绒外套",
    bottom: "毛呢短裤",
    shoes: "雪地靴",
    cut: 3336,
  },
  {
    id: "rider",
    label: "夜行青雀",
    top: "机车夹克",
    bottom: "工装短裤",
    shoes: "马丁靴",
    cut: 3316,
  },
] as const;
// The original pajamas use the rig's own layers, with no external atlas or shoes.
export const pajamas = { id: "original", label: "再眯一刻" } as const;
export const wardrobeSets = [pajamas, ...collection] as const;
type Look = (typeof collection)[number];
export const look = (id: unknown) => collection.find((item) => item.id === id);
export function suit(id: string) {
  return {
    ...colorDefaults,
    outfit: id,
    bottom: id === pajamas.id ? "" : id,
    shoes: id === pajamas.id ? "" : id,
  };
}
export function selections(c: any) {
  const top = look(c.outfit),
    bottom = top && (look(c.bottom) || top),
    shoes = look(c.shoes);
  return { top, bottom, shoes };
}
export function collectionKey(c: any) {
  const { bottom, shoes } = selections(c);
  return [bottom?.id, shoes?.id, c.topColor, c.bottomColor, c.shoeColor].join(
    "/",
  );
}
export function cleanPieces(c: any) {
  const { bottom, shoes } = selections(c);
  c.bottom = bottom?.id || "";
  c.shoes = shoes?.id || "";
}
const pending = new Map<string, Promise<void>>();
function fetchSet(item: Look) {
  const id = item.id;
  let req = pending.get(id);
  if (!req) {
    req = new Promise<void>((ok, no) => {
      const script = document.createElement("script");
      script.src = "./collection/" + id + ".js";
      script.onload = () => {
        script.remove();
        if ((window as any).qqClothes?.[id]?.top) ok();
        else no(Error(id));
      };
      script.onerror = () => {
        script.remove();
        no(Error(id));
      };
      document.head.append(script);
    }).catch((err) => {
      pending.delete(id);
      throw err;
    });
    pending.set(id, req);
  }
  return req;
}
export async function loadPieces(c: any) {
  const items = Object.values(selections(c)).filter((v): v is Look => !!v);
  await Promise.all(items.map(fetchSet));
  return tintPieces((window as any).qqClothes || {}, selections(c), c);
}
type Piece = "top" | "bottom" | "left" | "right" | "back";
export function applyCollection(
  parts: any[],
  c: any,
  images: Record<string, Record<string, string>>,
) {
  const { top, bottom, shoes } = selections(c);
  if (!top && !shoes) return parts;
  const result = parts
    .filter(
      (p) =>
        !top ||
        !(
          (p.zIndex >= 22 && p.zIndex <= 25) ||
          p.zIndex === 30 ||
          p.zIndex === 31 ||
          (p.zIndex >= 38 && p.zIndex <= 54)
        ),
    )
    .map((p) => {
      if (!top) return p;
      if (p.role === "arm_limb") return { ...p, followBody: 1 };
      if (p.grip && p.grip.part !== "hair_crown")
        return { ...p, grip: { ...p.grip, part: "fashion_top" } };
      return p;
    });
  function add(item: Look, key: Piece, zIndex: number, side = "C") {
    const bounds = (atlas[item.id] as any)[key];
    if (!bounds && key === "back") return;
    const src = images[item.id]?.[key];
    if (!src || !bounds) throw Error("缺少服装素材 " + item.id + "/" + key);
    const upper = key === "top" || key === "back";
    result.push({
      id: "fashion_" + key,
      name: item.id + " " + key,
      nameZh: item.label,
      role: upper ? "arm_limb" : "lower_body",
      group: "body",
      side,
      zIndex,
      pivot: upper ? [1083, 744] : [1080, 1795],
      ...(upper ? { followBody: 1 } : {}),
      meshCols: Math.max(5, Math.ceil(bounds.w / 36)),
      meshRows: Math.max(6, Math.ceil(bounds.h / 36)),
      bounds: { ...bounds },
      visible: true,
      opacity: 1,
      src,
    });
  }
  if (top && bottom) {
    add(top, "back", 14);
    add(top, "top", 48);
    add(bottom, "bottom", 22);
  }
  if (shoes) {
    add(shoes, "left", 23, "R");
    add(shoes, "right", 24, "L");
  }
  return result;
}
