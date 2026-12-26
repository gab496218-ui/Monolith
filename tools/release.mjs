// Create a source archive only. This command has no installation destination.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const run = (file,args,input) => execFileSync(file,args,{cwd,input,windowsHide:true,maxBuffer:32*1024*1024});
const revision = run("git",["rev-parse","--verify","HEAD^{commit}"]).toString().trim();
assert.match(revision,/^[a-f0-9]{40,64}$/);
const files = ["main.js","preload.js","claude-data.js","lib","ui","package.json","package-lock.json","tools","test.js","README.md"];
const archive = run("git",["archive","--format=tar","--add-virtual-file=RELEASE-COMMIT.txt:"+revision,revision,"--",...files]);
const entries = run("tar",["-tf","-"],archive).toString().trim().split(/\r?\n/);
assert.ok(entries.includes("main.js") && entries.includes("ui/index.html") && entries.includes("lib/ptys.js"));
assert.ok(entries.every(name=>!name.split("/").includes(".sandbox")));
assert.equal(run("tar",["-xOf","-","RELEASE-COMMIT.txt"],archive).toString().trim(),revision);
if (!process.argv.includes("--check")) {
  const folder = path.join(cwd,".sandbox","releases");
  mkdirSync(folder,{recursive:true});
  const output = path.join(folder,"MONOLITH-"+revision.slice(0,12)+".tar");
  writeFileSync(output,archive);
  console.log(output);
}
console.log("Verified source archive for",revision);
