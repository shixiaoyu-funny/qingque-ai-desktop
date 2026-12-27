export type Endpoint = {
  base: string;
  protocol: "chat" | "responses";
  model: string;
};
export type Profile = Endpoint & { id: string; name: string };
export const builtin: Profile = {
  id: "deepseek",
  name: "DeepSeek",
  base: "https://api.deepseek.com",
  protocol: "responses",
  model: "deepseek-flash",
};
export function normalizeBase(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw Error("请填写完整的 API 地址，例如 https://api.openai.com/v1");
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.href.length > 1500
  )
    throw Error("API 地址不能含账号、密码、查询参数或片段");
  const local =
    /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(
      url.hostname,
    );
  if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
    throw Error("公网接口请使用 HTTPS，本机或内网 IP 可用 HTTP");
  const path = url.pathname
    .replace(/\/+$/, "")
    .replace(/\/(chat\/completions|responses|models)$/i, "")
    .replace(/\/+$/, "");
  return (
    url.origin + (path || (url.hostname === "api.openai.com" ? "/v1" : ""))
  );
}
export const qwenBeijing =
  "https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1";
export function isQwenBeijing(value: string) {
  try {
    return normalizeBase(value) === qwenBeijing;
  } catch {
    return false;
  }
}
export function isDeepSeek(base: string) {
  return base === builtin.base || base === builtin.base + "/v1";
}
export function llmId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^[^\s\x00-\x1f]{1,300}$/.test(id) &&
    !/(^|[/:._-])(tts|whisper|transcribe|embedding[s]?|moderation|dall-e|rerank|image|audio|realtime|sora|speech)([/:._-]|$)/i.test(
      id,
    )
  );
}
export function profile(raw: any, needModel = true): Profile {
  const base = normalizeBase(raw.base);
  if (!["chat", "responses"].includes(raw.protocol))
    throw Error("请选择 OpenAI 协议");
  const id =
    String(raw.id || "").trim() ||
    new URL(base).hostname
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/^(?=[^a-z])/, "api-")
      .slice(0, 48);
  if (!/^[a-z][a-z0-9_-]{0,47}$/.test(id))
    throw Error(
      "提供商 ID 应以小写字母开头，最多 48 位，可含数字、下划线和短横线",
    );
  const name =
    String(raw.name || "")
      .trim()
      .slice(0, 60) || new URL(base).host;
  const model = String(raw.model || "").trim();
  if (needModel && !llmId(model))
    throw Error("请选择语言模型或填写有效的模型 ID");
  return { base, id, name, protocol: raw.protocol, model };
}
export async function api(
  endpoint: string,
  key: string,
  signal: AbortSignal,
  payload?: any,
) {
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: payload ? "POST" : "GET",
      redirect: "error",
      signal,
      headers: {
        ...(key ? { Authorization: "Bearer " + key } : {}),
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    signal.throwIfAborted();
    throw Error(
      "连接模型服务失败，请检查 API 地址、网络和证书，需填写跳转后的最终地址",
    );
  }
  if (!res.ok) {
    const hint = (
      {
        400: "请检查协议、模型及其图片或工具支持",
        401: "请检查 API 密钥",
        402: "余额不足",
        403: "没有访问权限",
        404: "检查地址前缀、协议及模型 ID",
        429: "请求过多或额度不足",
      } as Record<number, string>
    )[res.status];
    throw Error("模型服务 HTTP " + res.status + (hint ? " · " + hint : ""));
  }
  try {
    return (await res.json()) as any;
  } catch {
    throw Error("服务未返回 JSON，请检查 API 地址及协议");
  }
}
export async function listModels(base: string, key: string) {
  const data = await api(
    normalizeBase(base) + "/models",
    key,
    AbortSignal.timeout(20000),
  );
  if (!Array.isArray(data?.data))
    throw Error("接口未返回模型列表，可手动填写模型 ID");
  const ids: string[] = data.data.map((m: any) => m?.id).filter(llmId);
  return [...new Set(ids)].sort();
}
function chatMessages(input: any, instructions?: string) {
  const messages: any[] = [];
  if (instructions) messages.push({ role: "system", content: instructions });
  for (const item of typeof input === "string"
    ? [{ role: "user", content: input }]
    : input) {
    if (item.type === "function_call") {
      let msg = messages.at(-1);
      if (!msg?.tool_calls) {
        msg = { role: "assistant", content: null, tool_calls: [] };
        if (item.reasoning_content)
          msg.reasoning_content = item.reasoning_content;
        messages.push(msg);
      }
      msg.tool_calls.push({
        id: item.call_id,
        type: "function",
        function: { name: item.name, arguments: item.arguments },
      });
    } else if (item.type === "function_call_output") {
      messages.push({
        role: "tool",
        tool_call_id: item.call_id,
        content: item.output,
      });
    } else if (item.role) {
      const content = Array.isArray(item.content)
        ? item.content.map((v: any) =>
            v.type === "input_image"
              ? { type: "image_url", image_url: { url: v.image_url } }
              : { type: "text", text: v.text },
          )
        : item.content;
      messages.push({ role: item.role, content });
    }
  }
  return messages;
}
export function payload(p: Endpoint, body: any) {
  const common = { model: p.model, stream: false };
  if (p.protocol === "responses") {
    const out = { ...body, ...common };
    if (!isDeepSeek(p.base) && out.reasoning?.effort === "none")
      delete out.reasoning;
    if (!out.tools?.length) delete out.tools;
    return out;
  }
  const chat: any = {
    ...common,
    messages: chatMessages(body.input, body.instructions),
  };
  if (body.tools?.length)
    chat.tools = body.tools.map(({ type, ...fn }) => ({ type, function: fn }));
  if (body.text?.format) chat.response_format = body.text.format;
  if (body.reasoning?.effort === "high") chat.reasoning_effort = "high";
  if (body.max_output_tokens)
    chat[
      new URL(p.base).hostname === "api.openai.com"
        ? "max_completion_tokens"
        : "max_tokens"
    ] = body.max_output_tokens;
  return chat;
}
export function normalizeResult(data: any, p: Endpoint) {
  if (p.protocol === "responses") {
    if (
      !Array.isArray(data?.output) ||
      ["incomplete", "failed", "cancelled"].includes(data.status)
    )
      throw Error("Responses 回复不完整，请检查协议和模型");
    return data;
  }
  const choice = data?.choices?.[0],
    msg = choice?.message;
  if (!msg || ["length", "content_filter"].includes(choice.finish_reason))
    throw Error("Chat Completions 回复不完整，请检查协议和模型");
  const output: any[] = (msg.tool_calls || []).map((t: any) => ({
    type: "function_call",
    call_id: t.id,
    name: t.function.name,
    arguments: t.function.arguments,
    ...(msg.reasoning_content
      ? { reasoning_content: msg.reasoning_content }
      : {}),
  }));
  if (!output.length && typeof msg.content === "string")
    output.push({
      type: "message",
      role: "assistant",
      content: [
        {
          type: "output_text",
          text: msg.content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim(),
        },
      ],
    });
  if (!output.length) throw Error("模型没有返回正文或工具调用");
  const u = data.usage;
  return {
    output,
    usage: {
      input_tokens: u?.prompt_tokens,
      output_tokens: u?.completion_tokens,
      input_tokens_details: {
        cached_tokens:
          u?.prompt_tokens_details?.cached_tokens ?? u?.prompt_cache_hit_tokens,
      },
    },
  };
}
