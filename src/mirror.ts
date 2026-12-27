import { palettes } from "./palette.ts";
import { collectionKey, selections } from "./collection.ts";
import { legDescription } from "./legwear.ts";
import { looks } from "./closet.ts";
import { slots } from "./ornaments.ts";

const clothes =
  /衣服|服装|换装|睡衣|穿搭|打扮|装扮|造型|穿着|着装|上衣|裙子?|裤子?|鞋子?|靴子?|卫衣|外套|夹克|腿环|光脚|袜口|发饰|头饰|发夹|发卡|配饰|饰品|蝴蝶结|领口|袖口|口袋|手链|帽子|这身|这一身|这套|新衣|新造型/;
export function asksAboutSelf(question: string, previous = "") {
  const q = question.replace(/\s/g, "");
  if (/怎么实现|代码|教程|开发|功能|怎么制作|怎么导入/.test(q)) return false;
  if (
    /我(?:现在|今天)?(?:穿|戴)|我的(?:衣服|穿搭|造型)|给我(?:选|挑|推荐)|你觉得我|你看我这/.test(
      q,
    )
  )
    return false;
  if (
    /(?:给你|帮你|给青雀|为你|替你).{0,7}(?:穿|戴|打扮|搭配)|(?:你|自己|青雀).{0,10}(?:穿|戴|换了什么衣服|长什么样|长啥样)|(?:看看|看下|瞧瞧)(?:屏幕上|桌面上)?的?(?:你自己|自己|青雀)/.test(
      q,
    )
  )
    return true;

  if (
    /(?:给你|帮你|给青雀|替你|为你).{0,4}换.{0,5}(?:身|套|衣|裙|裤|袜|装|发饰|饰品|发夹)/.test(
      q,
    )
  )
    return true;
  if (
    clothes.test(q) &&
    /你|青雀|自己|换|这身|这套|好看|喜欢|什么颜色|啥颜色|怎么样|打分|评价/.test(
      q,
    )
  )
    return true;
  return (
    !!previous &&
    /^(那|再看|现在|这次|这回|刚才|什么颜色|啥颜色|喜欢吗|好看吗|看清|再瞅|真的吗|确定|不对|还有呢)/.test(
      q,
    ) &&
    asksAboutSelf(previous)
  );
}
export function mirrorKey(cfg: any, revision: number) {
  return JSON.stringify([
    cfg.outfit,
    collectionKey(cfg),
    legDescription(cfg),
    cfg.outfit === "custom" ? revision : 0,
    ...slots.map((s) => cfg[s.key]),
  ]);
}
export function describeLook(cfg: any) {
  const { top, bottom, shoes } = selections(cfg);
  const label = looks.find((o) => o.id === cfg.outfit)?.label;
  const tint = (v: string) =>
    palettes.find((p) => p[0] === v && v !== "base")?.[1] || "";
  const extras = slots.flatMap((s) => {
    const item = s.items.find(([id]) => id === cfg[s.key]);
    return item ? [s.name + "：" + item[1]] : [];
  });
  return (
    (top && bottom
      ? (top === bottom && top === shoes
          ? "套装「" + top.label + "」，"
          : "混搭，") +
        tint(cfg.topColor) +
        top.top +
        "和" +
        tint(cfg.bottomColor) +
        bottom.bottom
      : label
        ? (tint(cfg.topColor) || label) +
          "长袖睡衣上衣和" +
          (tint(cfg.bottomColor) || label) +
          "短裤"
        : "自定义贴图，颜色图案未知") +
    "。鞋履：" +
    (shoes ? tint(cfg.shoeColor) + shoes.shoes : "未穿鞋") +
    "。腿部：" +
    legDescription(cfg).replace("光脚", "未穿袜") +
    "。额外佩戴：" +
    (extras.join("、") || "无") +
    "。"
  );
}
export function attachLook(input: any[], cfg: any, url?: string) {
  const last = input.at(-1);
  const content =
    typeof last.content === "string"
      ? [{ type: "input_text", text: last.content }]
      : [...last.content];
  if (url)
    content.push(
      {
        type: "input_text",
        text: "紧接着这张图是刚刚渲染的青雀本人，仅用于核对当前装扮。",
      },
      { type: "input_image", image_url: url },
    );
  last.content = content;
  return (
    "你就是桌宠青雀，用户给你换了衣服时，请用第一人称自然回应。当前衣橱选择：" +
    describeLook(cfg) +
    (url
      ? "以本轮末尾青雀本人画面为准，结合一个能确认的细节回应。不要用旧截图、头像或先前的猜测推断穿着。"
      : "本轮未取得角色画面，仅能说衣橱选择。不能声称已看过自己，无法确认的部分直说不确定。") +
    "不要虚构颜色、款式或饰品。"
  );
}
