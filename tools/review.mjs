// Runs only against the sandbox home, with Chromium painting even when hidden.
import assert from "node:assert/strict";

export async function review({js,cdp,shot,until,sleep}) {
  const resize = (width,height) => cdp("Emulation.setDeviceMetricsOverride", { width,height,deviceScaleFactor:1,mobile:false });
  const focus = expr => js("((p,l)=>(" + expr + "))(app.focus, app.focus.chat.log)");
  const frames = () => js("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))");
  const gap = () => focus("Math.round(l.scrollHeight-l.scrollTop-l.clientHeight)");
  await resize(1320,820);
  await js("app.apply({defaultView:'chat',askNames:false,expandTools:false}); app.open([{...app.launchSpec('claude'),title:'Greeting',renamed:true}]); void 0");
  await until("review pane",()=>js("app.focus?.screenText().includes('Fake Claude')"));
  assert.ok(await focus("!!p.body.querySelector('.xterm-screen canvas') || p.webglFallback === true"),"WebGL never attempted");
  await sleep(350);
  await focus("(p.resizeCount=0,p.term.onResize(()=>p.resizeCount++),true)");
  for (let i=1; i<=10; i++) {
    await focus(`(p.comp.ta.value='Turn #${i}',p.submit())`);
    await until("reply "+i,()=>focus(`l.querySelectorAll('.reply').length===${i}`));
    await frames();
    assert.equal(await gap(),0,"hidden pixels after reply "+i);
    if (i===1) await shot("review-chat");
  }
  await sleep(180);
  assert.equal(await focus("p.resizeCount"),0,"terminal resizes during ten Chat turns");
  await resize(920,540);
  await frames();
  assert.equal(await gap(),0,"hidden pixels after resize");
  await resize(1320,820);
  await frames();
  const point = await focus("({x:l.getBoundingClientRect().x+35,y:l.getBoundingClientRect().y+65})");
  await cdp("Input.dispatchMouseEvent",{type:"mouseWheel",...point,deltaX:0,deltaY:-300});
  await until("scroll up",async()=>await gap()>100);
  await sleep(150);
  const top = await focus("l.scrollTop");
  await focus("p.chat.append(document.createElement('hr'))");
  await frames();
  assert.equal(await focus("l.scrollTop"),top,"scroll position while reading");

  await focus("(p.comp.ta.value='/model',p.submit())");
  await until("slash command",()=>focus("p.screenText().includes('Model menu')"));
  await focus("hex.write(p.uid,'Between tools\\r')");
  await until("tool transcript",()=>focus("l.textContent.includes('Final reply')"));
  assert.deepEqual(await focus("[...l.querySelectorAll('.mine .prose')].slice(10).map(n=>n.textContent)"),["Between tools"]);
  assert.deepEqual(await focus("[...l.querySelectorAll('.reply .prose')].slice(10).map(n=>n.textContent)"),["First observation","Second observation","Final reply"]);
  const sample = ["## Review","- [Docs](https://example.com/guide)","- **Safe**","  ```python","","    if ready:","        go()","","  ```","","Name | Value","--- | ---","A | 2","","<img onerror=bad> [Bad](javascript:bad)"].join("\n");
  const rendered = await js(`(()=>{
    const node=document.createElement("div");
    formatReply(node,${JSON.stringify(sample)});
    return [node.querySelector("h2")?.textContent,node.querySelectorAll("li").length,
      node.querySelector("td")?.textContent,node.querySelectorAll("a").length,node.querySelector("a")?.href,
      node.querySelector("pre code")?.textContent,!!node.querySelector("button"),!!node.querySelector("img")];
  })()`);
  assert.deepEqual(rendered,["Review",2,"A",1,"https://example.com/guide","    if ready:\n        go()",true,false]);
  await js("app.apply({askNames:true})");
  await js("openFromNotch('default');void 0");
  await frames();
  assert.equal(await js("!!document.querySelector('[data-agent-name]')"),false,"Notch blocked by naming");
  await until("Notch started",()=>js("app.focus.spec.title==='Claude '+app.panes.size && app.focus.spec.account===app.S.account && app.focus.screenText().includes('Fake Claude')"));
  await focus("(p.chat.live(false),p.comp.ta.focus(),p.term.onData(d=>{if(d==='\\x1b')p.receivedEscape=true}),true)");
  const escape = async () => {
    for (const type of ["keyDown","keyUp"]) await cdp("Input.dispatchKeyEvent",{type,key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
    await frames();
  };
  await escape();
  assert.ok(await focus("p.chat.visible && p.chat.expanded && p.body.contains(document.activeElement)"),"Esc left Chat or missed terminal focus");
  await escape();
  assert.ok(await focus("p.receivedEscape"),"second Esc not delivered to xterm");
  // Only the fake PTY receives a confirmation. Never send keys to the native probe.
  const resumeFake = () => js("app.resume(app.sessionList.find(s=>s.id.startsWith('00000003')))");
  await resumeFake();
  await until("offer remember",()=>js("!!app.focus.el.querySelector('.rememberTrust:not([hidden])')"));
  assert.equal(await js("app.state.resumeTrust.length"),0);
  await shot("resume-choice");
  await js("app.focus.el.querySelector('.rememberTrust').click();document.querySelector('.modal button[value=ok]').click()");
  await until("explicit fake confirmation",()=>js("app.focus.screenText().includes('Fake resume complete')"));
  await js("app.save()");
  assert.equal(await js("hex.init().then(info=>info.state.resumeTrust.length)"),1);
  await js("app.closePane(app.focus,false)");
  await resumeFake();
  await until("remembered selection on fake resume",()=>js("app.focus.screenText().includes('Fake resume complete')"));
  await sleep(300);
  assert.ok(await js("!app.focus.screenText().includes('Unexpected second input')"));
  await js("app.openSettings();$('#pages button:last-child').click();$('#forgetTrust').click()");
  await until("forgotten decisions",()=>js("hex.init().then(info=>info.state.resumeTrust.length===0)"));
  await js("$('#settings').close();app.closePane(app.focus,false)");
  await js("hex.killAll()");
  await until("review stopped",()=>js("[...app.panes.values()].every(p=>!p.alive)"));
  const left = crypto.randomUUID(), right = crypto.randomUUID();
  await js(`(async()=>{
    await app.apply({autoResume:true,askNames:true});
    clearTimeout(app.saveTimer);
    const spec = {...app.focus.spec,sessionId:null};
    const w = {id:'review',focus:'${left}',tree:Layout.preset(['${left}','${right}']),panes:{
      '${left}':{...spec,title:'Named'}, '${right}':{...spec,title:'~',renamed:false}}};
    await hex.saveState({active:w.id,workspaces:[w]});
  })()`);
  await cdp("Page.reload");
  await until("startup test",async()=>{try{return await js(`app.focus?.uid==='${left}'`)}catch{return false}});
  assert.equal(await js("!!document.querySelector('[data-agent-name]')"),false,"startup blocked by naming");
  await until("auto-resume both panes",()=>js(`['${left}','${right}'].every(id=>app.panes.get(id).screenText().includes('Fake Claude'))`));
  await js(`app.focusPane(app.panes.get('${right}'))`);
  await until("ask on focus",()=>js("!!document.querySelector('[data-agent-name]')"));
  await js("document.querySelector('dialog[open]').close()");
  await frames();
  assert.ok(await js("app.focus.alive && app.focus.spec.title==='~'"));

  await js("app.apply({askNames:false,classic:false}); app.renderSide()");
  const label = id => js(`document.querySelector('.agent[data-uid="${id}"] .astate')?.textContent`);
  const count = () => js("document.querySelector('.sidehead .warnline')?.textContent || ''");
  assert.equal(await label(left),"Ready");
  assert.equal(await count(),"","unused agent counted");
  await js(`hex.write('${left}','Turn #11\\r')`);
  await until("background reply",()=>js(`!!app.panes.get('${left}').chat.log.querySelector('.reply')`));
  await frames();
  assert.equal(await label(left),"Finished · New");
  assert.equal(await count(),"1 waiting for you");
  await js(`app.focusPane(app.panes.get('${left}')); app.renderSide()`);
  assert.equal(await label(left),"Finished");
  assert.equal(await count(),"");
  await js(`app.focusPane(app.panes.get('${right}'))`);
  await focus(String.raw`p.chat.begin('function a() {\n}')`);
  await sleep(250);
  await focus(String.raw`p.term.write('\x1b[H}\x1b[K\r\n')`);
  await sleep(260);
  assert.equal(await focus("p.term.buffer.active.getLine(0).translateToString(true)"),"}");
  assert.ok(await focus("[...p.marks.values()].every(m=>p.term.buffer.active.getLine(m.row)?.translateToString(true).trim()!=='}')"),"output brace marked as user");
  await focus(String.raw`p.term.write('\x1b[?1049h\x1b[H\x1b[48;2;22;32;15mhello\x1b[31m!\x1b[0m\r\n> prompt')`);
  await sleep(260);
  assert.ok(await focus("p.term.buffer.active.type==='alternate' && [0,1].every(row=>[...p.marks.values()].some(m=>m.row===row && m.color===app.S.userColor && (row || m.width===5)))"),"alternate screen user markers");
  await focus(String.raw`p.term.write('\x1b[?1049l')`);
}
