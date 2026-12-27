import { useState } from "react";
import { Plus, RefreshCw, Check, Trash2 } from "lucide-react";
import { isQwenBeijing, builtin, profile, type Profile } from "./llm.ts";
type Public = Profile & { auth: string };
const empty: Public = {
  id: "",
  name: "",
  base: "",
  protocol: "chat",
  model: "",
  auth: "none",
};
export function ModelSettings({ s, call, notify }: any) {
  const { activeId, items }: { activeId: string; items: Public[] } =
    s.providers;
  const active = items.find((p) => p.id === activeId)!;
  const [editId, edit] = useState(activeId),
    [draft, set] = useState(active),
    [secret, enter] = useState(""),
    [clearKey, clear] = useState(false);
  const [models, list] = useState<string[]>([]),
    [status, report] = useState(""),
    [loading, wait] = useState(false);
  const stored = items.find((p) => p.id === editId);
  const qwen = isQwenBeijing(draft.base);
  const fixed = editId === builtin.id;
  const reuse =
    stored?.base === draft.base && stored?.auth !== "none" && !clearKey;
  function select(id: string) {
    const item = items.find((p) => p.id === id) || empty;
    edit(id);
    set(item);
    enter("");
    clear(false);
    list([]);
    report("");
  }
  function change(fields: Partial<Profile>) {
    if (fields.base !== undefined) {
      enter("");
      clear(false);
    }
    if (fields.base !== undefined || fields.protocol) {
      list([]);
      report("");
    }
    set({ ...draft, ...fields });
  }
  async function run(op: string, model = draft.model) {
    wait(true);
    try {
      const data = { ...draft, editId, secret, clearKey, model };
      if (op === "models") {
        const result = await call(op, data);
        list(result || []);
        report(
          !result
            ? "获取失败，可检查连接或手动填写模型 ID"
            : result.length
              ? "找到 " + result.length + " 个候选模型，选中即保存并启用"
              : "未找到语言模型，请手动填写模型 ID",
        );
        return;
      }
      if (
        op === "removeProvider" &&
        !window.confirm("删除本机保存的「" + draft.name + "」配置和密钥？")
      )
        return;
      const next = op === "applyProvider" ? profile(data) : builtin;
      if (await call(op, op === "removeProvider" ? editId : data)) {
        enter("");
        clear(false);
        list([]);
        report("");
        if (op === "removeProvider" && editId !== activeId) select(activeId);
        else {
          edit(next.id);
          set({ ...next, auth: "none" });
        }
        notify(
          op === "removeProvider" ? "已删除提供商" : "已启用 " + next.model,
        );
      }
    } catch (e: any) {
      notify(e.message || "配置失败");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="llm">
      <h3>
        语言模型{" "}
        <small title={active.base}>
          {active.name} · {active.model}
        </small>
      </h3>
      <fieldset disabled={loading}>
        <div className="llm-line">
          <select
            className="field"
            aria-label="提供商"
            value={editId}
            onChange={(e) => select(e.target.value)}
          >
            {items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.id}
                {p.id === activeId ? "（使用中）" : ""}
              </option>
            ))}
            <option value="">自定义模型 API</option>
          </select>
          <button onClick={() => select("")}>
            <Plus />
            新增提供商
          </button>
          {stored && !fixed && (
            <button title="删除提供商" onClick={() => run("removeProvider")}>
              <Trash2 />
            </button>
          )}
        </div>
        <div className="llm-grid">
          {!fixed && (
            <>
              <label>
                提供商 ID
                <input
                  className="field"
                  value={draft.id}
                  disabled={!!stored}
                  placeholder="留空按域名生成"
                  onChange={(e) => change({ id: e.target.value })}
                />
              </label>
              <label>
                显示名称
                <input
                  className="field"
                  value={draft.name}
                  placeholder="例如 我的模型服务"
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
            </>
          )}
          <label>
            API 协议
            <select
              className="field"
              value={draft.protocol}
              onChange={(e) =>
                change({ protocol: e.target.value as Profile["protocol"] })
              }
            >
              <option value="chat">OpenAI Chat Completions</option>
              <option value="responses">OpenAI Responses</option>
            </select>
          </label>
          <label>
            API 地址
            <input
              className="field"
              readOnly={fixed}
              spellCheck={false}
              placeholder="https://api.openai.com/v1"
              value={draft.base}
              onChange={(e) => change({ base: e.target.value })}
            />
          </label>
        </div>
        <label>
          API 密钥
          <input
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            className="field"
            placeholder={
              qwen && !(reuse && stored?.auth === "stored")
                ? s.providers.hasDashScope
                  ? "已检测到 DASHSCOPE_API_KEY · 留空使用"
                  : "请填写密钥或设置 DASHSCOPE_API_KEY 后重启"
                : reuse
                  ? stored?.auth === "env"
                    ? s.hasKey && activeId === editId
                      ? "使用 DEEPSEEK_API_KEY · 输入可替换"
                      : "可使用 DEEPSEEK_API_KEY 或在这里输入"
                    : "已加密保存 · 留空沿用"
                  : "无鉴权的本地服务可留空"
            }
            value={secret}
            onChange={(e) => {
              enter(e.target.value);
              list([]);
              report("");
            }}
          />
        </label>
        {qwen && (
          <small>
            千问北京区 ·{" "}
            {s.providers.hasDashScope
              ? "已检测到 DASHSCOPE_API_KEY，用户级变量优先。填写变量名可替换已保存的密钥。"
              : "未检测到 DASHSCOPE_API_KEY，可直接输入密钥。"}
          </small>
        )}
        {stored?.auth === "stored" && !fixed && (
          <label className="llm-check">
            <input
              type="checkbox"
              checked={clearKey}
              onChange={(e) => {
                clear(e.target.checked);
                list([]);
              }}
            />
            应用时移除旧密钥
          </label>
        )}
        <div className="llm-line">
          <b>模型</b>
          <button
            className="primary"
            disabled={!draft.base.trim()}
            onClick={() => run("models")}
          >
            <RefreshCw />
            {loading ? "请稍候…" : "获取可用模型"}
          </button>
        </div>
        {models.length > 0 && (
          <select
            className="field"
            disabled={!!s.busy}
            aria-label="选择后自动应用模型"
            value=""
            onChange={(e) => {
              if (e.target.value) void run("applyProvider", e.target.value);
            }}
          >
            <option value="" disabled>
              选择模型，自动保存并启用
            </option>
            {models.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        )}
        {status && <small role="status">{status}</small>}
        <div className="llm-line">
          <input
            aria-label="模型 ID"
            className="field"
            value={draft.model}
            placeholder="也可以手动填写模型 ID"
            onChange={(e) => change({ model: e.target.value })}
          />
          <button
            disabled={!!s.busy || !draft.model.trim() || !draft.base.trim()}
            onClick={() => run("applyProvider")}
          >
            <Check />
            保存并启用
          </button>
          {fixed && (
            <button disabled={!!s.busy} onClick={() => run("resetProvider")}>
              恢复默认
            </button>
          )}
        </div>
        <small>
          仅用于对话、工具和记忆维护，不影响语音。启用后，相关历史、图片和记忆会发送至所选服务。请确认地址可信。
          {draft.base.startsWith("http://") ? " HTTP 连接未加密。" : ""}
        </small>
        {s.busy && <small>请等本轮回复结束再切换模型。</small>}
      </fieldset>
    </section>
  );
}
