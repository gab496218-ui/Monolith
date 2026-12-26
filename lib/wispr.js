// Reads Wispr Flow's own hands-free shortcut from its config, so the button follows the user's setting.
const fs = require("fs");
const path = require("path");

const MODIFIERS = new Set([16, 17, 18, 91, 92, 160, 161, 162, 163, 164, 165]);

function shortcut(appData = process.env.APPDATA || "") {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(appData, "Wispr Flow", "config.json"), "utf8"));
    const map = cfg?.prefs?.user?.shortcuts || {};
    const key = Object.keys(map).find((k) => map[k] === "popo");
    if (!key) return null;
    const vks = key.split("+").map(Number).filter((n) => n > 0 && n < 256);
    return vks.sort((a, b) => MODIFIERS.has(b) - MODIFIERS.has(a)); // modifiers go down first
  } catch { return null; }
}

module.exports = { shortcut };
