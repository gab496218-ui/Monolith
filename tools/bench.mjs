import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export async function benchmark({ child, js, root, sleep, until, cdp }) {
  const sample = async phase => {
    await sleep(2000);
    const roots = await js("[...app.panes.values()].map(p=>p.pid).join(',')");
    const script = fs.readFileSync(path.join(root,"tools","measure.ps1"),"utf8");
    const raw = JSON.parse(execFileSync("powershell.exe", ["-NoProfile","-Command", "& {\n" + script + "\n} $env:BENCH_ROOT $env:BENCH_AGENTS"], {
      encoding:"utf8", windowsHide:true, env:{...process.env,BENCH_ROOT:String(child.pid),BENCH_AGENTS:roots || "0"}
    }));
    if (raw.some(s=>s.ui<2 || (roots && s.agents<4))) throw Error("Missing benchmark processes");
    console.log(JSON.stringify({phase,raw}));
  };
  await sample("idle");
  await js("app.apply({askNames:false,defaultView:'chat'})");
  await js("app.open(Array(4).fill('claude').map((kind,i)=>({...app.launchSpec(kind),title:'Task '+i}))); void 0");
  await until("benchmark agents", () => js("app.panes.size===4 && [...app.panes.values()].every(p=>p.screenText().includes('Fake'))"));
  for (let i=1; i<=5; i++) {
    await js(`Promise.all([...app.panes.values()].map(p=>{p.comp.ta.value='Check the build and review the changes, step ${i}';return p.submit()}))`);
    await sleep(900);
  }
  await until("all replies", () => js("[...app.panes.values()].every(p=>p.screenText().includes('step 5'))"));
  await sample("four-chat");
  await js("[...app.panes.values()].forEach(p=>p.chat.show(false))");
  await sample("four-terminal");
  // Identical synthetic terminal traffic, after RAM sampling. TaskDuration
  // measures renderer main-thread work, not CPU for the whole machine.
  await cdp("Performance.enable");
  const metrics = async()=>Object.fromEntries((await cdp("Performance.getMetrics")).result.metrics.map(m=>[m.name,m.value]));
  const start = await metrics();
  await js(`(async()=>{
    for(let n=0;n<100;n++) {
      for(const p of app.panes.values()) p.term.write(("Output "+n+"  \\x1b[32mcheck passed\\x1b[0m\\r\\n").repeat(20));
      await new Promise(done=>setTimeout(done,40));
    }
  })()`);
  await sleep(300);
  const end = await metrics();
  const busy = 100*(end.TaskDuration-start.TaskDuration)/(end.Timestamp-start.Timestamp);
  console.log(JSON.stringify({rendererBusyPercent:+busy.toFixed(1),canvases:await js("document.querySelectorAll('.xterm-screen canvas').length")}));
  await js("hex.killAll()");
  await until("all four terminal exits",()=>js("[...app.panes.values()].every(p=>!p.alive && !p.pid)"));
  await sleep(800);
  if(!await js("app.ready && app.panes.size===4")) throw Error("UI did not survive shutdown");
  console.log("Four process exits and UI responsiveness verified");
}
