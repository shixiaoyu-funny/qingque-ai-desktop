import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { builtin } from "../src/llm.ts";
import { defaults } from "../src/common.ts";
const u = { i: 0, o: 0, n: 0 };
const data = {
  cfg: defaults,
  providers: { activeId: builtin.id, items: [{ ...builtin, auth: "env" }] },
  model: builtin.model,
  host: "api.deepseek.com",
  deepseek: true,
  chats: [{ id: 1, title: "新的对话" }],
  rows: [],
  face: "default",
  id: 1,
  mem: [],
  usage: { today: u, month: u, chat: u, jobs: u },
  log: [],
};
http
  .createServer((req, res) => {
    try {
      let name =
        new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
      const root = path.resolve("dist"),
        file = fs.realpathSync(path.resolve(root, name));
      if (!file.startsWith(root + path.sep)) throw Error();
      const mime = {
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".html": "text/html",
      };
      res.setHeader("Content-Type", mime[path.extname(file)] || "text/plain");
      if (name === "index.html")
        return res.end(
          fs
            .readFileSync(file, "utf8")
            .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "")
            .replace(
              "<head>",
              "<head><script>let data=" +
                JSON.stringify(data) +
                ', listeners=[]; window.qq={on:f=>{listeners.push(f);return ()=>listeners=listeners.filter(x=>x!==f)},call:async(k,a)=>{if(k==="state")return data;if(k==="face")listeners.forEach(f=>f("face",a))}}</script>',
            ),
        );
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(5267, "127.0.0.1", () => console.log("http://127.0.0.1:5267/"));
