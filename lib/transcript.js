// Read only the selected session. Byte cursors keep older messages available without loading
// a full project history or persisting another copy of the conversation.
const fs = require("node:fs/promises");

function messages(line) {
  let e;
  try { e = JSON.parse(line); } catch { return []; }
  if (e.isSidechain || !["assistant","user"].includes(e.type)) return [];
  if (e.isCompactSummary) return [{role:"compact"}];
  if (e.isMeta) return [];
  const blocks = e.message?.content, at = e.timestamp;
  function message(text) {
    if (!text.trim()) return [];
    if (e.type === "user" && /^\s*(?:<(?:command-|local-command-|system-reminder[ >]|task-notification[ >])|\[Request interrupted by user(?: for tool use)?\]\s*$)/i.test(text)) return [];
    return [{role:e.type, text, at}];
  }
  if (typeof blocks === "string") return message(blocks);
  if (!Array.isArray(blocks)) return [];
  return blocks.flatMap(b => {
    if (b?.type === "text" && typeof b.text === "string") return message(b.text);
    if (b?.type === "tool_use") return [{role:"tool", name:b.name || "Tool", text:JSON.stringify(b.input ?? {}, null, 2), at}];
    if (b?.type === "tool_result") {
      const text = Array.isArray(b.content) ? b.content.map(v => v.text ?? "[" + v.type + "]").join("\n") : String(b.content ?? "");
      return [{role:"tool", name:b.is_error ? "Tool error" : "Tool result", text, at}];
    }
    if (["image","document"].includes(b?.type)) return [{role:e.type, attachment:true, text:"[" + b.type + "]", at}];
    // No hidden reasoning, signatures, or raw binary attachments in the UI.
    return [];
  });
}

async function page(path, cursor) {
  const file = await fs.open(path, "r");
  try {
    const {size} = await file.stat();
    const end = Number.isSafeInteger(cursor) && cursor > 0 ? Math.min(cursor,size) : size;
    // Scan complete UTF-8 lines backwards. A cursor always points before the
    // oldest included record. Limit even tool-only or malformed histories.
    const floor = Math.max(0,end - 4 * 1024 * 1024);
    let position = end, count = 0, older = end, partial = Buffer.alloc(0);
    const records = [];
    while (position > floor && count < 20) {
      const length = Math.min(65536,position-floor);
      position -= length;
      const buf = Buffer.alloc(length);
      const {bytesRead} = await file.read(buf, 0, length, position);
      if (bytesRead !== length) throw Error("Transcript changed while reading");
      const data = Buffer.concat([buf,partial]);
      let limit = data.length;
      while (limit > 0 && count < 20) {
        const start = limit < 2 ? 0 : data.lastIndexOf(10,limit-2) + 1;
        if (!start && position) break;
        const items = messages(data.toString("utf8",start,limit));
        records.push(items);
        if (items.some(i=>!i.attachment && (i.role==="user" || i.role==="assistant"))) count++;
        limit = start;
        older = position + start;
      }
      partial = data.subarray(0,limit);
    }
    if (older === end && floor) {
      older = floor;
      records.push([{role:"tool",name:"Large record",text:"Over 4 MiB. See the original transcript."}]);
    }
    return {older,items:records.reverse().flat()};
  } finally { await file.close(); }
}
// Follow only complete new records. A partial UTF-8 line waits for the next hook.
async function follow(path,offset,end) {
  const file = await fs.open(path,"r");
  const replies = [];
  try {
    while (offset < end) {
      const buf = Buffer.alloc(Math.min(end-offset, 4*1024*1024));
      const {bytesRead} = await file.read(buf,0,buf.length,offset);
      const limit = buf.subarray(0,bytesRead).lastIndexOf(10)+1;
      if (!limit) {
        if (bytesRead < 4*1024*1024) break;
        // Skip oversized binary/tool records without holding the whole line.
        offset += bytesRead;
        continue;
      }
      for (const line of buf.toString("utf8",0,limit).split("\n")) {
        for (const item of messages(line)) {
          if (item.role === "assistant" && !item.attachment) replies.push(item);
        }
      }
      offset += limit;
    }
    return {offset,replies};
  } finally { await file.close(); }
}
module.exports = { page, messages, follow };
