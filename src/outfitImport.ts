import fs from "node:fs";
import path from "node:path";
import { garmentFiles } from "./closet.ts";
// A file can replace only one existing garment texture. No external rigs or scripts.
export function readGarments(
  files: string[],
  validPng: (buffer: Buffer) => boolean,
) {
  const textures: Record<string, string> = {};
  if (!files.length || files.length > Object.keys(garmentFiles).length)
    throw Error("请选择 1 到 29 个服装图层");
  let total = 0;
  for (const file of files) {
    const name = path.basename(file).toLowerCase();
    if (!Object.hasOwn(garmentFiles, name))
      throw Error(name + " 不属于青雀的服装图层");
    const [id, w, h, label] = garmentFiles[name as keyof typeof garmentFiles];
    if (Object.hasOwn(textures, id)) throw Error("图层重复 · " + name);
    const stat = fs.statSync(file);
    total += stat.size;
    if (!stat.isFile() || stat.size > 5000000 || total > 16000000)
      throw Error("单张上限 5 MB，整套上限 16 MB");
    const b = fs.readFileSync(file);
    if (
      b.length < 33 ||
      b.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      b.toString("ascii", 12, 16) !== "IHDR" ||
      b.readUInt32BE(16) !== w ||
      b.readUInt32BE(20) !== h ||
      ![4, 6].includes(b[25]) ||
      !validPng(b)
    )
      throw Error(
        name + " · " + label + " 需要 " + w + " × " + h + " 的透明 PNG",
      );
    textures[id] = "data:image/png;base64," + b.toString("base64");
  }
  return textures;
}
