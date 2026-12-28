import { BookPanel, Dye } from "./BookPanel";
import { colorDefaults } from "./palette.ts";
import {
  collection,
  selections,
  suit,
  pajamas,
  wardrobeSets,
} from "./collection.ts";
import { legChoices, legDefaults, activeOption } from "./legwear.ts";
import { useState } from "react";
import {
  Check,
  RotateCcw,
  Shirt,
  FolderOpen,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { Actor } from "./Actor";
import { slots, icon } from "./ornaments.ts";
import { looks, emptySlots, garmentFiles } from "./closet.ts";
import "./wardrobe.css";

export function Wardrobe({ s, set: commit, call, notify }: any) {
  function set(p: any) {
    show(0);
    commit(p);
  }
  const [view, zoom] = useState("full");
  const [busy, loading] = useState(false);
  const [tab, switchTab] = useState(0),
    [previewId, show] = useState(0);
  const q = s.wardrobe?.proposal;
  const item =
    previewId < 0 && q?.token === -previewId
      ? q
      : tab === 1 && s.wardrobe?.prefs.favorites
        ? s.wardrobe.items.find((x: any) => x.id === previewId)
        : null;
  function go(i: number) {
    switchTab(i);
    show(0);
    zoom("full");
    document.querySelector(".wardrobe-panel")?.scrollTo(0, 0);
  }
  const c = s.cfg;
  const count = slots.filter((slot) => c[slot.key]).length;
  const saved = s.costume?.count || 0;
  const sleep = looks.find((o) => o.id === c.outfit);
  const { top, bottom, shoes } = selections(c);
  const current = top
    ? top === bottom && top === shoes
      ? top.label
      : "自由搭配"
    : sleep
      ? sleep.id === "original"
        ? pajamas.label
        : pajamas.label + " · " + sleep.label
      : "自定义套装";
  async function importPng() {
    if (
      saved &&
      !window.confirm(
        "导入会替换衣橱中现有的自定义套装。原始图片不会被修改。继续吗？",
      )
    )
      return;
    loading(true);
    try {
      const result = await call("importClothes");
      if (result?.count)
        notify("已换上自定义套装 · " + result.count + " 个图层");
    } finally {
      loading(false);
    }
  }
  return (
    <div className="wardrobe">
      <div className="mirror">
        <div className="loom-cloud"></div>
        <div className="loom-top">
          <b>{item ? "试穿 · " + item.name : current}</b>
          {item ? (
            <button onClick={() => show(0)}>结束试穿</button>
          ) : (
            <span>
              {s.wardrobe?.prefs.locked ? "已锁定" : count + " 件配饰"}
            </span>
          )}
        </div>
        <div className="loom-actor">
          <Actor
            state={item ? { ...s, cfg: { ...s.cfg, ...item.dress } } : s}
            full
            detail={view}
          />
        </div>
        <div className="loom-views">
          {[
            ["full", "全身"],
            ["upper", "半身"],
            ["head", "特写"],
            ["lower", "腿部"],
          ].map(([key, name]) => (
            <button
              key={key}
              aria-pressed={view === key}
              onClick={() => zoom(key)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="wardrobe-panel">
        <BookPanel
          {...{ s, call, notify, tab, go, previewId }}
          preview={(id: number) => {
            show(id === previewId ? 0 : id);
            zoom("full");
          }}
        />
        {tab === 0 && (
          <>
            <section className="season">
              <h3>
                <Shirt />
                衣橱
              </h3>
              <div className="set-cards">
                {wardrobeSets.map((item) => (
                  <button
                    key={item.id}
                    data-suit={item.id}
                    aria-pressed={
                      item.id === pajamas.id
                        ? !!sleep
                        : top === item && bottom === item && shoes === item
                    }
                    onClick={() => {
                      set(suit(item.id));
                      zoom("full");
                    }}
                  >
                    <img
                      src={"./collection/" + item.id + ".png"}
                      alt=""
                      draggable={false}
                    />
                    {item.label}
                  </button>
                ))}
              </div>
              {(["top", "bottom", "shoes"] as const).map(
                (part, i) =>
                  (part === "shoes" || top) && (
                    <div
                      key={part}
                      className="leg-row"
                      role="group"
                      aria-label={["上衣", "下装", "鞋履"][i]}
                    >
                      <span>{["上衣", "下装", "鞋履"][i]}</span>
                      <div>
                        {collection.map((o) => (
                          <button
                            key={o.id}
                            aria-pressed={[top, bottom, shoes][i] === o}
                            onClick={() => {
                              set(
                                part === "shoes"
                                  ? { shoes: o.id }
                                  : part === "top"
                                    ? {
                                        outfit: o.id,
                                        bottom: bottom?.id || o.id,
                                      }
                                    : { bottom: o.id, outfit: top?.id || o.id },
                              );
                              zoom(part === "shoes" ? "lower" : "full");
                            }}
                          >
                            {o[part]}
                          </button>
                        ))}
                        {part === "shoes" && (
                          <button
                            aria-pressed={!shoes}
                            onClick={() => {
                              set({ shoes: "" });
                              zoom("lower");
                            }}
                          >
                            脱鞋
                          </button>
                        )}
                      </div>
                    </div>
                  ),
              )}
              <Dye c={c} set={set} />
              <small>
                {sleep
                  ? "睡衣上衣和短裤可分别换色，点击「再眯一刻」恢复晨雾蓝并脱鞋。"
                  : top
                    ? "选择套装会重置配色，保留袜装和配饰。"
                    : "自定义套装使用导入的原图，可单独搭配鞋履。"}
              </small>
              <details className="sewing">
                <summary>
                  <FolderOpen />
                  {saved
                    ? "自定义套装 · " + saved + " 个图层"
                    : "导入自定义套装"}
                  <ChevronDown />
                </summary>
                <p>
                  选择按原编号切好的透明
                  PNG。一次可多选，未提供的部件沿用原装。只在本机保存一套。
                </p>
                {saved > 0 && c.outfit !== "custom" && (
                  <button
                    onClick={() => {
                      set({
                        outfit: "custom",
                        bottom: "",
                        shoes: "",
                        ...colorDefaults,
                      });
                      zoom("full");
                    }}
                  >
                    穿上自定义套装
                  </button>
                )}
                <button className="primary" disabled={busy} onClick={importPng}>
                  {saved ? "替换自定义套装" : "选择服装图层"}
                </button>
                <details>
                  <summary>查看 29 个图层的文件名和尺寸</summary>
                  {Object.entries(garmentFiles).map(
                    ([name, [, w, h, title]]) => (
                      <div className="pattern-row" key={name}>
                        <span>
                          {name}　{title}
                        </span>
                        <span>
                          {w} × {h}
                        </span>
                      </div>
                    ),
                  )}
                </details>
              </details>
            </section>
            <section className="legwear">
              <h3>
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                >
                  <path d="M10 3h9v11c0 3-2 4-5 5l-6 2a3.7 3.7 0 0 1-3-7l5-3Z M10 7h9 M15 17q0-4 4-4" />
                </svg>
                袜装与腿饰
                <button
                  className="clear-charms"
                  onClick={() => set(legDefaults)}
                >
                  恢复原款
                </button>
              </h3>
              {legChoices.map(
                ({ key, label, items }) =>
                  activeOption(key, c.sockCut) && (
                    <div
                      className="leg-row"
                      key={key}
                      role="group"
                      aria-label={label}
                    >
                      <span>{label}</span>
                      <div>
                        {Object.entries(items).map(([id, title]) => (
                          <button
                            key={id}
                            aria-pressed={c[key] === id}
                            onClick={() => {
                              set({ [key]: id });
                              zoom("lower");
                            }}
                          >
                            {key === "sockTone" && (
                              <i
                                style={{
                                  background:
                                    id === "black" ? "#32313c" : "#faf8f4",
                                }}
                              />
                            )}
                            {id === "bare" && shoes ? "不穿袜" : title}
                          </button>
                        ))}
                      </div>
                    </div>
                  ),
              )}
              {c.outfit === "custom" && (
                <small>恢复原款可显示导入的袜子贴图。</small>
              )}
            </section>
            <section>
              <h3>
                <Sparkles />
                随身配饰
                <button
                  className="clear-charms"
                  disabled={!count}
                  onClick={() => set(emptySlots)}
                >
                  <RotateCcw />
                  全部摘下
                </button>
              </h3>
              <div className="charms">
                {slots.map((slot) => (
                  <div key={slot.key} className="charm-row">
                    <b>{slot.name}</b>
                    {slot.items.map(([id, name]) => {
                      const selected = c[slot.key] === id;
                      return (
                        <button
                          key={id}
                          title={selected ? "摘下" + name : "佩戴" + name}
                          aria-pressed={selected}
                          onClick={() => {
                            set({ [slot.key]: selected ? "" : id });
                            if (!selected)
                              zoom(slot.key === "hairCharm" ? "head" : "upper");
                          }}
                        >
                          <img draggable="false" src={icon(id)} alt="" />
                          <span>{name}</span>
                          {selected && (
                            <i>
                              <Check />
                            </i>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <small>每处可选一件，再点一次摘下。搭配会自动保存。</small>
            </section>
            <button
              className="restore-look"
              onClick={() => {
                set({
                  ...suit(pajamas.id),
                  ...emptySlots,
                  ...legDefaults,
                });
                zoom("full");
              }}
            >
              <RotateCcw />
              恢复原始装扮
            </button>
          </>
        )}
      </div>
    </div>
  );
}
