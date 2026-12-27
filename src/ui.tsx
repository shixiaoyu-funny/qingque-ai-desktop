import { fileToolLabels } from "./common.ts";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

import {
  LayoutGrid,
  MessageCircle,
  UserRound,
  Shirt,
  Brain,
  ShieldCheck,
  BookOpen,
  ChartNoAxesColumn,
  Settings,
  ChevronRight,
  ArrowUpRight,
  Plus,
  Send,
  Square,
  X,
  Search,
  RefreshCw,
  ImagePlus,
  Trash2,
  PenLine,
  Pin,
  Download,
  History,
  ArrowRight,
  Leaf,
  Sparkles,
  Star,
  MoreHorizontal,
  Coins,
  MessagesSquare,
  Activity,
  Eye,
  Sun,
  Check,
  RotateCcw,
  Expand,
  Feather,
  CloudMoon,
  Smile,
  FolderOpen,
} from "lucide-react";
import { ModelSettings } from "./ModelSettings";
import { Wardrobe } from "./Wardrobe";
import { Actor } from "./Actor";
import { defaults, faces, isNight } from "./common.ts";
import { minSize, maxSize } from "./geometry.ts";
import "./style.css";
declare global {
  interface Window {
    qq: any;
  }
}
const role = new URLSearchParams(location.search).get("role") || "studio";
const nav = {
  首页: LayoutGrid,
  对话: MessageCircle,
  角色: UserRound,
  装扮: Shirt,
  智能体: Brain,
  工具与权限: ShieldCheck,
  记忆: BookOpen,
  用量: ChartNoAxesColumn,
  设置: Settings,
};
const names = {
  query: "系统查询",
  find_app: "查找本机应用",
  open_app: "启动应用",
  balance: "查看余额",
  usage: "用量统计",
  ...fileToolLabels,
  time: "获取时间",
  observe: "观察窗口",
  desktop: "观察主屏",
  mirror: "查看当前装扮",
  mouse: "鼠标操作",
};
const avatar = "./qingque/avatar.png";
let notify = (s: string) => {},
  go = (s: string) => {};
async function call(k: string, ...args: any[]) {
  if (!window.qq?.call) {
    notify("桌面连接不可用");
    return null;
  }
  const r = await window.qq.call(k, ...args);
  if (r?.fail) {
    notify(r.fail);
    return null;
  }
  return r;
}
const set = (p: any) => call("settings", p);
const fmt = (x: any) => Number(x || 0).toLocaleString("zh-CN");
function Amount({ s }: any) {
  if (!s.deepseek) return <>不支持查询</>;
  const f = s.funds?.[0];
  return (
    <>
      {f
        ? (f.currency === "CNY" ? "¥ " : f.currency + " ") + f.total_balance
        : "未查询"}
    </>
  );
}
function Home({ s }: any) {
  const t = new Date().getHours(),
    day =
      t < 6
        ? "夜深了"
        : t < 11
          ? "早上好"
          : t < 14
            ? "中午好"
            : t < 18
              ? "下午好"
              : "晚上好";

  return (
    <div className="home">
      <div className="landscape">
        <svg
          viewBox="0 0 920 320"
          preserveAspectRatio="none"
          className="scenery"
          aria-hidden
        >
          <circle cx="676" cy="168" r="151" fill="#fffbed" opacity=".68" />
          <circle
            cx="676"
            cy="168"
            r="163"
            fill="none"
            stroke="#fff"
            strokeWidth=".9"
          />
          <path
            fill="#b0d6c5"
            d="M0 311Q170 246 240 273T485 218L544 201 623 225 713 189 795 201 872 141 920 151V320H0"
          />
          <path
            fill="#82b6a6"
            d="M0 320Q100 290 208 300T465 263L535 244 611 252 739 243 843 218 920 171V320Z"
          />
          <path
            fill="#509989"
            d="M0 320L332 320 455 291 579 276 720 288 834 253 920 203V320Z"
          />
          <g
            stroke="#4c8476"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            {[
              [456, 85],
              [485, 66],
              [424, 107],
            ].map(([x, y]) => (
              <path key={x} d={"M" + x + " " + y + "q9 -2 13 5 q3 -7 13 -8"} />
            ))}
          </g>
          <g
            fill="#276c59"
            opacity=".8"
            transform="translate(926,0) rotate(23)"
          >
            {[0, 35, 72, 112, 149].map((y) => (
              <g key={y} transform={"translate(0," + y + ")"}>
                <path d="M0 0Q-62 14 -81 61Q-48 22 0 0 M0 0Q-38 41 -21 96Q-24 43 0 0 M0 0Q18 53 49 67Q16 26 0 0" />
              </g>
            ))}
          </g>
        </svg>
        <div className="heroActor">
          <Actor state={s} />
        </div>
        <div className="relative z-10">
          <div className="eyebrow">
            <i /> {s.busy ? "正在忙碌" : "青雀在这里"}
          </div>
          <h1>
            {day}，{s.cfg.name || "开拓者"}
            <span>。</span>
          </h1>
          <p>
            {t >= 22 || t < 6
              ? "忙了一天，来陪我歇一会儿吧。"
              : "牌局可以等一等，先陪你聊会儿。"}
          </p>
          <div className="flex gap-3 mt-7">
            <button className="primary" onClick={() => go("对话")}>
              <MessageCircle />
              开始对话
            </button>
            <button className="glass" onClick={() => go("角色")}>
              <UserRound />
              角色设置
            </button>
          </div>
        </div>
      </div>
      <div className="metrics">
        {[
          [MessagesSquare, "当前对话", s.rows.length, "轮", "对话"],
          [
            Activity,
            "今日用量",
            fmt((s.usage.today.i || 0) + (s.usage.today.o || 0)),
            "Tokens",
            "用量",
          ],
          [Coins, "账户余额", <Amount s={s} />, "", "用量"],
        ].map(([I, title, v, unit, page]: any) => (
          <button className="metric" key={title} onClick={() => go(page)}>
            <b className="tile">
              <I />
            </b>
            <div>
              {title}
              <strong>
                {v} <small>{unit}</small>
              </strong>
            </div>
            <ArrowUpRight className="ml-auto" />
          </button>
        ))}
      </div>
      <div className="lower">
        <section>
          <h3>
            最近对话
            <button className="text" onClick={() => go("对话")}>
              全部 <ChevronRight />
            </button>
          </h3>
          {s.chats
            .filter((c) => c.title !== "新的对话")
            .slice(0, 3)
            .map((c) => (
              <button
                className="line"
                key={c.id}
                onClick={() => {
                  call("chat", c.id);
                  go("对话");
                }}
              >
                <MessageCircle />
                <span className="truncate">{c.title}</span>
                <ChevronRight className="ml-auto" />
              </button>
            ))}
          {!s.chats.some((c) => c.title !== "新的对话") && (
            <button className="starter" onClick={() => go("对话")}>
              <img src={avatar} />
              <div>
                <b>想从什么聊起？</b>
                <p>发出第一条消息，开启新的牌局。</p>
              </div>
              <ArrowRight className="ml-auto" />
            </button>
          )}
        </section>
        <section>
          <h3>
            换个表情
            <button className="text" onClick={() => go("角色")}>
              全部 <ChevronRight />
            </button>
          </h3>
          <div className="quick">
            {["happy", "wink", "smug", "lazy"].map((f, i) => {
              const I = [Sun, Sparkles, Smile, CloudMoon][i];
              return (
                <button key={f} onClick={() => call("face", f)}>
                  <I />
                  {faces[f]}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
const imageAccept = "image/png,image/jpeg,image/webp";
async function readPic(file: File) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw Error("请选择 PNG、JPEG 或 WebP 图片");
  if (!file.size || file.size > 6000000)
    throw Error("请选择 6 MB 以内的非空图片");
  const src = await new Promise<string>((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = reader.onabort = () =>
      no(Error("读取图片失败，请重新选择"));
    reader.readAsDataURL(file);
  });
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
  } catch {
    throw Error("图片无法打开，请换一张图片");
  }
  return src;
}
import { MAX_IMAGES } from "./common";
function MessagePhoto(props: any) {
  const n = props.t.imageCount || 1;
  return (
    <div className={n > 1 ? "photo-grid" : ""}>
      {Array.from({ length: n }, (_, index) => (
        <Photo
          key={props.t.id + ":" + n + ":" + index}
          {...props}
          index={index}
        />
      ))}
    </div>
  );
}
function Photo({ s, t, mini = false, reuse, index }: any) {
  const [src, load] = useState(""),
    [broken, failed] = useState(false);
  const target = useRef<HTMLButtonElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const address = { index, chat: s.id, temp: !!s.temp, turn: t.id };
  useEffect(() => {
    let active = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && !modal.current?.open) {
          active = false;
          load("");
          return;
        }
        if (!entry.isIntersecting) return;
        active = true;
        window.qq
          ?.call("messageImage", address)
          .then((r: any) => {
            if (!active) return;
            if (
              typeof r === "string" &&
              /^data:image\/(png|jpeg|webp);base64,/.test(r)
            )
              load(r);
            else failed(true);
          })
          .catch(() => {
            if (active) failed(true);
          });
      },
      { rootMargin: "350px" },
    );
    observer.observe(target.current!);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [s.id, s.temp, t.id, t.imageSource]);
  const local = t.imageSource === "local";
  return (
    <>
      <button
        className={"msg-photo" + (mini ? " compact-photo" : "")}
        ref={target}
        disabled={!src || broken}
        onClick={() => modal.current?.showModal()}
        title="查看大图"
      >
        {broken ? (
          "图片无法显示"
        ) : src ? (
          <img
            src={src}
            alt={local ? "本地补图" : "消息图片"}
            onError={() => failed(true)}
          />
        ) : (
          "读取中…"
        )}
      </button>
      {local && !mini && (
        <small className="local-photo-note">本地补图 · 未发送</small>
      )}
      <dialog
        className="picture-dialog"
        ref={modal}
        aria-label="图片预览"
        onClick={(e) => {
          if (e.target === modal.current) modal.current?.close();
        }}
      >
        {src && <img src={src} alt="图片原图" />}
        <div>
          {!mini && !s.temp && t.id !== 0 && (
            <button
              disabled={!!s.busy}
              onClick={async () => {
                if (
                  confirm(
                    "从本机这条消息中移除图片？原始文件和已有备份不受影响。",
                  )
                ) {
                  modal.current?.close();
                  await call("removePicture", address);
                }
              }}
            >
              移除图片
            </button>
          )}
          {reuse && (
            <button
              className="primary"
              disabled={!!s.busy}
              onClick={() => {
                modal.current?.close();
                reuse.current?.(src);
              }}
            >
              再次附上
            </button>
          )}
          <button aria-label="关闭预览" onClick={() => modal.current?.close()}>
            <X />
            关闭
          </button>
        </div>
      </dialog>
    </>
  );
}
function UserMessage({ s, t, reuse }: any) {
  return (
    <div className="user-turn">
      <div className="mine">
        {t.imageSource && <MessagePhoto s={s} t={t} reuse={reuse} />}
        <div>{t.q}</div>
      </div>
    </div>
  );
}
function Composer({ s, mini = false, reuse }: any) {
  const covered = s.temp
    ? 0
    : s.chats.find((c: any) => c.id === s.id)?.covered || 0;
  const imageCount = s.rows
    .slice(covered)
    .reduce(
      (n: number, row: any) =>
        n + (row.imageSource === "sent" ? row.imageCount || 1 : 0),
      0,
    );
  const [q, setQ] = useState(""),
    [pics, setPics] = useState<string[]>([]),
    draft = useRef<string[]>([]),
    [reading, wait] = useState(false),
    [sending, lock] = useState(false),
    [invalid, setInvalid] = useState(""),
    revision = useRef(0),
    inFlight = useRef(false),
    readingNow = useRef(false),
    file = useRef<HTMLInputElement>(null),
    area = useRef<HTMLTextAreaElement>(null);
  useEffect(
    () =>
      window.qq?.on((k) => {
        if (k === "focus") area.current?.focus();
      }),
    [],
  );
  function update(next: string[]) {
    draft.current = next;
    setPics(next);
    setInvalid("");
    area.current?.focus();
  }
  const attach = async (files: (File | string)[]) => {
    if (!files.length || inFlight.current) return;
    if (readingNow.current) return notify("请等上一批图片读取完成");
    if (files.length + draft.current.length > MAX_IMAGES) {
      setInvalid("每条最多 15 张，本批未添加");
      return;
    }
    const rev = ++revision.current;
    readingNow.current = true;
    wait(true);
    setInvalid("");
    try {
      const next = [...draft.current];
      for (const f of files) {
        next.push(typeof f === "string" ? f : await readPic(f));
        if (rev !== revision.current) return;
      }
      update(next);
    } catch (err: any) {
      if (rev === revision.current) setInvalid(err.message + "，本批未添加");
    } finally {
      if (rev === revision.current) {
        readingNow.current = false;
        wait(false);
      }
    }
  };
  useEffect(() => {
    if (reuse) reuse.current = (value: string) => void attach([value]);
    return () => {
      revision.current++;
      if (reuse) reuse.current = null;
    };
  }, [reuse]);
  const send = async () => {
    if (s.busy) {
      await call("cancel");
      return;
    }
    if (readingNow.current || inFlight.current || invalid) return;
    if (!q.trim() && !pics.length) return;
    // The main process also handles local app commands without a model key.
    if (q.length > 24000) return notify("文字超过 24000 字，请拆分消息");
    lock(true);
    inFlight.current = true;
    try {
      const result = await call(
        "send",
        q.trim() || (pics.length > 1 ? "看看这些图片" : "看看这张图片"),
        pics,
      );
      if (result?.sent) {
        setQ("");
        update([]);
      }
    } catch {
      notify("发送失败，已保留草稿");
    } finally {
      lock(false);
      inFlight.current = false;
      area.current?.focus();
    }
  };
  return (
    <div
      className="composer"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void attach(Array.from(e.dataTransfer.files));
      }}
    >
      {!sending && (reading || pics.length > 0 || invalid) && (
        <div className="draft-pic" role="status">
          <span>
            {pics.length}/{MAX_IMAGES}
          </span>
          {pics.length > 0 && (
            <div className="draft-strip">
              {pics.map((url, i) => (
                <button
                  key={i}
                  disabled={reading}
                  title={"移除第 " + (i + 1) + " 张图片"}
                  onClick={() => update(pics.filter((_, j) => i !== j))}
                >
                  <img src={url} alt={"待发送图片 " + (i + 1)} />
                  <X />
                </button>
              ))}
            </div>
          )}
          {reading && "读取中…"}
          {invalid && (
            <button onClick={() => setInvalid("")} title="关闭提示">
              {invalid}
              <X />
            </button>
          )}
        </div>
      )}
      <textarea
        ref={area}
        autoFocus={mini}
        placeholder="和青雀说点什么…"
        value={sending ? "" : q}
        readOnly={sending}
        rows={mini ? 1 : 2}
        onChange={(e) => setQ(e.target.value)}
        onPaste={(e) => {
          const f = Array.from(e.clipboardData.files).filter((f) =>
            f.type.startsWith("image/"),
          );
          if (f.length) {
            e.preventDefault();
            void attach(f);
          }
        }}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing &&
            !s.busy
          ) {
            e.preventDefault();
            void send();
          }
        }}
      />
      <div className="flex items-center gap-2">
        <input
          type="file"
          hidden
          ref={file}
          multiple
          accept={imageAccept}
          onChange={(e) => {
            void attach(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <button
          title={"每条最多 15 张，单张不超过 6 MB，随消息发送至 " + s.host}
          disabled={sending}
          onClick={() => file.current?.click()}
        >
          <ImagePlus />
        </button>
        <small
          className="model-name"
          title={
            "已发送且未压缩的图片会随下一条消息发送至 " +
            s.host +
            " · " +
            s.model
          }
        >
          {s.busy ||
            (imageCount ? "将携带 " + imageCount + " 张历史图" : s.model)}
        </small>
        <button
          className="primary ml-auto"
          disabled={!s.busy && (reading || !!invalid || sending)}
          onClick={send}
        >
          {s.busy ? <Square /> : <Send />}
          {!mini && (s.busy ? "停止" : "发送")}
        </button>
      </div>
    </div>
  );
}
function Messages({
  text,
  tools = [],
  live = false,
}: {
  text: string;
  tools?: string[];
  live?: boolean;
}) {
  return (
    <div className={live ? "segments live" : "segments"}>
      {text
        .split("\n")
        .filter(Boolean)
        .map((part, i) => (
          <div className="reply-row" key={i}>
            <img src={avatar} alt="" />
            <div className="answer">
              <b>青雀</b>
              {i === 0 && tools.length > 0 && (
                <details>
                  <summary>工具记录</summary>
                  {tools.map((n) => names[n]).join(" → ")}
                </details>
              )}
              <p>{part}</p>
            </div>
          </div>
        ))}
    </div>
  );
}
function Chat({ s }: any) {
  const reuse = useRef<((src: string) => void) | null>(null);
  const [rename, edit] = useState(false),
    [search, filter] = useState(""),
    [results, show] = useState<any[]>([]),
    end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [s.id, s.rows.length, s.stream, s.busy]);
  useEffect(() => {
    let stop = false;
    if (search)
      call("search", search).then((x) => {
        if (!stop) show(x || []);
      });
    return () => {
      stop = true;
    };
  }, [search]);
  return (
    <div className="chat">
      <aside>
        <button className="primary w-full" onClick={() => call("new")}>
          <Plus />
          新对话
        </button>
        <label className="search">
          <Search />
          <input
            placeholder="搜索消息"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        <div className="flex-1 overflow-auto">
          {(search ? results : s.chats).map((c, i) => (
            <button
              key={i}
              className={"thread " + (!s.temp && s.id === c.id ? "on" : "")}
              onClick={() => {
                call("chat", c.chat || c.id);
                filter("");
              }}
            >
              <MessageCircle />
              <span className="truncate">{c.title || c.q}</span>
            </button>
          ))}
        </div>
        <button onClick={() => call("temp")}>
          <History />
          临时对话
        </button>
      </aside>
      <section>
        <h3>
          {rename ? (
            <input
              className="field"
              autoFocus
              maxLength={60}
              defaultValue={s.chats.find((c) => c.id === s.id)?.title}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onBlur={(e) => {
                if (e.target.value.trim())
                  call("rename", e.target.value.trim());
                edit(false);
              }}
            />
          ) : s.temp ? (
            "临时对话 · 离开即清除"
          ) : (
            s.chats.find((c) => c.id === s.id)?.title
          )}
          <div className="flex">
            {!s.temp && (
              <>
                <button title="重命名" onClick={() => edit(true)}>
                  <PenLine />
                </button>
                <button
                  title="导出 Markdown"
                  onClick={() => call("export", "md")}
                >
                  <Download />
                  MD
                </button>
                <button onClick={() => call("export", "json")}>JSON</button>
                <button
                  title="删除会话"
                  onClick={() =>
                    confirm("确认删除此会话和摘要？长期记忆需单独管理。") &&
                    call("delete", s.id)
                  }
                >
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        </h3>
        <div className="feed">
          {!s.rows.length && !s.busy && (
            <div className="empty">
              <img src={avatar} />
              <h2>今天想聊些什么？</h2>
              <p>消息和随附图片会发送至 {s.host}</p>
              <small>
                未压缩的图片会随追问发送。普通对话在本机保留图片，临时对话切换后清除。
              </small>
              <div className="flex flex-wrap gap-2 justify-center mt-5">
                {["现在还有多少余额？", "帮我看看内存占用", "陪我歇会儿吧"].map(
                  (t) => (
                    <button key={t} onClick={() => call("send", t)}>
                      {t}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
          {s.rows.map((t) => (
            <article key={t.id}>
              <UserMessage t={t} s={s} reuse={reuse} />
              <Messages text={t.a} tools={JSON.parse(t.tools)} />
            </article>
          ))}
          {s.pending && <UserMessage t={s.pending} s={s} />}
          {s.stream ? (
            <Messages text={s.stream} live />
          ) : (
            s.busy && <small>{s.busy}</small>
          )}
          {s.error && <p className="error">{s.error}</p>}
          <div ref={end} />
        </div>
        <Composer key={String(s.temp) + ":" + s.id} s={s} reuse={reuse} />
      </section>
    </div>
  );
}
function Memory({ s }: any) {
  const [checked, mark] = useState<number[]>([]),
    [review, toggle] = useState(false);
  const [q, query] = useState(""),
    [body, edit] = useState(""),
    [id, pick] = useState(0),
    [cat, category] = useState("其他");
  const clear = () => {
    edit("");
    pick(0);
    category("其他");
  };
  return (
    <div className="stack">
      <section>
        <h3>
          长期记忆 · {s.mem.length}
          <button onClick={() => call("importMemo")}>导入</button>
          <button onClick={() => call("exportMemo")}>导出</button>
          <button onClick={() => call("retryMemory")}>
            <RefreshCw />
            检查待处理批次
          </button>
        </h3>
        <p>
          自动提取每 {s.cfg.batch}{" "}
          轮运行一次。删除记忆不会清除原聊天或历史备份。
        </p>
        <div className="flex gap-2 mt-4">
          <input
            className="field w-28"
            value={cat}
            onChange={(e) => category(e.target.value)}
          />
          <input
            className="field flex-1"
            placeholder="希望青雀记住什么？"
            value={body}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            className="primary"
            disabled={!body.trim()}
            onClick={() => {
              id
                ? call("editMemo", id, { body, category: cat })
                : call("memo", body, cat);
              clear();
            }}
          >
            {id ? "更新" : "添加"}
          </button>
          {!!id && <button onClick={clear}>取消</button>}
        </div>
      </section>
      <input
        className="field"
        placeholder="搜索分类或内容…"
        value={q}
        onChange={(e) => query(e.target.value)}
      />
      <div className="flex gap-2">
        <button className={review ? "on" : ""} onClick={() => toggle(!review)}>
          整理建议 · 超过 30 天的非置顶条目
        </button>
        <button
          disabled={!checked.length}
          onClick={() => {
            if (confirm("永久删除选中的 " + checked.length + " 条记忆？")) {
              call("removeMemos", checked);
              mark([]);
              clear();
            }
          }}
        >
          删除选中 ({checked.length})
        </button>
      </div>
      {s.mem
        .filter(
          (m) => !review || (!m.pin && Date.now() - m.stamp > 30 * 86400000),
        )
        .filter((m) => (m.body + m.category).includes(q))
        .map((m) => (
          <section key={m.id}>
            <h3>
              <label>
                <input
                  type="checkbox"
                  checked={checked.includes(m.id)}
                  onChange={(e) =>
                    mark(
                      e.target.checked
                        ? [...checked, m.id]
                        : checked.filter((x) => x !== m.id),
                    )
                  }
                />{" "}
                {m.category}
              </label>{" "}
              · {m.enabled ? "启用" : "停用"}
              <div className="flex">
                <button
                  onClick={() =>
                    call("editMemo", m.id, { enabled: !m.enabled })
                  }
                >
                  <Eye />
                </button>
                <button
                  className={m.pin ? "on" : ""}
                  onClick={() => call("editMemo", m.id, { pin: !m.pin })}
                >
                  <Pin />
                </button>
                <button
                  onClick={() => {
                    pick(m.id);
                    edit(m.body);
                    category(m.category);
                  }}
                >
                  <PenLine />
                </button>
                <button
                  onClick={() =>
                    confirm("永久删除这条记忆？") &&
                    call("editMemo", m.id, { remove: true })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            </h3>
            <div>{m.body}</div>
            <small>
              {m.source} · {new Date(m.stamp).toLocaleString()}
            </small>
          </section>
        ))}
    </div>
  );
}

function Page({ s, page }: any) {
  const c = s.cfg;
  const row = (
    key: string,
    label: string,
    min?: number,
    max?: number,
    unit = "",
  ) => (
    <div className="row" key={key}>
      <span>{label}</span>
      {typeof c[key] === "boolean" ? (
        <button
          role="switch"
          disabled={
            (key === "control" && !c.vision) ||
            (key === "appOpen" && !c.appSearch)
          }
          aria-checked={c[key]}
          className={"switch " + (c[key] ? "yes" : "")}
          onClick={() => set({ [key]: !c[key] })}
        >
          <i />
        </button>
      ) : typeof c[key] === "number" ? (
        <>
          <input
            type="range"
            min={min}
            max={max}
            value={c[key]}
            onChange={(e) => set({ [key]: +e.target.value })}
          />
          <output>
            {c[key]}
            {unit}
          </output>
        </>
      ) : (
        <input
          className="field"
          defaultValue={c[key]}
          placeholder={defaults[key] || "开拓者"}
          onBlur={(e) => set({ [key]: e.target.value })}
        />
      )}
    </div>
  );
  const group = (title: string, ...items: any[]) => (
    <section>
      <h3>{title}</h3>
      {items}
    </section>
  );
  if (page === "首页") return <Home s={s} />;
  if (page === "对话") return <Chat s={s} key={String(s.temp) + ":" + s.id} />;
  if (page === "记忆") return <Memory s={s} />;
  if (page === "装扮")
    return <Wardrobe s={s} set={set} call={call} notify={notify} />;
  if (page === "角色")
    return (
      <div className="role">
        <div className="showcase">
          <Actor state={s} full />
          <div
            style={{ bottom: "auto", top: 14, left: 12, transform: "none" }}
            className="tag"
          >
            青雀 · {faces[s.face]}
          </div>
        </div>
        <div className="stack">
          {group(
            "表情预览",
            <div key="faces" className="chips">
              {Object.entries(faces).map(([k, title]) => (
                <button
                  className={s.face === k ? "on" : ""}
                  key={k}
                  onClick={() => call("face", k)}
                >
                  {title}
                </button>
              ))}
            </div>,
          )}
          {group(
            "外观与跟随",
            row("heightPercent", "角色身高", minSize, maxSize, "%"),
            <small key="size-help">
              按屏幕可用高度计算。按住 Ctrl 滚动滚轮，以鼠标位置缩放。
            </small>,
            row("opacity", "不透明度", 25, 100, "%"),
            row("follow", "跟随鼠标"),
            row("eyes", "眼球幅度", 0, 100, "%"),
            row("angle", "转头幅度", 0, 26, "°"),
            row("smooth", "平滑时间", 5, 50),
          )}
          {group(
            "待机动作",
            row("blink", "眨眼间隔", 2, 12, " s"),
            row("stance", "重心与腿部动作", 0, 150, "%"),
            row("wind", "衣物风力", 0, 150, "%"),
            row("breath", "呼吸幅度", 0, 160, "%"),
            row("hair", "头发阻尼", 35, 140, "%"),
          )}
          <button
            onClick={() =>
              set(
                Object.fromEntries(
                  [
                    "heightPercent",
                    "opacity",
                    "follow",
                    "eyes",
                    "angle",
                    "smooth",
                    "blink",
                    "stance",
                    "wind",
                    "breath",
                    "hair",
                  ].map((k) => [k, defaults[k]]),
                ),
              )
            }
          >
            <RotateCcw />
            恢复角色默认参数
          </button>
        </div>
      </div>
    );
  if (page === "智能体")
    return (
      <div className="stack">
        {s.providers && <ModelSettings s={s} call={call} notify={notify} />}
        {group(
          "推理与工具",
          row("think", "深度思考"),
          row("steps", "最多工具步骤", 1, 16),
        )}
        {group(
          "青雀的人格",
          row("name", "怎么称呼你"),
          row("loreEnabled", "青雀角色资料"),
          <p key="lore-info">
            按话题在本地查找人物和往事，最多三条随对话发给 {s.host}
            。临时对话也可用，不写入长期记忆。关闭后仍保留下面的人格。
          </p>,
          <textarea
            key={c.persona}
            aria-label="青雀的人格提示词"
            rows={9}
            className="field w-full"
            defaultValue={c.persona}
            onBlur={(e) => set({ persona: e.target.value })}
          />,
          <button
            key="reset"
            onClick={() => set({ persona: defaults.persona })}
          >
            恢复默认人格
          </button>,
        )}
        {group(
          "上下文和记忆",
          <p key="info">
            普通聊天会把相关记忆和历史发送给
            {s.host}。摘要压缩保留本地原文，维护任务会产生额外用量。
          </p>,
          row("compress", "会话压缩间隔", 10, 120, " 轮"),
          row("keep", "保留原文", 1, 9, " 轮"),
          row("summaryTokens", "摘要 Token 上限", 500, 4000),
          row("auto", "跨会话提取记忆"),
          row("batch", "提取间隔", 10, 200, " 轮"),
          row("budget", "记忆注入字符上限", 200, 4000),
        )}
      </div>
    );
  if (page === "工具与权限")
    return (
      <div className="stack">
        {group(
          "只读工具",
          <p key="a">
            时间、余额和用量仅在请求时查询。系统工具使用固定查询，结果会回传给模型。
          </p>,
          row("system", "系统资源和进程查询"),
          row("appSearch", "本机应用搜索"),
          <small key="appSearchHint">
            应用目录仅保存在本机内存里。对话中查询时，模型最多收到 5
            个匹配名称。关闭搜索会同时关闭启动。
          </small>,
          row("files", "允许查询所选目录"),
          <small key="filesConsent">
            查软件位置不需要开启此项。列目录、搜索文件或读取文本并发送给当前模型前会单独确认。
          </small>,
          <div key="file" className="row">
            <span>{s.dir || "尚未授权目录"}</span>
            <button onClick={() => call("directory")}>
              <FolderOpen />
              选择目录
            </button>
          </div>,
        )}
        {group(
          "启动应用",
          row("appOpen", "按指令打开应用"),
          <small key="appOpenHint">
            默认启用并跨重启保存。单独发送「打开微信」即可启动，无需逐次确认；想停用时可关闭此开关。重名时请按提示指定完整名称。
          </small>,
        )}
        {group(
          "屏幕与鼠标",
          <p key="b">
            开启截图后，青雀会立即截取主屏或当前活动窗口并发送至 {s.host}
            ，不再弹窗或倒计时。开启鼠标后可直接操作，请提前切到目标窗口。移动鼠标可接管，重启后两项自动关闭。
          </p>,
          row("mirror", "问穿搭时让青雀看自己"),
          <small key="mirror-note">
            只发送青雀当前的角色画面给
            {s.host}，不含桌面，不存入聊天记录。关闭后仅提供衣橱选项。
          </small>,
          row("vision", "直接截图并发送给模型"),
          row("control", "直接移动、点击和滚动（需开启截图）"),
          <div className="row" key="c">
            <span>紧急停止 · {c.stopkey}</span>
            <button onClick={() => call("revoke")}>
              撤销目录、应用和桌面权限
            </button>
          </div>,
        )}
        {group(
          "最近一次任务",
          <p key="list">
            {s.log.map((n) => names[n]).join(" → ") || "还没有调用工具"}
          </p>,
        )}
      </div>
    );
  if (page === "用量")
    return (
      <div className="stack">
        {s.deepseek &&
          group(
            "DeepSeek 账户",
            <div className="row" key="bal">
              <b>
                <Amount s={s} />
              </b>
              <button className="primary" onClick={() => call("funds")}>
                <RefreshCw />
                刷新余额
              </button>
            </div>,
            ...(s.funds || []).map((f) => (
              <p key={f.currency}>
                {f.currency} · 充值 {f.topped_up_balance} · 赠送{" "}
                {f.granted_balance}
              </p>
            )),
          )}
        {group(
          "本地用量",
          <p key="summary">
            仅统计本机收到的响应。缺失的 Token
            明细不计入合计。维护任务已包含在总量中。
          </p>,
          <table key="stats">
            <thead>
              <tr>
                {["范围", "请求", "输入", "输出", "缓存命中", "估算费用"].map(
                  (v) => (
                    <th key={v}>{v}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {Object.entries({
                today: "今日",
                month: "本月",
                chat: "当前对话",
                jobs: "记忆维护累计",
              }).map(([k, v]) => (
                <tr key={k}>
                  <td>{v}</td>
                  {["n", "i", "o", "c"].map((j) => (
                    <td key={j}>{fmt(s.usage[k][j])}</td>
                  ))}
                  <td>
                    {c.priceIn && c.priceOut && s.usage[k].i != null
                      ? "¥ " +
                        (
                          (Math.max(0, s.usage[k].i - s.usage[k].c) *
                            c.priceIn +
                            s.usage[k].o * c.priceOut +
                            s.usage[k].c * c.priceCached) /
                          1000000
                        ).toFixed(5)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>,
          <p key="cost">
            估算使用下列当前费率统一计算，不代替账单。单位为元／百万
            Tokens。未填写时不估算。
          </p>,
          ...Object.entries({
            priceIn: "未命中输入",
            priceCached: "缓存输入",
            priceOut: "输出",
          }).map(([k, label]) => (
            <label className="row" key={k}>
              <span>{label}</span>
              <input
                className="field"
                type="number"
                min="0"
                step="0.01"
                defaultValue={c[k]}
                onBlur={(e) => set({ [k]: Number(e.target.value) })}
              />
            </label>
          )),
        )}
      </div>
    );
  return (
    <div className="stack">
      {group(
        "桌面行为",
        row("top", "窗口置顶"),
        row("snap", "边缘吸附"),
        row("lock", "锁定位置"),
        row("pass", "鼠标穿透 · 可在托盘解除"),
        row("launch", "开机自启"),
        row("game", "全屏时隐藏并停止绘制"),
        <div key="fps" className="row">
          <span>待机帧率</span>
          {[30, 60, 120, 0].map((n) => (
            <button
              key={n}
              className={c.fps === n ? "on" : ""}
              onClick={() => set({ fps: n })}
            >
              {n ? n + " FPS" : "不限"}
            </button>
          ))}
        </div>,
      )}
      {group(
        "气泡与快捷键",
        row("tts", "朗读回复（本机中文语音）"),
        <small key="ttsHint">
          关闭或缺少本机语音时，每段延迟 1–7 秒。朗读时等上一段播完再继续。
        </small>,
        row("font", "气泡基础字号", 12, 22, " px"),
        row("bubble", "停留时间", 5, 90, " s"),
        row("hotkey", "隐藏或显示"),
        row("stopkey", "紧急停止"),
      )}
      {group(
        "本地数据",
        <p key="data">
          备份包含聊天和记忆，请妥善保管。工作台关闭后，右键托盘图标可退出青雀。
        </p>,
        <div key="buttons" className="flex gap-2 mt-3">
          <button
            className="primary"
            onClick={async () => {
              const folder = await call("backup");
              if (folder) notify("已备份到 " + folder);
            }}
          >
            备份数据
          </button>
          <button onClick={() => call("folder")}>打开数据目录</button>
        </div>,
      )}

      <section className="about-pet">
        <h3>关于青雀</h3>
        <div className="flex flex-wrap items-center gap-3">
          <img src={avatar} alt="" className="size-12 rounded-full" />
          <div className="mr-auto">
            <strong>青雀 · 再眯一刻</strong> <small>v1.0.0</small>
            <div>Made by shixiaoyu-funny</div>
          </div>
          <button
            onClick={() => call("aboutLink", "author")}
            title="在浏览器中打开 B 站主页 · UID 517323821"
          >
            作者的 B 站主页 ↗
          </button>
        </div>
        <h4>同人创作与免责声明</h4>
        <p>
          本作品是《崩坏：星穹铁道》的非官方同人桌宠，仅供非营利同人交流，与米哈游及其关联公司无官方合作或代言关系。角色、世界观和原作素材的权利归相应权利人所有。
        </p>
        <p>
          桌宠免费下载，无需购买激活码或加入付费群。未经相应权利人许可，禁止将受保护的角色美术、服装图层等素材用于转卖、付费打包或其他营利活动。请勿冒充作者或官方。
        </p>
        <p>
          AI
          回复仅供娱乐，不代表官方设定或立场。第三方模型服务可能收费。开启相关工具前，请确认发送给模型的内容和操作范围。
        </p>
        <small>
          软件及第三方组件按各自许可证使用，以上素材说明不限制许可证授予的权利。
        </small>
        <p>
          ©
          米哈游版权所有。《崩坏：星穹铁道》素材的权利归米哈游所有，其他内容的相关权利、利益均归各自所有者享有。
        </p>
        <div className="about-links">
          <button onClick={() => call("aboutLink", "policy")}>
            《崩坏：星穹铁道》同人衍生作品创作指引 V3.0 <ArrowUpRight />
          </button>
          <button onClick={() => call("aboutLink", "project")}>
            <Star />在 GitHub 支持青雀
          </button>
        </div>
        <h4>特别致谢</h4>
        <p>
          感谢 Misakago 的 LangCore Live2D
          Studio，为青雀早期的角色制作和动态效果验证提供了帮助。桌面端使用
          banana-live2d-player 0.18.0 渲染角色，播放器遵循 AGPL-3.0-only。
        </p>
        <div className="about-links">
          <button onClick={() => call("aboutLink", "langcore")}>
            LangCore Live2D Studio <ArrowUpRight />
          </button>
          <button onClick={() => call("aboutLink", "player")}>
            banana-live2d-player <ArrowUpRight />
          </button>
        </div>
      </section>
    </div>
  );
}

function Caption() {
  const [line, show] = useState<{
    lines: string[];
    width: number;
    height: number;
    font: number;
    tip: number;
  }>();
  useEffect(() => {
    const off = window.qq.on((k, v) => {
      if (k === "caption") show(v);
    });
    void call("captionReady");
    return off;
  }, []);
  if (!line) return null;
  const { width: w, height: h, lines, font, tip: t } = line;
  const y = h - 14,
    mid = (y + 4) / 2;
  const shape = [
    "M23 4 H",
    w - 23,
    "Q",
    w - 5,
    4,
    w - 5,
    22,
    "V",
    y - 18,
    "Q",
    w - 5,
    y,
    w - 23,
    y,
    "H",
    t + 12,
    "C",
    t + 6,
    y,
    t + 5,
    y + 8,
    t,
    y + 11,
    "Q",
    t - 5,
    y + 9,
    t - 9,
    y + 2,
    "Q",
    t - 10,
    y,
    t - 14,
    y,
    "H23 Q5",
    y,
    5,
    y - 18,
    "V22 Q5 4 23 4 Z",
  ].join(" ");
  return (
    <svg
      className="caption"
      viewBox={"0 0 " + w + " " + h}
      role="img"
      aria-label={lines.join("")}
    >
      <defs>
        <linearGradient id="jade" x2="0.25" y2="1">
          <stop stopColor="#fffffc" />
          <stop offset="1" stopColor="#e7f7ef" />
        </linearGradient>
        <linearGradient id="rim">
          <stop stopColor="#6bb596" />
          <stop offset=".7" stopColor="#92bdae" />
          <stop offset="1" stopColor="#dab57a" />
        </linearGradient>
      </defs>
      <path d={shape} fill="#143c3226" transform="translate(0 2)" />
      <path d={shape} fill="url(#jade)" stroke="url(#rim)" strokeWidth="1.4" />
      <path
        d="M14 16Q17 8 29 8"
        fill="none"
        stroke="#b4dac6"
        strokeLinecap="round"
      />
      <g transform={"translate(19 " + mid + ")"}>
        <path d="M-3 6Q-6 -4 6 -9Q8 2 -3 6" fill="#509b83" />
        <path
          d="M-5 9L3 -4"
          stroke="#cdeedf"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="5" cy="6" r="2.3" fill="#dba664" />
      </g>
      {lines.map((s, i) => (
        <text
          key={i}
          textAnchor="middle"
          x={w / 2 + 6}
          y={
            mid +
            font * 0.34 +
            (i - (lines.length - 1) / 2) * Math.ceil(font * 1.42)
          }
          fontSize={font}
          fontWeight="500"
          fill="#163f34"
        >
          {s}
        </text>
      ))}
    </svg>
  );
}
const modes = ["light", "auto", "dark"];
const labels = ["明亮", "自动", "深色"];
function ThemeSlider({ mode }: { mode: string }) {
  const index = modes.indexOf(mode);
  return (
    <label
      className="theme-slider"
      title="明亮 / 自动 / 深色 · 自动模式按本机时间 07:00 切亮，19:00 切暗"
    >
      <Sun />
      <input
        aria-label="工作台明暗模式"
        aria-valuetext={labels[index]}
        type="range"
        min={0}
        max={2}
        step={1}
        value={index < 0 ? 1 : index}
        onChange={(e) => set({ theme: modes[e.currentTarget.valueAsNumber] })}
      />
      <CloudMoon />
      <span>{labels[index] || "自动"}</span>
    </label>
  );
}
function useTheme(mode?: string) {
  useEffect(() => {
    if (role !== "studio" || !mode) return;
    const root = document.documentElement;
    function apply() {
      const dark = isNight(mode!);
      const next = dark ? "dark" : "light";
      if (root.dataset.theme === next) return;
      const change = () => {
        root.dataset.theme = next;
        void call("themeColor", dark);
      };
      if (
        root.dataset.theme &&
        document.startViewTransition &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        document.startViewTransition(change);
      else change();
    }
    apply();
    if (mode === "auto") {
      const t = setInterval(apply, 10000);
      window.addEventListener("focus", apply);
      return () => {
        clearInterval(t);
        window.removeEventListener("focus", apply);
      };
    }
  }, [mode]);
}
function Bubble({ s }: any) {
  const last = s.pending || s.rows.at(-1);
  useEffect(() => {
    if (!s.busy && s.rows.length) {
      const t = setTimeout(() => {
        if (
          !document.querySelector(".bubble:hover, .draft-pic, dialog[open]") &&
          !document.querySelector<HTMLTextAreaElement>("textarea")?.value
        )
          call("closeBubble");
      }, s.cfg.bubble * 1000);
      return () => clearTimeout(t);
    }
  }, [s.busy, s.rows.length]);
  return (
    <div className="bubble">
      <h3 title="按住拖动聊天窗">
        <span>青雀</span>
        <div className="flex">
          <button onClick={() => call("open", "对话")}>
            <Expand />
          </button>
          <button onClick={() => call("closeBubble")}>
            <X />
          </button>
        </div>
      </h3>
      <div className="overflow-auto flex-1" style={{ fontSize: s.cfg.font }}>
        {last?.imageSource && (
          <MessagePhoto key={last.id} mini s={s} t={last} />
        )}
        {s.error ||
          s.stream?.split("\n").at(-1) ||
          s.busy ||
          s.rows.at(-1)?.a?.split("\n").at(-1) ||
          "我在呢，今天想聊点什么？"}
      </div>
      <Composer mini key={String(s.temp) + ":" + s.id} s={s} />
    </div>
  );
}
const zero = { n: 0, i: 0, o: 0, c: 0 };
const initial = {
  cfg: defaults,
  id: 0,
  rows: [],
  mem: [],
  chats: [],
  usage: { today: zero, month: zero, jobs: zero, chat: zero },
  log: [],
  face: "default",
  busy: "",
  hasKey: false,
};
class Guard extends React.Component<
  React.PropsWithChildren,
  { broken: boolean }
> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    console.warn("QQ_BOOT:react-error");
  }
  render() {
    return this.state.broken ? (
      <div style={{ padding: 20, background: "#eef6ef", color: "#134737" }}>
        青雀窗口未能绘制。
        <button onClick={() => location.reload()}>重新加载</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function readLine({ id, text }: { id: number; text: string }) {
  const done = (ok: boolean) => void call("readDone", id, ok);
  try {
    const voice = speechSynthesis
      .getVoices()
      .find((v) => v.localService && /^zh[-_]/i.test(v.lang));
    if (!voice) return done(false);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = () => done(true);
    utterance.onerror = () => done(false);
    speechSynthesis.speak(utterance);
  } catch {
    done(false);
  }
}
function Welcome({ settings }: { settings: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function finish(about = false) {
    ref.current?.close();
    void call("welcomeDone");
    if (about) settings();
  }
  return (
    <dialog
      ref={ref}
      className="first-meet"
      aria-labelledby="greeting"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <button
        className="meet-close"
        aria-label="关闭欢迎窗口"
        onClick={() => finish()}
      >
        <X />
      </button>
      <div className="meet-portrait">
        <img src={avatar} alt="青雀" />
        <Sparkles aria-hidden="true" />
      </div>
      <small>青雀 · 再眯一刻</small>
      <h2 id="greeting">往后，咱们就是同桌啦。</h2>
      <p>
        喜欢我来陪你的话，去 GitHub 点颗 Star 吧？
        <br />
        太卜大人问起，我就说今天有星象要观测。
      </p>
      <div className="meet-actions">
        <button onClick={() => finish()}>先去逛逛</button>
        <button
          onClick={async () => {
            if (await call("aboutLink", "project")) finish();
            else fail(true);
          }}
        >
          <Star />去 GitHub 点 Star
          <ArrowUpRight />
        </button>
      </div>
      {failed && (
        <p role="alert">
          浏览器未能打开，请在 GitHub 搜索 shixiaoyu-funny/qingque-ai-desktop。
        </p>
      )}
      <footer>
        免费非官方同人作品，点 Star 完全自愿。
        <br />
        同人指引、免责声明与致谢见
        <button onClick={() => finish(true)}>
          设置 → 关于青雀 <ChevronRight />
        </button>
      </footer>
    </dialog>
  );
}
function App() {
  const requested = new URLSearchParams(location.search).get("page") || "首页";
  const [page, select] = useState(
      Object.hasOwn(nav, requested) ? requested : "首页",
    ),
    [s, update] = useState<any>(initial),
    [toast, msg] = useState("");
  useTheme(s === initial ? undefined : s.cfg.theme);
  go = select;
  notify = msg;
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => msg(""), 5200);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    console.info("QQ_BOOT:react-ready");
    if (!window.qq?.on || !window.qq?.call) {
      console.warn("QQ_BOOT:bridge-missing");
      update({
        ...initial,
        warning: "桌面连接未就绪，请从托盘退出后重新启动。",
      });
      return;
    }
    if (role === "pet") window.speechSynthesis?.getVoices();
    const off = window.qq.on((k, v) => {
      if (role === "pet" && k === "readLine") readLine(v);
      if (role === "pet" && k === "silence") window.speechSynthesis?.cancel();
      if (k === "state") update(v);
      if (k === "page") select(v);
      if (k === "face" || k === "stream")
        update((old) => (old ? { ...old, [k]: v } : old));
    });
    let alive = true;
    async function connect() {
      try {
        const snapshot = await window.qq.call("state");
        if (!snapshot?.cfg) throw Error("invalid state");
        if (alive) update(snapshot);
        console.info("QQ_BOOT:state-ready");
      } catch {
        console.warn("QQ_BOOT:state-error");
        if (alive)
          update({
            ...initial,
            warning: "无法读取工作台数据，请从托盘退出并重新启动。",
          });
      }
    }
    void connect();
    window.onkeydown = (e) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        call("cancel");
        if (role === "bubble") call("closeBubble");
      }
    };
    return () => {
      alive = false;
      off();
    };
  }, []);

  if (role === "pet") return <Actor pet state={s} />;
  const note = toast || s.warning || s.memoryError;
  return (
    <>
      {role === "bubble" ? (
        <Bubble s={s} />
      ) : (
        <div className="shell">
          <nav>
            <div className="brand">
              <div>
                <Feather />
              </div>
              <strong>
                青雀<small>再眯一刻</small>
              </strong>
            </div>
            {Object.entries(nav).map(([name, I], i) => (
              <React.Fragment key={name}>
                {[0, 4, 7].includes(i) && (
                  <small>
                    {i === 0 ? "桌面伙伴" : i === 4 ? "智能助手" : "系统"}
                  </small>
                )}
                <button
                  onClick={() => select(name)}
                  className={name === page ? "selected" : ""}
                >
                  <I />
                  {name}
                  {name === "装扮" && s.wardrobe?.proposal ? " · 新建议" : ""}
                </button>
              </React.Fragment>
            ))}
            <div className="profile">
              <img src={avatar} />
              <div>
                青雀
                <small>
                  <i />
                  {s.busy ? "忙碌中" : "桌宠模式"}
                </small>
              </div>
            </div>
          </nav>
          <main>
            <div className="titlebar" />
            <header>
              <h2>{page}</h2>
              <div className="flex gap-3 items-center">
                <ThemeSlider mode={s.cfg.theme} />
                {s.busy && (
                  <button onClick={() => call("cancel")}>
                    <Square />
                    停止任务
                  </button>
                )}
                <button className="status" onClick={() => select("智能体")}>
                  <i className={!s.hasKey ? "amber" : ""} />
                  <span className="model-name" title={s.host + " · " + s.model}>
                    {s.hasKey ? s.model : "本地模式 · 配置 AI"}
                  </span>
                </button>
              </div>
            </header>
            <div key={page} className="scroll">
              <Page page={page} s={s} />
            </div>
          </main>
        </div>
      )}
      {role === "studio" && s.welcomePending && (
        <Welcome
          settings={() => {
            select("设置");
            requestAnimationFrame(() =>
              document
                .querySelector(".about-pet")
                ?.scrollIntoView({ block: "start" }),
            );
          }}
        />
      )}
      {note && (
        <div className="toast" onClick={() => msg("")}>
          {note}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Guard>{role === "caption" ? <Caption /> : <App />}</Guard>,
);
