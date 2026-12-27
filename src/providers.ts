import { qwenBeijing, builtin, profile, type Profile } from "./llm.ts";
type Stored = Profile & { sealed?: string; env?: boolean };
type Vault = {
  encryptString: (s: string) => Buffer;
  decryptString: (b: Buffer) => string;
};
export class Providers {
  private items: Stored[] = [{ ...builtin, env: true }];
  private activeId = builtin.id;
  private envKey: string;
  private dashKey: string;
  private vault: Vault;
  private save: (value: string) => void;
  constructor(
    envKey: string,
    vault: Vault,
    save: (value: string) => void,
    raw?: string,
    dashKey = "",
  ) {
    this.envKey = envKey;
    this.dashKey = dashKey;
    this.vault = vault;
    this.save = save;
    if (raw) {
      const data = JSON.parse(raw);
      this.items = data.items.map((r: Stored) => ({
        ...profile(r),
        sealed: r.sealed,
        env: r.env,
      }));
      if (!this.items.some((item) => item.id === data.activeId))
        throw Error("模型配置无效");
      this.activeId = data.activeId;
    }
  }
  get active() {
    return this.items.find((p) => p.id === this.activeId)!;
  }
  private secret(item: Stored) {
    if (item.env && item.base === builtin.base) return this.envKey;
    if (item.base === qwenBeijing && !item.sealed) return this.dashKey;
    if (!item.sealed) return "";
    try {
      const pair = JSON.parse(
        this.vault.decryptString(Buffer.from(item.sealed, "base64")),
      );
      if (
        item.base === qwenBeijing &&
        pair.base === item.base &&
        pair.key === "DASHSCOPE_API_KEY"
      )
        return this.dashKey;
      if (pair.base === item.base && typeof pair.key === "string")
        return pair.key;
    } catch {}
    throw Error("无法读取此服务的密钥，请在智能体页面重新输入");
  }
  get key() {
    return this.secret(this.active);
  }
  publicInfo() {
    return {
      activeId: this.activeId,
      hasDashScope: !!this.dashKey,
      items: this.items.map(({ sealed, env, ...rest }) => ({
        ...rest,
        auth: env ? "env" : sealed ? "stored" : "none",
      })),
    };
  }
  resolve(raw: any, needModel = true) {
    const p = profile(raw, needModel);
    const existing = this.items.find((x) => x.id === p.id);
    if (existing && raw.editId !== p.id)
      throw Error("提供商 ID 已存在，请改用其他 ID");
    if (p.id === builtin.id && p.base !== builtin.base)
      throw Error("内置地址固定，请新增自定义提供商");
    const secret = String(raw.secret || "").trim();
    if (secret.length > 4096 || /[^!-~]/.test(secret))
      throw Error("密钥格式不正确");
    const named = [
      "DASHSCOPE_API_KEY",
      "$DASHSCOPE_API_KEY",
      "$" + "{DASHSCOPE_API_KEY}",
      "%DASHSCOPE_API_KEY%",
      "$env:DASHSCOPE_API_KEY",
    ].includes(secret);
    if (named && p.base !== qwenBeijing)
      throw Error("DASHSCOPE_API_KEY 仅用于千问北京区官方地址");
    if (
      p.base === qwenBeijing &&
      (named ||
        (!secret &&
          (raw.clearKey || existing?.base !== p.base || !existing.sealed)))
    ) {
      if (!this.dashKey)
        throw Error("未检测到 DASHSCOPE_API_KEY，请设置后重启青雀，或输入密钥");
      return { p, key: this.dashKey, env: true };
    }
    const reuse = existing?.base === p.base && !secret && !raw.clearKey;
    const key = secret || (reuse ? this.secret(existing) : "");
    if (p.base === qwenBeijing && !key)
      throw Error("请设置 DASHSCOPE_API_KEY 后重启青雀");
    if (p.base === qwenBeijing && key === this.dashKey && !secret)
      return { p, key, env: true };
    if (!key && p.id === builtin.id)
      throw Error("请输入 API 密钥或设置 DEEPSEEK_API_KEY");
    return { p, key, env: !!(reuse && existing.env) };
  }
  private commit(items: Stored[], activeId: string) {
    this.save(JSON.stringify({ items, activeId }));
    this.items = items;
    this.activeId = activeId;
  }
  apply(raw: any) {
    const { p, key, env } = this.resolve(raw);
    const item: Stored = { ...p, env };
    if (key && !env) {
      try {
        item.sealed = this.vault
          .encryptString(JSON.stringify({ base: p.base, key }))
          .toString("base64");
      } catch {
        throw Error("系统无法加密密钥，配置未保存");
      }
    }
    this.commit([...this.items.filter((x) => x.id !== p.id), item], p.id);
  }
  remove(id: string) {
    if (id === builtin.id) throw Error("无法删除内置提供商");
    this.commit(
      this.items.filter((x) => x.id !== id),
      this.activeId === id ? builtin.id : this.activeId,
    );
  }
  reset() {
    this.commit(
      [
        { ...builtin, env: true },
        ...this.items.filter((x) => x.id !== builtin.id),
      ],
      builtin.id,
    );
  }
}
