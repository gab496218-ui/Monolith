// Every pane's process. One pty per pane id; restart = kill the old tree, start again with the same id.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile, execFileSync } = require("child_process");
const pty = require("node-pty");
const accounts = require("./accounts");

const NPM = path.join(process.env.APPDATA || os.homedir(), "npm");
const MODELS = ["", "opus", "sonnet", "haiku", "fable"];
const EFFORTS = ["", "low", "medium", "high", "xhigh", "max"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const THEME = (userBg) => ({ name: "MONOLITH", base: "dark-ansi", overrides: { userMessageBackground: userBg, briefLabelYou: "#d9f99d" } });
const USER_BG = "#16200f"; // sentinel: the renderer recolours text drawn on this background

let claudePath;
function claudeExe() {
  if (claudePath) return claudePath;
  try {
    const hits = execFileSync(process.platform === "win32" ? "where" : "which", ["claude"], { encoding: "utf8", windowsHide: true })
      .split(/\r?\n/).filter(Boolean);
    claudePath = hits.find((h) => /\.exe$/i.test(h)) || hits.find((h) => /\.(cmd|bat)$/i.test(h)) || hits[0] || null;
  } catch { claudePath = null; }
  // The installers don't always reach a PATH this process can see (its own is fixed at launch).
  return claudePath ||= [path.join(os.homedir(), ".local", "bin", "claude.exe"), path.join(NPM, "claude.cmd")].find((f) => process.platform === "win32" && fs.existsSync(f)) || null;
}

function findTranscript(account, id) {
  const root = path.join(account.dir, "projects");
  try { const f = fs.readdirSync(root).find((d) => fs.existsSync(path.join(root, d, `${id}.jsonl`))); return f ? path.join(root, f, `${id}.jsonl`) : null; } catch { return null; }
}
const transcriptExists = (account, id) => !!findTranscript(account, id);

// Switching a pane to another account: copy the conversation file over so --resume finds it there.
// Never moves or edits the original. shortcut: only the main .jsonl is copied, not subagent side files.
function carryTranscript(target, id, all = accounts.list()) {
  if (transcriptExists(target, id)) return null;
  for (const a of all) {
    if (a.name === target.name) continue;
    const src = findTranscript(a, id);
    if (!src) continue;
    const dest = path.join(target.dir, "projects", path.basename(path.dirname(src)), `${id}.jsonl`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL);
    return a.name;
  }
  return null;
}

const live = new Map(); // id -> { p, pid, killed }

function treeKill(pid) {
  return new Promise((resolve) => {
    if (process.platform !== "win32") { try { process.kill(-pid, "SIGTERM"); } catch {} return resolve(); }
    execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, () => resolve());
  });
}

async function kill(id) {
  const e = live.get(id);
  if (!e) return;
  e.killed = true;
  await treeKill(e.pid);
  try { e.p.kill(); } catch {}
}

// Resolve only from absolute PATH entries, never the newly opened project directory.
function codexExe() {
  const names = process.platform === "win32" ? ["codex.exe", "codex.cmd"] : ["codex"];
  for (const dir of [...(process.env.PATH || "").split(path.delimiter), NPM]) {
    if (!path.isAbsolute(dir)) continue;
    for (const name of names) {
      const file = path.join(dir, name);
      if (fs.existsSync(file)) return file;
    }
  }
}

// spec: { kind: "codex"|"claude"|"shell"|"login", provider (login only), cwd, account, codexAccount, model, effort, sessionId, resume, continue, cols, rows }
async function start(id, spec, { userData, settings, hookSettings, send }) {
  if (live.has(id)) await kill(id);
  const codex = spec.kind === "codex" || (spec.kind === "login" && spec.provider === "codex"), provider = codex ? "codex" : "claude";
  const account = accounts.find(codex ? spec.codexAccount : spec.account, provider);
  const cwd = spec.cwd && fs.existsSync(spec.cwd) && fs.statSync(spec.cwd).isDirectory() ? spec.cwd : os.homedir();
  const env = { ...accounts.envFor(account, process.env, provider), TERM: "xterm-256color", COLORTERM: "truecolor", MONOLITH_PANE: id };
  let file, args = [], sessionId = null, note = "";

  if (spec.kind === "shell") {
    file = process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe") : process.env.SHELL || "bash";
  } else if (codex) {
    file = codexExe();
    if (!file) return { error: "Codex CLI was not found. Install it, then try again." };
    if (spec.kind === "login") args.push("login");
    else if (spec.continue) args.push("resume");
    if (spec.kind === "codex" && settings.codexFullAccess) args.push("--dangerously-bypass-approvals-and-sandbox");
  } else {
    file = claudeExe();
    if (!file) return { error: "Claude Code was not found. Install it, then try again." };
    if (spec.kind === "login") args.push("auth", "login");
    else {
      const resume = UUID.test(spec.resume || "") ? spec.resume : null;
      if (resume) try { const from = carryTranscript(account, resume); if (from) note = `Conversation copied from “${from}” to “${account.name}”.`; } catch (e) { note = `Could not copy the conversation: ${e.message}`; }
      if (resume && transcriptExists(account, resume)) { sessionId = resume; args.push("--resume", resume); }
      else if (spec.continue) args.push("--continue");
      else {
        if (resume) note = "That conversation was never saved (no message was sent), so this is a new one.";
        sessionId = crypto.randomUUID(); args.push("--session-id", sessionId);
      }
      if (MODELS.includes(spec.model) && spec.model) args.push("--model", spec.model);
      if (EFFORTS.includes(spec.effort) && spec.effort) args.push("--effort", spec.effort);
      if (settings.bypass) args.push("--dangerously-skip-permissions");
      const extra = { hooks: await hookSettings(id) };
      if (settings.matchColors) {
        const themes = path.join(account.dir, "themes");
        fs.mkdirSync(themes, { recursive: true });
        fs.writeFileSync(path.join(themes, "monolith.json"), JSON.stringify(THEME(USER_BG), null, 2));
        extra.theme = "custom:monolith";
      }
      const run = path.join(userData, "run");
      fs.mkdirSync(run, { recursive: true });
      const f = path.join(run, `${id}.json`);
      fs.writeFileSync(f, JSON.stringify(extra));
      args.push("--settings", f);
    }
  }
  // cmd removes the outer quotes. Preserve both a spaced shim path and a spaced settings path.
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(file)) {
    const command = [file, ...args].map(arg => '"' + arg + '"').join(" ");
    args = '/d /s /c "' + command + '"';
    file = "cmd.exe";
  }

  const history = sessionId && spec.resume ? findTranscript(account,sessionId) : null;
  const initial = history ? fileSize(history) : 0;
  let p;
  try { p = pty.spawn(file, args, { name: "xterm-256color", cols: spec.cols || 100, rows: spec.rows || 30, cwd, env }); }
  catch (e) { return { error: `Could not start ${path.basename(file)}: ${e.message}` }; }
  const entry = { p, pid: p.pid, killed: false, account, sessionId, initial, offset:initial, history, events:Promise.resolve(), kind: spec.kind };
  live.set(id, entry);
  p.onData((d) => {
    if (!entry.ready) {
      entry.ready = true;
      if (entry.pending && live.get(id) === entry) resize(id, ...entry.pending);
    }
    send("pty:data", id, d);
  });
  p.onExit(({ exitCode }) => {
    const current = live.get(id);
    if (current && current !== entry) return; // a late exit from the process this one replaced
    live.delete(id);
    send("pty:exit", id, exitCode, entry.killed);
  });
  return { id, pid: p.pid, sessionId, cwd, account: account.name, note, startedAt: Date.now() };
}

const write = (id, d) => live.get(id)?.p.write(d);
const resize = (id, c, r) => {
  const entry = live.get(id);
  if (!entry || entry.killed || c <= 1 || r <= 1) return;
  // node-pty queues early resizes outside our try/catch until its first data event.
  if (!entry.ready) { entry.pending = [c, r]; return; }
  try { entry.p.resize(c, r); } catch {}
};
const pids = () => [...live].map(([id, e]) => ({ id, pid: e.pid }));
// ConPTY can drop the Electron connection when many process trees close together, so stop two at a time.
async function killAll() {
  const entries = [...live.entries()];
  while (entries.length) await Promise.all(entries.splice(0, 2).map(([id, entry]) => (live.get(id) === entry ? kill(id) : undefined)));
}

function fileSize(file) {
  try { return fs.statSync(file).size; } catch { return 0; }
}

// Only use the account attached to the PTY and the session UUID from its
// authenticated hook. Never open a path supplied in an event or by the UI.
function agentEvent(pane,event,send) {
  const entry = live.get(pane);
  if (!entry || entry.kind !== "claude") return;
  const id = event.session;
  if (UUID.test(id) && id !== entry.sessionId) {
    entry.sessionId = id;
    entry.history = findTranscript(entry.account,id);
    entry.initial = entry.offset = entry.history ? fileSize(entry.history) : 0;
  }
  const read = id && id === entry.sessionId && ["PostToolUse","Stop"].includes(event.event);
  const file = read && (entry.history ||= findTranscript(entry.account,id));
  const end = file ? fileSize(file) : 0;
  entry.events = entry.events.then(async()=>{
    if (live.get(pane) !== entry || entry.killed) return;
    if (file && id === entry.sessionId && end > entry.offset) {
      try {
        const result = await require("./transcript").follow(file,entry.offset,end);
        if (id !== entry.sessionId || live.get(pane) !== entry) return;
        entry.offset = result.offset;
        event.replies = result.replies;
      } catch { /* The Stop payload and Live are still available. */ }
    }
    send("agent:event",pane,event);
  });
}

async function transcript(pane, id, cursor) {
  const entry = live.get(pane);
  if (!entry || entry.kind !== "claude" || !UUID.test(id) || entry.sessionId !== id) return null;
  const file = findTranscript(entry.account, id);
  return file ? require("./transcript").page(file, cursor || entry.initial) : null;
}

module.exports = { agentEvent, transcript, start, write, resize, kill, killAll, pids, claudeExe, codexExe, transcriptExists, carryTranscript, USER_BG };
