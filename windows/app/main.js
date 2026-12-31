// Sift & Shift desktop app: a thin window around game.html.
// - game.html is loaded from the folder next to the .exe when present, so an update is just a file swap;
//   otherwise the copy packaged inside the app is used.
// - Each save slot is a real file in the app-data folder (%APPDATA%\Sift & Shift\saves\slot1.json ...).
// - The game keeps running while the window is minimized or hidden.
// - Test logs and milestone save codes go in saves\slot1\Barbara\p14\ (Dec 9: one folder per slot, supervisor and promotion);
//   anything without a supervisor in its name stays where it was (logs in saves\logs, codes in saves).
const { app, BrowserWindow, ipcMain, Menu, powerSaveBlocker, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");

const savesDir = () => path.join(app.getPath("userData"), "saves");
const slotFile = (n) => path.join(savesDir(), `slot${Number(n)}.json`);

function gamePath() {
  const beside = path.join(path.dirname(app.getPath("exe")), "game.html");
  return fs.existsSync(beside) ? beside : path.join(__dirname, "game.html");
}

// save slots, answered synchronously so the game can save on close
ipcMain.on("slot-read", (e, n) => {
  try { e.returnValue = JSON.parse(fs.readFileSync(slotFile(n), "utf8")); } catch (err) { e.returnValue = null; }
});
ipcMain.on("slot-write", (e, n, rec) => {
  try {
    fs.mkdirSync(savesDir(), { recursive: true });
    const f = slotFile(n), tmp = f + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(rec));
    fs.renameSync(tmp, f);   // write-then-rename, so a crash mid-save never leaves a half-written slot
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
ipcMain.on("slot-remove", (e, n) => {
  try { fs.rmSync(slotFile(n), { force: true }); e.returnValue = true; } catch (err) { e.returnValue = false; }
});
ipcMain.on("saves-folder", (e) => { fs.mkdirSync(savesDir(), { recursive: true }); shell.openPath(savesDir()); e.returnValue = savesDir(); });
// Dec 9: slot1-Barbara-p14-2026-12-09.log and slot1-Barbara-p14-after-c95.txt live in saves\slot1\Barbara\p14
const routed = (name) => { const m = /^slot(\d+)-([A-Za-z0-9_]{1,24})-p(\d+)-/.exec(String(name)); return m ? path.join(savesDir(), "slot" + m[1], m[2], "p" + m[3]) : null; };
function sortOldFiles() {   // once at start: move files from the old flat folders into the new structure (never overwrites)
  for (const dir of [savesDir(), path.join(savesDir(), "logs")]) {
    let names = []; try { names = fs.readdirSync(dir); } catch (err) { continue; }
    for (const n of names) { const to = routed(n); if (!to || !/\.(log|txt)$/.test(n)) continue;
      try { fs.mkdirSync(to, { recursive: true }); const dest = path.join(to, n); if (!fs.existsSync(dest)) fs.renameSync(path.join(dir, n), dest); } catch (err) {} }
  }
}
// v8: daily log files (saves\logs\slot1-2026-11-17.log), appended to as the game plays
const logsDir = () => path.join(savesDir(), "logs");
ipcMain.on("log-append", (e, name, text) => {
  try {
    if (!/^slot\d+-(?:[A-Za-z0-9_]{1,24}-p\d+-)?\d{4}-\d{2}-\d{2}\.log$/.test(String(name))) throw new Error("bad name");   // Nov 19: slot1-James-p6-2026-11-19.log (or the old slot1-2026-11-19.log)
    const dir = routed(name) || logsDir(); fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, name), String(text));
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
ipcMain.on("logs-folder", (e) => { fs.mkdirSync(savesDir(), { recursive: true }); shell.openPath(savesDir()); e.returnValue = savesDir(); });   // Dec 9: logs now sit with their supervisor
// milestone save codes as text files in the saves folder (slot1-after-c40.txt)
ipcMain.on("text-save", (e, name, text) => {
  try {
    if (!/^[\w.-]+\.txt$/.test(String(name))) throw new Error("bad name");
    const dir = routed(name) || savesDir(); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), String(text));
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
// Dec 23 (James): log files for finished days are gzip-compressed (slot1-...-2026-12-22.log -> .log.gz), about a ninth of the size.
// A day written to again after it was compressed gets a second gzip part on the end, which every gzip reader takes as one file.
function gzipOldLogs() {
  const today = (() => { const d = new Date(), t = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}`; })();
  const walk = (dir) => { let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (err) { return; }
    for (const ent of ents) { const f = path.join(dir, ent.name);
      if (ent.isDirectory()) { walk(f); continue; }
      const m = /(\d{4}-\d{2}-\d{2})\.log$/.exec(ent.name); if (!m || m[1] >= today) continue;
      try { const z = zlib.gzipSync(fs.readFileSync(f)); fs.appendFileSync(f + ".gz", z); fs.rmSync(f); } catch (err) {} } };
  walk(savesDir());
}
ipcMain.on("quit", () => app.quit());

// Dec 31 (James): open maximized by default; if the window was left as a normal window, reopen it at that size
const winFile = () => path.join(app.getPath("userData"), "window.json");
function readWin() { try { return JSON.parse(fs.readFileSync(winFile(), "utf8")); } catch (err) { return null; } }
function createWindow() {
  const last = readWin(), b = last && last.bounds;
  const win = new BrowserWindow({
    width: b ? b.width : 1500, height: b ? b.height : 950, x: b ? b.x : undefined, y: b ? b.y : undefined, minWidth: 900, minHeight: 600,
    show: false,
    backgroundColor: "#14171c",
    title: "Sift & Shift",
    icon: path.join(__dirname, "icon.ico"),   // Dec 1: the Meaner Gleaner (the .exe carries it too)
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,   // keep running while minimized
    },
  });
  win.once("ready-to-show", () => { if (!last || last.maximized !== false) win.maximize(); win.show(); });
  win.on("close", () => { try { fs.writeFileSync(winFile(), JSON.stringify({ maximized: win.isMaximized() || win.isFullScreen(), bounds: win.getNormalBounds() })); } catch (err) {} });
  win.loadFile(gamePath());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
}

app.whenReady().then(() => {
  try { sortOldFiles(); } catch (err) {}
  try { gzipOldLogs(); } catch (err) {}
  setInterval(() => { try { gzipOldLogs(); } catch (err) {} }, 3600000);
  Menu.setApplicationMenu(null);
  powerSaveBlocker.start("prevent-app-suspension");   // don't let Windows suspend the game during long runs
  createWindow();
});
app.on("window-all-closed", () => app.quit());
