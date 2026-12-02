// Sift & Shift desktop app: a thin window around game.html.
// - game.html is loaded from the folder next to the .exe when present, so an update is just a file swap;
//   otherwise the copy packaged inside the app is used.
// - Each save slot is a real file in the app-data folder (%APPDATA%\Sift & Shift\saves\slot1.json ...).
// - The game keeps running while the window is minimized or hidden.
// - Test logs are written one file per slot per day in saves\logs (v8).
const { app, BrowserWindow, ipcMain, Menu, powerSaveBlocker, shell } = require("electron");
const path = require("path");
const fs = require("fs");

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
// v8: daily log files (saves\logs\slot1-2026-11-17.log), appended to as the game plays
const logsDir = () => path.join(savesDir(), "logs");
ipcMain.on("log-append", (e, name, text) => {
  try {
    if (!/^slot\d+-(?:[A-Za-z0-9_]{1,24}-p\d+-)?\d{4}-\d{2}-\d{2}\.log$/.test(String(name))) throw new Error("bad name");   // Nov 19: slot1-James-p6-2026-11-19.log (or the old slot1-2026-11-19.log)
    fs.mkdirSync(logsDir(), { recursive: true });
    fs.appendFileSync(path.join(logsDir(), name), String(text));
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
ipcMain.on("logs-folder", (e) => { fs.mkdirSync(logsDir(), { recursive: true }); shell.openPath(logsDir()); e.returnValue = logsDir(); });
// milestone save codes as text files in the saves folder (slot1-after-c40.txt)
ipcMain.on("text-save", (e, name, text) => {
  try {
    if (!/^[\w.-]+\.txt$/.test(String(name))) throw new Error("bad name");
    fs.mkdirSync(savesDir(), { recursive: true });
    fs.writeFileSync(path.join(savesDir(), name), String(text));
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});
ipcMain.on("quit", () => app.quit());

function createWindow() {
  const win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 900, minHeight: 600,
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
  win.loadFile(gamePath());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  powerSaveBlocker.start("prevent-app-suspension");   // don't let Windows suspend the game during long runs
  createWindow();
});
app.on("window-all-closed", () => app.quit());
