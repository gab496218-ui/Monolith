// Per-process Codex notify override. The helper receives Codex's JSON as argv,
// sends only the result to this pane's private endpoint and writes no transcript.
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const {randomUUID} = require("node:crypto");
const helper = `const e=JSON.parse(process.argv[3]);
if(e.type==="agent-turn-complete"){
  const req=require("node:http").request(process.argv[2],{method:"POST",timeout:2500});
  req.on("error",()=>{}).on("timeout",()=>req.destroy());
  req.end(JSON.stringify({turn:e["turn-id"],reply:e["last-assistant-message"]||""}));
}`;
async function listen(userData, onResult) {
  const node = process.platform === "win32" ? process.env.ProgramFiles && path.join(process.env.ProgramFiles,"nodejs","node.exe")
    : (process.env.PATH || "").split(":").filter(path.isAbsolute).map(d=>path.join(d,"node")).find(f=>fs.existsSync(f));
  if (node && !fs.existsSync(node)) return;
  if (!node) return;
  const script = path.join(userData,"run","codex-notify.cjs");
  if (/[%'!\r\n"]/.test(script+node)) return;
  fs.mkdirSync(path.dirname(script),{recursive:true});
  if (!fs.existsSync(script) || fs.readFileSync(script,"utf8")!==helper) fs.writeFileSync(script,helper);
  const route="/"+randomUUID(), seen=new Set();
  const server=http.createServer(async(req,res)=>{
    if (req.method!=="POST" || req.url!==route || req.headers.origin) return res.writeHead(403).end();
    try {
      let raw="";
      req.setEncoding("utf8");
      for await(const part of req){raw+=part;if(raw.length>1500000)return res.writeHead(413).end();}
      const {turn,reply}=JSON.parse(raw);
      if(typeof reply!=="string" || typeof turn!=="string" || !turn || turn.length>256) return res.writeHead(400).end();
      if(!seen.has(turn)){
        seen.add(turn);
        if(seen.size>256)seen.delete(seen.values().next().value);
        onResult(reply);
      }
      res.writeHead(204).end();
    } catch {res.writeHead(400).end();}
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  server.unref();
  const url="http://127.0.0.1:"+server.address().port+route;
  return {config:"notify=['"+node+"','"+script+"','"+url+"']", close(){server.close();server.closeAllConnections();}};
}
module.exports={listen};

