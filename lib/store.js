// Small JSON files in the app's data folder. Writes go to a temp file first so a crash can't leave half a file.
const fs = require("fs");

function jsonFile(file, defaults) {
  let cache = null;
  const read = () => {
    if (cache) return cache;
    try { cache = { ...defaults, ...JSON.parse(fs.readFileSync(file, "utf8")) }; }
    catch (e) {
      if (e.code !== "ENOENT") console.error(`[store] ${file} unreadable, using defaults:`, e.message);
      cache = { ...defaults };
    }
    return cache;
  };
  const write = (obj) => {
    cache = obj;
    fs.writeFileSync(file + ".tmp", JSON.stringify(obj, null, 2));
    fs.renameSync(file + ".tmp", file);
  };
  return { read, write };
}

module.exports = { jsonFile };
