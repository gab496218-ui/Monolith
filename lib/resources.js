// The sidebar summary needs only host totals. Process trees are for the full System view.
const os = require("os");
const winhelper = require("./winhelper");

let lastCpu = null, lastProcs = new Map(), lastAt = 0;

function systemCpu() {
  const now = os.cpus().map((c) => c.times);
  const sum = (t) => t.user + t.nice + t.sys + t.irq + t.idle;
  let pct = null;
  if (lastCpu) {
    let busy = 0, total = 0;
    now.forEach((t, i) => { const a = lastCpu[i]; if (!a) return; total += sum(t) - sum(a); busy += sum(t) - sum(a) - (t.idle - a.idle); });
    pct = total > 0 ? (busy / total) * 100 : null;
  }
  lastCpu = now;
  return pct;
}

// Sum each pane's process tree. procs rows: [pid, ppid, workingSet, cpu100ns]
function trees(rows, roots, prev, ms, cores) {
  const kids = new Map();
  for (const r of rows) { if (!kids.has(r[1])) kids.set(r[1], []); kids.get(r[1]).push(r); }
  const byPid = new Map(rows.map((r) => [r[0], r]));
  const out = {};
  for (const { id, pid } of roots) {
    const seen = new Set(), stack = [byPid.get(pid)].filter(Boolean);
    let mem = 0, cpu = 0, count = 0, known = true;
    while (stack.length) {
      const r = stack.pop();
      if (seen.has(r[0])) continue;
      seen.add(r[0]); count++; mem += r[2];
      const before = prev.get(r[0]);
      if (before == null) known = false; else cpu += r[3] - before;
      stack.push(...(kids.get(r[0]) || []));
    }
    out[id] = { mem, count, cpu: known && ms > 0 ? (cpu / 1e4 / ms / cores) * 100 : null };
  }
  return out;
}

function summary() {
  return { cpu: systemCpu(), mem: { used: os.totalmem() - os.freemem(), total: os.totalmem() } };
}

async function sample(app, roots) {
  const cores = os.cpus().length;
  const metrics = app.getAppMetrics();
  const appMem = metrics.reduce((n, m) => n + (m.memory?.workingSetSize || 0) * 1024, 0);
  const appCpu = metrics.reduce((n, m) => n + (m.cpu?.percentCPUUsage || 0), 0) / cores;
  const res = { ...summary(), app: { mem: appMem, cpu: appCpu, count: metrics.length }, agents: {} };
  if (roots.length) {
    const r = await winhelper.send("procs");
    if (r.ok) {
      const now = Date.now();
      res.agents = trees(r.procs, roots, lastProcs, now - lastAt, cores);
      lastProcs = new Map(r.procs.map((p) => [p[0], p[3]])); lastAt = now;
    } else res.agentsError = r.error;
  }
  return res;
}

module.exports = { sample, summary, trees };
