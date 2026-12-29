// Shared by the settings validator and the Claude terminal editor.
// Keep the custom palette separate from the workspace theme and the 1.1 colours.
const TerminalColors = (() => {
  const colors = {
    foreground: "#ece9e0", cursor: "#fab283",
    black: "#202329", red: "#ed8089", green: "#83d998", yellow: "#eac47d",
    blue: "#89baff", magenta: "#c19af3", cyan: "#76d5de", white: "#cfcdc8",
    brightBlack: "#94989e", brightRed: "#ff9e97", brightGreen: "#a7efb9", brightYellow: "#ffdc97",
    brightBlue: "#aed5ff", brightMagenta: "#dfbaff", brightCyan: "#96eded", brightWhite: "#ffffff"
  };
  const keys = Object.keys(colors);
  const field = key => "claude_" + key;
  const defaults = Object.fromEntries(keys.map(k => [field(k), colors[k]]));
  function validate(s) {
    if (!["native", "legacy", "custom"].includes(s.claudeTerminal)) s.claudeTerminal = "native";
    for (const [name, value] of Object.entries(defaults)) {
      if (typeof s[name] !== "string" || !/^#[0-9a-f]{6}$/i.test(s[name])) s[name] = value;
    }
    return s;
  }
  const palette = s => Object.fromEntries(keys.map(k => [k, s[field(k)]]));
  return { keys, field, defaults, palette, validate };
})();
if (typeof module !== "undefined") module.exports = TerminalColors;
