// Emulate a TUI's bracketed paste buffer, including split PTY chunks.
module.exports = function input(interrupt){
  const stream=new (require("node:stream").PassThrough)();
  stream.setRawMode=flag=>process.stdin.setRawMode(flag);
  stream.isTTY=true;
  let buffer="",pasting=false,body="";
  const open="\x1b[200~",close="\x1b[201~";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data",data=>{
    if(!pasting && data==="\x1b"){interrupt();return;}
    buffer+=data;
    while(buffer){
      const boundary=pasting?close:open;
      const at=buffer.indexOf(boundary);
      if(at<0){
        if(pasting || /\x1b(?:\[(?:2(?:0[01]?)?)?)?$/.test(buffer))return;
        stream.write(buffer);buffer="";return;
      }
      if(pasting){
        body=buffer.slice(0,at).replace(/\r\n?/g,"\n");
        stream.write("[Paste]");
      }else if(at)stream.write(buffer.slice(0,at));
      buffer=buffer.slice(at+boundary.length);pasting=!pasting;
    }
  });
  const rl=require("node:readline").createInterface({input:stream,output:process.stdout,terminal:true,prompt:"> "});
  rl.expand=raw=>{
    if(!raw.includes("[Paste]"))return raw;
    const text=raw.replace("[Paste]",()=>body);body="";
    process.stdout.write(text+"\r\n");
    return text;
  };
  process.stdout.write("\x1b[?2004h");
  return rl;
};
