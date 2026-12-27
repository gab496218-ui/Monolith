// Strict stand-in so smoke tests catch Claude options leaking into Codex.
const args = process.argv.slice(2);
// Sign-in per CODEX_HOME, like the real one: `login` writes auth.json, `login status` looks for it.
if (args[0] === "login") {
  const fs = require("node:fs"), auth = require("node:path").join(process.env.CODEX_HOME, "auth.json");
  if (args[1] === "status") { const on = fs.existsSync(auth); console.error(on ? "Logged in using ChatGPT" : "Not logged in"); process.exit(on ? 0 : 1); }
  fs.mkdirSync(process.env.CODEX_HOME, { recursive: true });
  fs.writeFileSync(auth, "{}");
  console.log("Successfully logged in");
  process.exit(0);
}
const resume = args[0] === "resume" && args.shift();
const full = args[0] === "--dangerously-bypass-approvals-and-sandbox" && args.shift();
if (args.length || process.env.CLAUDE_CONFIG_DIR) process.exit(2);
console.log("Fake Codex", full ? "full access" : "CLI defaults", resume || "", "home " + require("node:path").basename(process.env.CODEX_HOME));
const rl = require("node:readline").createInterface({ input: process.stdin, output: process.stdout });
rl.on("line", (line) => console.log("Demo reply:", line));
rl.prompt();
