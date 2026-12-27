// Accounts = config folders. "main" is ~/.claude or ~/.codex; others are ~/.claude-NAME (CLAUDE_CONFIG_DIR)
// and ~/.codex-NAME (CODEX_HOME). Each CLI keeps its own login in its folder; MONOLITH never copies one.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const HOME = os.homedir();
const MARKER = ".monolith-account";
const PROVIDERS = {
  claude: { main: path.join(HOME, ".claude"), prefix: ".claude-", login: ".credentials.json", variable: "CLAUDE_CONFIG_DIR", status: ["auth", "status", "--json"],
    dirs: ["skills", "agents", "commands", "plugins", "projects", "themes"], files: ["CLAUDE.md", "settings.json", "keybindings.json"] },
  codex: { main: process.env.CODEX_HOME || path.join(HOME, ".codex"), prefix: ".codex-", login: "auth.json", variable: "CODEX_HOME", status: ["login", "status"],
    dirs: ["skills", "prompts"], files: ["AGENTS.md", "config.toml"] },
};
const NAME = /^[a-z0-9][a-z0-9-]{0,23}$/;

function list(provider = "claude") {
  const { main, prefix, login } = PROVIDERS[provider];
  const out = [{ name: "main", dir: main }];
  for (const n of fs.readdirSync(HOME)) {
    const dir = path.join(HOME, n), name = n.slice(prefix.length);
    if (!n.startsWith(prefix) || !NAME.test(name)) continue;
    if (fs.existsSync(path.join(dir, login)) || fs.existsSync(path.join(dir, MARKER)))
      out.push({ name, dir });
  }
  return out;
}

const find = (name, provider) => list(provider).find((a) => a.name === name) || list(provider)[0];

function envFor(account, base = process.env, provider = "claude") {
  const env = { ...base };
  // A parent Claude session must not leak into ours.
  for (const k of Object.keys(env)) if (/^CLAUDE(CODE$|_CODE_(?!GIT_BASH_PATH)|_CONFIG_DIR$)/.test(k)) delete env[k];
  if (account.name !== "main") env[PROVIDERS[provider].variable] = account.dir;
  return env;
}

// Verified facts from the CLI itself (no tokens involved): signed in? Claude also gives email, plan and login expiry.
const statusCache = new Map();
function status(name, exe, force = false, provider = "claude") {
  if (!exe) return Promise.resolve({ missing: true, error: provider === "codex" ? "Codex not found" : "Claude Code not found" });
  const key = `${provider}:${name}`, hit = statusCache.get(key);
  if (hit && !force && Date.now() - hit.at < 300000) return hit.value;
  const account = find(name, provider);
  const value = new Promise((resolve) => {
    const cmd = /\.(cmd|bat)$/i.test(exe); // an npm install; Node can't start those directly
    execFile(cmd ? "cmd.exe" : exe, [...(cmd ? ["/c", exe] : []), ...PROVIDERS[provider].status], { env: envFor(account, process.env, provider), timeout: 25000, windowsHide: true }, (err, stdout, stderr) => {
      if (provider === "codex") {
        const text = stdout + stderr;
        return resolve(/not logged in/i.test(text) ? { loggedIn: false } : /logged in/i.test(text) ? { loggedIn: true }
          : { error: "codex login status gave no answer" });
      }
      try {
        const d = JSON.parse(stdout);
        resolve({ loggedIn: !!d.loggedIn, email: d.email || "", plan: d.subscriptionType || d.planTier || "",
          method: d.authMethod || "", expires: d.loginExpiresAt || "" });
      } catch {
        resolve({ error: err ? `auth status failed: ${err.message.split("\n")[0]}` : "auth status gave no answer" });
      }
    });
  });
  statusCache.set(key, { at: Date.now(), value });
  return value;
}

function link(src, dst, dir) {
  if (fs.existsSync(dst)) return;
  if (dir) { fs.mkdirSync(src, { recursive: true }); fs.symlinkSync(src, dst, "junction"); return; }
  if (!fs.existsSync(src)) return;
  try { fs.symlinkSync(src, dst); } catch { fs.linkSync(src, dst); } // hard link works without Developer Mode
}

// Any text becomes a valid, unused folder name: "Jo.Smith@x.com" -> "jo-smith", nothing usable -> "account-2".
function nameFor(text, taken) {
  const base = String(text || "").trim().split("@")[0].normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 20).replace(/^-|-$/g, "");
  let name = base || "account-2";
  for (let n = base ? 2 : 3; name === "main" || taken(name); n++) name = `${base || "account"}-${n}`;
  return name;
}

// New folder for a new login. share=true links skills, settings, memory and chat history to the main account.
function add(text, share, provider = "claude") {
  const { main, prefix, dirs, files } = PROVIDERS[provider];
  const name = nameFor(text, (n) => fs.existsSync(path.join(HOME, prefix + n)));
  const dir = path.join(HOME, prefix + name);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, MARKER), "Created by MONOLITH. The CLI keeps this account's login here.\n");
  if (share) {
    for (const d of dirs) link(path.join(main, d), path.join(dir, d), true);
    for (const f of files) link(path.join(main, f), path.join(dir, f), false);
    // Only the "already seen" flags and MCP servers from ~/.claude.json, never its login fields.
    if (provider === "claude") try {
      const state = JSON.parse(fs.readFileSync(path.join(HOME, ".claude.json"), "utf8"));
      const keep = Object.fromEntries(Object.entries(state).filter(([k]) =>
        k === "mcpServers" || k.startsWith("has") || k.includes("Seen") || k.includes("Onboarding")));
      fs.writeFileSync(path.join(dir, ".claude.json"), JSON.stringify(keep, null, 2));
    } catch {}
  }
  return { name, dir };
}

module.exports = { list, find, envFor, status, add, nameFor, NAME };
