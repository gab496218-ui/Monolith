// Claude has no HTTP hook for workspace trust. Match only the complete
// startup dialog. Any change of wording, scope or selection fails closed.
function readTrustChoice(lines, account, cwd) {
  const text = lines.map(s=>s.trim()).filter(Boolean);
  if (!/^─+$/.test(text.shift() || "")) return null;
  const question = text.shift(), root = text.shift();
  const folder = question === "Trust this folder?";
  const combined = question === "Trust this repository and your home folder?";
  if (!folder && !combined && question !== "Trust this repository?") return null;
  const yes = folder ? "Yes, I trust this folder" : combined
    ? "Yes, I trust this repository and my home folder" : "Yes, I trust this repository";
  const note = text.length === 5 ? text.shift() : "";
  if (!root || !/^(?:[a-z]:[\\/]|\/(?!.*\\))/i.test(root) || /[<>|…]/.test(root)) return null;
  const samePath = (a,b) => a.replaceAll("\\","/") === b.replaceAll("\\","/");
  if (note.startsWith("Opened from ")) {
    if (!samePath(note.slice(12),cwd) || !cwd.replaceAll("\\","/").startsWith(root.replaceAll("\\","/")+"/")) return null;
  } else if (!samePath(root,cwd) || (note && note !== "This is your home folder, so Yes lasts for this session only.")) return null;
  if (text.length !== 4 || text[0] !== "Files here can run code without asking. Learn more: https://code.claude.com/docs/en/permissions" ||
      text[3] !== "enter to confirm · esc to cancel") return null;
  const selected = text[1] === "No, exit" && text[2] === "❯ "+yes;
  if (!selected && !(text[1] === "❯ No, exit" && text[2] === yes)) return null;
  return {selected, root, combined, key:JSON.stringify([account,cwd,question,root,note])};
}

class ResumeTrust {
  constructor(pane) {
    this.pane = pane;
    this.pid = pane.pid;
    this.button = h("button",{type:"button",className:"rememberTrust",hidden:true,
      textContent:"Trust and remember on Resume…",onclick:()=>this.remember()});
    pane.el.querySelector(".viewport").append(this.button);
    this.listener = pane.term.onWriteParsed(()=>this.schedule());
    this.cancelInput = e => { if (e.target !== this.button) this.dispose(); };
    for (const name of ["pointerdown","keydown","paste","drop"]) pane.el.addEventListener(name,this.cancelInput,true);
    this.expiry = setTimeout(()=>this.dispose(),20000);
    this.schedule();
  }
  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(()=>this.check(),100);
  }
  read() {
    const p = this.pane;
    if (this.closed || p.state !== "waiting" || p.spec.kind !== "claude" || p.pid !== this.pid) return null;
    const b = p.term.buffer.active, lines = [];
    for (let i=b.baseY; i<b.length; i++) {
      const line = b.getLine(i);
      if (line.isWrapped && lines.length) lines[lines.length-1] += line.translateToString(true);
      else lines.push(line.translateToString(true));
    }
    return readTrustChoice(lines,p.spec.account,p.spec.cwd);
  }
  check() {
    const choice = this.read();
    if (!choice) {
      if (this.pane.state === "starting") return;
      if (this.key || this.pane.term.buffer.active.cursorY > 0) this.dispose();
      return;
    }
    if (this.key && choice.key !== this.key) return this.dispose();
    this.key = choice.key;
    if (!this.pane.app.state.resumeTrust.includes(choice.key)) {
      if (this.moving) return this.dispose();
      clearTimeout(this.expiry);
      this.button.hidden = false;
      return;
    }
    // Never send Enter until a separate redraw confirms the exact Yes row.
    if (choice.selected) {
      this.dispose();
      hex.write(this.pane.uid,"\r");
    } else if (!this.moving) {
      this.moving = true;
      this.button.hidden = true;
      clearTimeout(this.expiry);
      this.expiry = setTimeout(()=>this.dispose(),2000);
      hex.write(this.pane.uid,"\x1b[B");
    }
  }
  async remember() {
    const first = this.read();
    if (!first) return this.dispose();
    const {app,spec} = this.pane;
    const scope = first.combined ? first.root + " and your home folder" : first.root;
    if (!await app.confirm("Remember Claude trust?", "Trust " + scope + " now and when you manually resume in " +
      spec.cwd + " on " + spec.account + "? Files here can run code without asking. Forget this in Settings → Behaviour.", "Trust and remember",true)) return;
    if (this.read()?.key !== first.key) return this.dispose();
    if (!app.state.resumeTrust.includes(first.key)) app.state.resumeTrust.push(first.key);
    app.changed();
    this.check();
  }
  dispose() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    clearTimeout(this.expiry);
    this.listener.dispose();
    this.button.remove();
    for (const name of ["pointerdown","keydown","paste","drop"]) this.pane.el.removeEventListener(name,this.cancelInput,true);
    this.pane.resumeTrust = null;
  }
}

if (typeof module !== "undefined") module.exports = {readTrustChoice};
