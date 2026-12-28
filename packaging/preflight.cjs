const fs = require("node:fs");
if (fs.existsSync("out-public-1.0.1/win-unpacked/QingqueData")) {
  throw Error(
    "检测到便携数据，请先完整备份并移出 out-public-1.0.1/win-unpacked 再构建，以免覆盖。",
  );
}
