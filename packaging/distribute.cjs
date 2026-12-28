const fs = require("fs"),
  path = require("path"),
  cp = require("child_process"),
  crypto = require("crypto");
const root = path.resolve("out-public-1.0.1"),
  dir = path.join(root, "win-unpacked");
const zip = path.join(root, "Qingque-Portable.zip");
const seven = path.resolve("node_modules/7zip-bin/win/x64/7za.exe");
const call = (exe, args, cwd = process.cwd()) => {
  let r = cp.spawnSync(exe, args, { cwd, windowsHide: true, stdio: "inherit" });
  if (r.error || r.status !== 0)
    throw r.error || Error(exe + " exit " + r.status);
};
function sha(f) {
  let h = crypto.createHash("sha256"),
    b = Buffer.alloc(1024 * 1024),
    fd = fs.openSync(f, "r"),
    n;
  while ((n = fs.readSync(fd, b, 0, b.length, null)))
    h.update(b.subarray(0, n));
  fs.closeSync(fd);
  return h.digest("hex").toUpperCase();
}
const setup = path.join(root, "Qingque-Setup.exe");
if (fs.existsSync(zip))
  fs.renameSync(zip, path.join(root, "previous-" + Date.now() + ".zip"));
if (fs.existsSync(path.join(dir, "QingqueData")))
  throw Error("Move user data out of the release tree before packaging");
call(
  seven,
  ["a", "-tzip", "-mx=1", "-mmt=2", zip, "*", "-xr!portable.flag"],
  dir,
);
const hash = sha(zip);
fs.mkdirSync("qa", { recursive: true });
fs.writeFileSync(
  "qa\\Setup.cs",
  "\ufeff" +
    fs.readFileSync("packaging/Setup.cs", "utf8").replace("__HASH__", hash),
);
call(
  path.join(
    process.env.SystemRoot,
    "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
  ),
  [
    "/nologo",
    "/platform:x64",
    "/target:winexe",
    "/r:System.Windows.Forms.dll",
    "/r:System.IO.Compression.dll",
    "/r:System.IO.Compression.FileSystem.dll",
    "/out:" + setup,
    "/resource:" + zip + ",payload.zip",
    "qa\\Setup.cs",
  ],
);
call(setup, ["--verify-only"]);
fs.writeFileSync(
  path.join(dir, "portable.flag"),
  "Local data directory: QingqueData",
);
call(seven, ["a", zip, "portable.flag"], dir);
call(seven, ["t", zip]);
fs.writeFileSync(
  path.join(root, "SHA256SUMS.txt"),
  [zip, setup].map((f) => sha(f) + "  " + path.basename(f)).join("\n"),
);
console.log("PASS setup payload, archive and hashes");
