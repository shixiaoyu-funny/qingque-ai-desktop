import { useState } from "react";
import { fresh, uses, validItem, type Book } from "./wardrobeBook.ts";
import { describeLook } from "./mirror.ts";
import { palettes } from "./palette.ts";
import { look } from "./collection.ts";
export function Dye({ c, set }: any) {
  return (
    <>
      {[
        ["topColor", "上衣"],
        ["bottomColor", "下装"],
        ["shoeColor", "鞋履"],
      ].map(
        ([key, label], i) =>
          (i === 2 ? look(c.shoes) : c.outfit !== "custom") && (
            <div className="leg-row dye" key={key}>
              <span>{label}色</span>
              <div>
                {palettes.map(([id, name, color]) => (
                  <button
                    key={id}
                    title={label + " · " + name}
                    aria-label={label + " · " + name}
                    aria-pressed={c[key] === id}
                    onClick={() => set({ [key]: id })}
                  >
                    <i style={{ background: color }} />
                    {name}
                  </button>
                ))}
              </div>
            </div>
          ),
      )}
    </>
  );
}
const groups = {
  top: "上衣",
  bottom: "下装",
  shoes: "鞋履",
  socks: "袜装",
  leg: "腿饰",
  hair: "发饰",
  neck: "领口",
  pocket: "口袋",
  cuff: "袖口",
  color: "配色",
};
const ranges = ["今日", "白天", "夜间", "自主", "随机"];
function Toggle({ label, detail, value, on }: any) {
  return (
    <button
      className="book-toggle"
      role="switch"
      aria-label={label}
      aria-checked={value}
      onClick={() => on(!value)}
    >
      <span>
        <b>{label}</b>
        {detail && <small>{detail}</small>}
      </span>
      <i />
    </button>
  );
}
export function BookPanel({
  s,
  call,
  notify,
  tab,
  go,
  preview,
  previewId,
}: any) {
  const b: Book = s.wardrobe || fresh(),
    p = b.prefs,
    q = b.proposal;
  const [name, rename] = useState(""),
    [renaming, select] = useState(0),
    [text, fill] = useState(""),
    [title, setTitle] = useState("");
  const action = async (op: string, a?: any) => call("wardrobe", op, a);
  const pref = (k: string, v: any) => action("prefs", { [k]: v });
  function toggle(k: keyof typeof p, label: string, detail: string) {
    return (
      <Toggle
        label={label}
        detail={detail}
        value={p[k]}
        on={(v: boolean) => pref(k, v)}
      />
    );
  }
  const time = (k: "day" | "night" | "at", label: string) => (
    <label>
      {label}
      <input
        type="time"
        value={p[k]}
        onChange={(e) => e.target.value && pref(k, e.target.value)}
      />
    </label>
  );
  const active = b.items.filter((i) => validItem(i, s.costume?.revision || 0));
  const count = (u: string) =>
    active.filter((i) => i.uses.includes(u)).length + " 套";
  const clocks = p.cycle || p.daily || p.mode !== "off";
  return (
    <>
      <div className="book-tabs">
        {["衣橱", "我的收藏", "穿搭偏好"].map((v, i) => (
          <button key={v} aria-pressed={tab === i} onClick={() => go(i)}>
            {v}
            {i === 1 && p.favorites ? " · " + b.items.length : ""}
          </button>
        ))}
        <button
          className="pin"
          aria-pressed={p.locked}
          onClick={() => pref("locked", !p.locked)}
        >
          {p.locked ? "已锁定" : "锁定穿搭"}
        </button>
      </div>
      {q && (
        <section className="book proposal">
          <h3>
            {q.mode === "ask"
              ? "换上「" + q.name + "」可以吗？"
              : "青雀推荐「" + q.name + "」"}
          </h3>
          <p>{describeLook(q.dress)}</p>
          <div className="book-line">
            <button onClick={() => preview(-q.token)}>
              {previewId === -q.token ? "返回当前" : "让我看看"}
            </button>
            {q.mode === "ask" && (
              <button
                className="primary"
                onClick={() => action("accept", q.token)}
              >
                换吧
              </button>
            )}
            <button onClick={() => action("decline", q.token)}>今天不换</button>
          </div>
        </section>
      )}
      {tab === 2 && (
        <>
          <section className="book">
            <h3>穿搭控制</h3>
            {toggle(
              "locked",
              "锁定当前穿搭",
              "阻止自动换装、建议和随机穿搭，仍可手动选衣服。",
            )}
            {toggle(
              "favorites",
              "我的收藏",
              "关闭后保留记录，暂停所有依赖收藏的功能。",
            )}
            {toggle(
              "random",
              "随机穿搭",
              "手动抽取允许随机的收藏 · " + count("random"),
            )}
            {toggle(
              "share",
              "穿搭分享",
              "仅手动导入、导出方案，不包含本地贴图或权限。",
            )}
          </section>
          <section className="book">
            <h3>自动换装</h3>
            <p>
              {!p.favorites
                ? "收藏已关闭，自动操作暂停。"
                : p.locked
                  ? "已整体锁定，自动操作暂停。"
                  : !clocks
                    ? "自动功能均已关闭。"
                    : b.hold > Date.now()
                      ? "手动穿搭优先，暂停至 " +
                        new Date(b.hold).toLocaleString()
                      : "仅使用已授权的收藏。"}{" "}
              {b.last && "最近记录 · " + b.last}
            </p>
            {toggle(
              "daily",
              "今日穿搭",
              "每天首次启动时，从今日收藏中选择 · " + count("daily"),
            )}
            {toggle(
              "cycle",
              "昼夜换装",
              "从下一次切换开始，白天 " +
                count("day") +
                "，夜间 " +
                count("night"),
            )}
            {p.cycle && (
              <div className="book-line">
                {time("day", "白天")}
                {time("night", "夜间")}
              </div>
            )}
            <Toggle
              label="青雀自主换装"
              detail={"默认只建议，每天最多一次 · " + count("auto")}
              value={p.mode !== "off"}
              on={(v: boolean) => pref("mode", v ? "suggest" : "off")}
            />
            {p.mode !== "off" && (
              <div className="book-line">
                <select
                  aria-label="自主换装模式"
                  value={p.mode}
                  onChange={(e) => pref("mode", e.target.value)}
                >
                  <option value="suggest">仅提出建议</option>
                  <option value="ask">询问后换装</option>
                  <option value="direct">自主换装</option>
                </select>
                {time("at", "自主时间")}
                <small>本地按昼夜偏好挑选，不调用模型。</small>
              </div>
            )}
            <p>
              时间按本机计算。若同时触发，优先昼夜计划，其次今日穿搭，最后青雀自选。手动穿戴后暂停至下次昼夜切换，未启用昼夜时暂停至次日。当天拒绝后不再提议。
            </p>
          </section>
          <section className="book">
            <h3>锁定部位</h3>
            <div className="book-line">
              {Object.entries(groups).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={b.locks.includes(id)}
                  onClick={() => action("lock", id)}
                >
                  {b.locks.includes(id) ? "✓ " : ""}
                  {label}
                </button>
              ))}
            </div>
            <p>
              选中部位保持当前选择，仅限制自动和随机穿搭。睡衣与自定义套装的上、下装联动。配色锁保留色调，不限制衣物本身的原画颜色。
            </p>
          </section>
        </>
      )}
      {tab === 1 &&
        (!p.favorites ? (
          <section className="book">
            <p>我的收藏已关闭。已保存的穿搭会留在本机。</p>
            <button onClick={() => go(2)}>前往穿搭偏好</button>
          </section>
        ) : (
          <>
            <section className="book">
              <h3>收藏当前穿搭</h3>
              <p>{describeLook(s.cfg)}</p>
              <form
                className="book-line"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await action("save", name);
                  if (r) {
                    rename("");
                    notify("已收藏 · " + r.saved);
                  }
                }}
              >
                <input
                  type="text"
                  maxLength={24}
                  placeholder="取个名字，例如 雨天散步"
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
                <button className="primary" disabled={!name.trim()}>
                  保存
                </button>
              </form>
              <p>新收藏默认仅手动。点亮下方标签，分别允许它参与对应场景。</p>
              <div className="book-line">
                {p.random && (
                  <button
                    disabled={p.locked}
                    onClick={async () => {
                      if (await action("random")) go(1);
                    }}
                  >
                    随机穿搭
                  </button>
                )}
                <button onClick={() => go(2)}>管理开关与锁定</button>
              </div>
            </section>
            {p.share && (
              <section className="book">
                <h3>穿搭分享</h3>
                <p>从收藏导出 JSON，或粘贴分享内容后导入。导入只新增收藏。</p>
                <textarea
                  placeholder="在这里粘贴穿搭 JSON"
                  value={text}
                  maxLength={8192}
                  onChange={(e) => fill(e.target.value)}
                />
                <div className="book-line">
                  <input
                    type="file"
                    aria-label="选择 JSON 文件"
                    accept=".json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      if (f.size > 8192) return notify("分享文件过大");
                      try {
                        fill(await f.text());
                      } catch {
                        notify("读取失败");
                      }
                    }}
                  />
                  <button
                    disabled={!text.trim()}
                    onClick={async () => {
                      let r = await action("import", text);
                      if (r) {
                        fill("");
                        notify("已导入 · " + r.saved);
                      }
                    }}
                  >
                    导入收藏
                  </button>
                </div>
              </section>
            )}
            {[...b.items].reverse().map((x) => {
              const ok = validItem(x, s.costume?.revision || 0);
              return (
                <section key={x.id} className="book">
                  {renaming === x.id ? (
                    <form
                      className="book-line"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await action("rename", { id: x.id, name: title }))
                          select(0);
                      }}
                    >
                      <input
                        type="text"
                        value={title}
                        maxLength={24}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                      <button>确定</button>
                      <button type="button" onClick={() => select(0)}>
                        取消
                      </button>
                    </form>
                  ) : (
                    <h3>{x.name}</h3>
                  )}
                  <p>
                    {ok
                      ? describeLook(x.dress)
                      : "原自定义贴图已被替换，需重新收藏。"}
                  </p>
                  <div className="book-line">
                    {uses.map((u, i) => (
                      <button
                        key={u}
                        disabled={!ok}
                        aria-pressed={x.uses.includes(u)}
                        onClick={() =>
                          action("allow", {
                            id: x.id,
                            use: u,
                            on: !x.uses.includes(u),
                          })
                        }
                      >
                        {ranges[i]}
                      </button>
                    ))}
                  </div>
                  <div className="book-line ops">
                    <button
                      disabled={!ok}
                      className="primary"
                      onClick={async () => {
                        if (await action("wear", { id: x.id })) go(1);
                      }}
                    >
                      穿戴
                    </button>
                    <button disabled={!ok} onClick={() => preview(x.id)}>
                      {previewId === x.id ? "返回当前" : "试穿"}
                    </button>
                    <button
                      onClick={() => {
                        select(x.id);
                        setTitle(x.name);
                      }}
                    >
                      改名
                    </button>
                    {p.share && x.dress.outfit !== "custom" && (
                      <button
                        onClick={async () => {
                          const r = await action("export", { id: x.id });
                          if (!r) return;
                          fill(r.text);
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(
                            new Blob([r.text], { type: "application/json" }),
                          );
                          a.download = "Qingque-look-" + x.id + ".json";
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                          notify("分享内容已填入上方文本框");
                        }}
                      >
                        导出
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm("删除收藏「" + x.name + "」？"))
                          action("delete", { id: x.id });
                      }}
                    >
                      删除
                    </button>
                  </div>
                </section>
              );
            })}
          </>
        ))}
    </>
  );
}
