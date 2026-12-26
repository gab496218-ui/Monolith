// Loaded only by `npm run smoke`: keeps the test window out of sight so it never covers someone's work.
const { app } = require("electron");
app.on("browser-window-created", (_e, w) => { w.setOpacity(0); w.setSkipTaskbar(true); w.setIgnoreMouseEvents(true); w.setFocusable(false); w.blur(); });
