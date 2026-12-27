// Local-only comparison of the actual JS bundles, in tall transparent-window viewports.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const asar = require("@electron/asar");
const old = "out-1.0.1/win-unpacked/resources/app.asar";
const cache = new Map();
const read = (version, name) => {
  if (version === "next") return fs.readFileSync(path.join("dist", name));
  if (!cache.has(name))
    cache.set(name, asar.extractFile(old, path.join("dist", name)));
  return cache.get(name);
};
http
  .createServer((req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname === "/") {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        const views = [
          ["old", 320, 570],
          ["next", 320, 570],
          ["next", 216, 384],
        ];
        return res.end(
          "<!doctype html><style>body{display:flex;gap:16px;background:#e3e6e5;font:16px sans-serif}iframe{display:block;border:none;background:#d4e5df;margin-top:8px}section{align-self:flex-end}</style>" +
            views
              .map(
                ([v, w, h]) =>
                  "<section>" +
                  v +
                  " " +
                  w +
                  " × " +
                  h +
                  '<iframe width="' +
                  w +
                  '" height="' +
                  h +
                  '" src="/' +
                  v +
                  '/index.html?role=pet"></iframe></section>',
              )
              .join(""),
        );
      }
      const match = url.pathname.match(
        /^\/(old|next)\/(index\.html|boot\.js|character\.js|assets\/[\w-]+\.js)$/,
      );
      if (!match) throw Error();
      const data = read(match[1], match[2]);
      res.setHeader(
        "Content-Type",
        match[2].endsWith("js")
          ? "text/javascript"
          : "text/html; charset=utf-8",
      );
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(5277, "127.0.0.1", () => console.log("http://127.0.0.1:5277"));
