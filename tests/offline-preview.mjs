import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { defaults } from "../src/common.ts";
const u = { i: 0, o: 0, n: 0 };
const data = {
  cfg: defaults,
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
      if(name==="model"){
        res.setHeader("Content-Type","text/html; charset=utf-8");
        return res.end('<!doctype html><style>body{background:#f7f3e6;display:flex;gap:12px}iframe{border:0;background:#e4f5ec}</style>'+["rose","tea","original"].map(color=>'<iframe width="317" height="563" src="/?role=pet&dress='+color+'"></iframe>').join(""));
      }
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
      if(name==="boot.js"){
        const query=new URL(req.headers.referer||"http://localhost").searchParams;
        const source=fs.readFileSync(file,"utf8");
        if(query.has("bare"))return res.end(source);
        const costume = {
          rose:["petals","bow","bird","fish"],
          tea:["moon","bell","tile","knot"],
          original:["clover","star","peach","gourd"],
        };
        const outfit = query.get("dress");
        let start=data;
        if(query.has("pictures")){
          start={...data,sample:"data:image/png;base64,"+fs.readFileSync("public/qingque/avatar.png").toString("base64"),temp:false,hasKey:true,busy:"",rows:[
            {id:1,q:"对比一下",a:"测试记录",tools:"[]",emoji:"happy",imageSource:null},
            {id:2,q:"这张呢？",a:"本地图片显示测试",tools:"[]",emoji:"happy",imageSource:"sent"}
          ]};
        }
        if(Object.hasOwn(costume,outfit)){
          const [hairCharm,neckCharm,pocketCharm,cuffCharm]=costume[outfit];
          start={...data,cfg:{...data.cfg,outfit,hairCharm,neckCharm,pocketCharm,cuffCharm}};
        }
        return res.end(source+"\n;(()=>{let data="+JSON.stringify(start)+
          ', listeners=[]; window.qq={on:f=>{listeners.push(f);return ()=>listeners=listeners.filter(x=>x!==f)},call:async(k,a)=>{if(k==="state")return data;if(k==="messageImage")return data.sample;if(k==="settings"){data={...data,cfg:{...data.cfg,...a}};listeners.forEach(f=>f("state",data));return;}if(k==="face")listeners.forEach(f=>f("face",a))}}})()');
      }
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(5276, "127.0.0.1", () => console.log("http://127.0.0.1:5276/"));

