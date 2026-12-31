// Lets agents message each other: one loopback endpoint and key per agent, so a message always has a true sender.
const {bridge,tool,string}=require("./manager");
const tools=[
  tool("list_team","List the other open agents and how many messages are left. Use the returned id.",{}),
  tool("message","Send a message to another agent, only when your task needs it. It arrives when that agent is idle. After asking something end your turn: the answer comes as a new message. No thanks or small talk, every message costs the user money.",
    {id:string(),text:string(8000)})
];
const links=new Map();
// A late exit of a replaced process passes its own key and must not close the new link.
function close(id,key) {
  const link=links.get(id);
  if(!link || key && link.key!==key) return;
  link.close(); links.delete(id);
}
async function open(id,send) {
  close(id);
  const link=bridge(send,tools);
  links.set(id,link);
  const opened=await link.open(id);
  link.key=opened.key;
  return opened;
}
const reply=(ticket,value)=>{ for(const link of links.values()) link.reply(ticket,value); };
module.exports={open,close,reply,closeAll:()=>[...links.keys()].forEach(id=>close(id))};
