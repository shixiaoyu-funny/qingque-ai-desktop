// Prepare editable references, separate from the files loaded at runtime.
import fs from "node:fs";
import path from "node:path";
import { slots,icon } from "../src/ornaments.ts";
import { garmentFiles } from "../src/closet.ts";
const raw=JSON.parse(fs.readFileSync("public/qingque/rig.json","utf8"));
const root=path.resolve("docs/衣橱参考");
const accessories=path.join(root,"SVG");
const layers=path.join(root,"PNG");
for(const dir of [accessories,layers])fs.mkdirSync(dir,{recursive:true});
const rows=[];
for(const [filename,[id,w,h,label]] of Object.entries(garmentFiles)){
  const original=raw.parts.find(p=>p.id===id);
  if(!original||original.bounds.w!==w||original.bounds.h!==h)throw Error(filename);
  const target=path.join(layers,filename);
  if(!fs.existsSync(target))fs.copyFileSync(path.join("public/qingque/parts",filename),target,fs.constants.COPYFILE_EXCL);
  rows.push("| "+[filename,label,w+" × "+h,original.bounds.x,original.bounds.y,original.zIndex].join(" | ")+" |");
}
for(const s of slots)for(const [id,title] of s.items) {
 const svg=decodeURIComponent(icon(id).split(",")[1]);
 const filename=path.join(accessories,s.name+"-"+title+".svg");
 if(!fs.existsSync(filename))fs.writeFileSync(filename,svg,"utf8");
}
const notes=[
"# 青雀衣橱参考",
"",
"PNG 文件夹是 29 张原始服装切片的副本。SVG 文件夹是 12 件配饰的独立矢量原稿。这里的副本供查阅和制作用，修改副本不会改变已安装的桌宠。",
"",
"## 制作新衣服",
"",
"1. 新建 2160 × 3840 透明画布。按下表的 X、Y 定位各切片左上角，数字越大的图层越靠前。把新衣服与原图叠放，先对齐领口、手腕、腰围和裤脚。",
"2. 沿用当前站姿和裁切框，在独立文件夹中保存改动过的图层。文件名和宽高须完全一致，保存为含透明通道的 RGBA PNG。不要自动修剪透明像素。袖子与手掌的接缝处要留重叠。",
"3. 在工作台的「装扮」页展开「导入自定义套装」，多选同一套的 PNG。每张最多 5 MB，合计最多 16 MB。未选图层会使用晨雾蓝原图。每次导入组成一整套，替换旧套装时请一起选中想保留的自定义部件。导入前原图不必移动。",
"4. 检查全身、半身和特写，移动鼠标观察转头和呼吸时的接缝。恢复原始装扮只改变穿戴选择，不清空已导入的套装。",
"",
"仅支持当前形状和遮挡关系下的换装。整张立绘需要先拆分。大幅改变轮廓的长裙、外套或不同手臂姿势，需要另做遮挡、形变和切片范围。当前导入不加载脚本、外部模型或自定义 SVG。",
"",
"## 服装图层",
"",
"| 文件 | 部件 | 宽 × 高 | X | Y | 层序 |",
"|---|---|---:|---:|---:|---:|",...rows,
"","## 配饰挂点","",
"| 位置 | 部件 | 图案 |","|---|---|---|",
...slots.map(s=>"| "+s.name+" | "+s.host+" | "+s.items.map(i=>i[1]).join("、")+" |"),""
];
fs.writeFileSync(path.join(root,"服装图层表.md"),notes.join("\n"));
console.log("Reference materials",rows.length,"PNG",slots.flatMap(s=>s.items).length,"SVG");
