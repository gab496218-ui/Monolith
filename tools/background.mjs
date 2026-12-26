import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

// Synthetic image. The VP8 fixture is the same canvas with a moving rectangle.
// Hidden windows can yield an empty recording, so reuse a known-good encoding.
function landscape() {
  const canvas = document.createElement("canvas");
  canvas.width = 1056;
  canvas.height = 656;
  const c = canvas.getContext("2d");
  const sky = c.createLinearGradient(0,0,0,656);
  ["#16375b","#5088a4","#fdbd84","#78475a"].forEach((color,i)=>sky.addColorStop(i/3,color));
  c.fillStyle=sky;
  c.fillRect(0,0,1056,656);
  c.fillStyle="#ffe7bc";
  c.beginPath(); c.arc(736,291,53,0,2*Math.PI); c.fill();
  for (let i=0;i<4;i++) {
    c.fillStyle=["#6d687a","#455974","#27405b","#122e45"][i];
    c.beginPath(); c.moveTo(0,656);
    for(let x=0;x<=1056;x++) c.lineTo(x,370+i*80+54*Math.sin(x/151+i*2)+22*Math.sin(x/63+i*7)+7*Math.sin(x/17));
    c.lineTo(1056,656); c.fill();
  }
  return canvas.toDataURL();
}

export async function testBackground({js,cdp,shot,until,box}) {
  const files = [path.join(box,"Sunset #1.png"),path.join(box,"Video #1.webm")];
  const png = await js("("+landscape.toString()+")()");
  fs.writeFileSync(files[0],Buffer.from(png.split(",")[1],"base64"));
  fs.copyFileSync(new URL("./fixtures/landscape.webm",import.meta.url),files[1]);
  await js(`app.apply({video:${JSON.stringify(files[1])},videoOn:true,backgroundImage:${JSON.stringify(files[0])}})`);
  await until("legacy video playing",()=>js("!$('#bgvideo').paused && $('#bgvideo').currentTime>0"));
  await js("app.openSettings(); $('[data-source=image]').closest('form').querySelectorAll('#pages button')[2].click(); $('[data-source=image]').click()");
  await until("image decoded",()=>js("$('#bgimage').naturalWidth>0 && !$('#bgvideo').hasAttribute('src') && $('#bgvideo').paused"));
  const set = async (brightness,blur,clear) => js(`[['#brightness',${brightness}],['[name=videoBlur]',${blur}],['[name=terminalTransparency]',${clear}]].forEach(([s,v])=>{$(s).value=v; $(s).dispatchEvent(new Event('input',{bubbles:true}))}); $('#brightness').dispatchEvent(new Event('change',{bubbles:true}))`);
  await set(64,3,86);
  await shot("background-settings");
  await js("$('#settings').close()");
  await until("saved background",()=>js("hex.init().then(i=>i.settings.backgroundType==='image' && i.settings.videoDim===36 && i.settings.videoBlur===3 && i.settings.terminalTransparency===86)"));
  await shot("background-terminals");
  // Sample a blank point inside each actual xterm screen, past the initial lines.
  const pixels = async () => {
    const png=(await cdp("Page.captureScreenshot")).result.data;
    return js(`(async()=>{
      const im=new Image(); im.src='data:image/png;base64,${png}'; await im.decode();
      const canvas=document.createElement('canvas'); canvas.width=im.width;canvas.height=im.height;
      const ctx=canvas.getContext('2d'); ctx.drawImage(im,0,0);
      return [...app.active.el.querySelectorAll('.xterm-screen')].map(el=>{
        const b=el.getBoundingClientRect();
        return Math.max(...ctx.getImageData(b.x+b.width*.4,b.y+b.height*.41,1,1).data.slice(0,3));
      });
    })()`);
  };
  const clear=await pixels();
  assert.ok(clear.length===2 && clear.every(n=>n>50),"wallpaper blocked in mixed terminals "+clear);
  await js("app.apply({terminalTransparency:0})");
  assert.ok((await pixels()).every(n=>n<20),"terminal shade missing");
  await js("app.chooseBackground('video')");
  await until("switch back to video",()=>js("!$('#bgvideo').paused && $('#bgvideo').currentTime>0 && !$('#bgimage').hasAttribute('src')"));
  await js("app.apply({terminalTransparency:100,videoBlur:0,videoDim:42})");
  await shot("background-video");
  assert.ok((await pixels()).every(n=>n>45),"video blocked");
  await js("app.chooseBackground('landscape')");
  await until("landscape loaded",()=>js("$('#bgimage').naturalWidth===1440 && $('#bgvideo').paused"));
  await js("app.apply({surfaceTransparency:100,videoDim:65,videoBlur:0})");
  const surfaceAlpha = () => js(`['#bar','#side','.focus .phead','.focus .pcomp','.focus .box','.focus .viewport'].map(s=>getComputedStyle($(s)).backgroundColor)`);
  await until("transparent interface after transitions",async()=>(await surfaceAlpha()).every(c=>c.endsWith(", 0)") || c.endsWith("/ 0)")));
  await js("app.apply({surfaceTransparency:0})");
  await until("solid interface with no separate title bar",async()=>{
    const [bar,...fills]=await surfaceAlpha();
    return bar==="rgba(0, 0, 0, 0)" && fills.slice(0,-1).every(c=>!c.includes('/')&&!c.includes('rgba'));
  });
  await js("app.apply({surfaceTransparency:76})");
  await shot("studio-landscape");
  assert.ok(await js("hex.init().then(i=>i.settings.surfaceTransparency===76 && i.settings.backgroundType==='landscape' && !!i.settings.backgroundImage && !!i.settings.video)"));
  await js("app.chooseBackground('off')");
  assert.ok(await js("!document.body.classList.contains('has-background') && $('#bgvideo').paused && app.S.video && !!app.S.backgroundImage"));
}
