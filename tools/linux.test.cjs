// Linux-only parts: process list, tree kill, shell history.
const test = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process");
const skip = process.platform !== "linux";
const procs = require("../lib/linux-procs"), { shellHistory } = require("../claude-data");

test("lists processes with parent, memory and CPU", { skip }, () => {
  const me = procs.list().find((r) => r[0] === process.pid);
  assert.equal(me[1], process.ppid);
  assert.ok(Math.abs(me[2] / process.memoryUsage().rss - 1) < 0.5);
  assert.ok(me[3] > 0);
});
test("kills a whole tree, also when it ignores SIGTERM and SIGHUP", { skip }, async () => {
  const p = spawn("bash", ["-c", "trap '' TERM HUP; setsid sleep 60 & sleep 60 & while :; do sleep 0.1; done"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 400));
  const rows = procs.tree(p.pid);
  assert.ok(rows.length >= 3);
  await procs.killTree(p.pid, 300);
  await new Promise((r) => setTimeout(r, 100));
  const alive = new Set(procs.list().map((r) => r[0]));
  assert.deepEqual(rows.filter((r) => alive.has(r[0])), []);
});
test("trust prompt accepts Linux folders, but only the one that was opened", () => {
  const { readTrustChoice } = require("../ui/lib/resume-trust");
  const lines = (root) => ["────", "Trust this folder?", root, "Files here can run code without asking. Learn more: https://code.claude.com/docs/en/permissions",
    "❯ No, exit", "  Yes, I trust this folder", "enter to confirm · esc to cancel"];
  assert.equal(readTrustChoice(lines("/home/me/shop"), "main", "/home/me/shop").root, "/home/me/shop");
  assert.equal(readTrustChoice(lines("/home/me/other"), "main", "/home/me/shop"), null);
  assert.equal(readTrustChoice(lines("/home/me\\shop"), "main", "/home/me/shop"), null);
  assert.equal(readTrustChoice(lines("shop"), "main", "shop"), null);
});
test("reads fish, zsh and bash history lines", { skip }, () => {
  assert.equal(shellHistory("fish")[1]("- cmd: git status"), "git status");
  assert.equal(shellHistory("fish")[1]("  when: 1700000000"), "");
  assert.equal(shellHistory("zsh")[1](": 1700000000:0;ls -la"), "ls -la");
  assert.equal(shellHistory("bash")[1]("#1700000000"), "");
});
