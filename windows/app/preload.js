// Gives the game (window.siftApp) access to real save files, its log files and Quit, and nothing else.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("siftApp", {
  read: (n) => ipcRenderer.sendSync("slot-read", n),
  write: (n, rec) => ipcRenderer.sendSync("slot-write", n, rec),
  remove: (n) => ipcRenderer.sendSync("slot-remove", n),
  openSavesFolder: () => ipcRenderer.sendSync("saves-folder"),
  appendLog: (name, text) => ipcRenderer.sendSync("log-append", name, text),
  openLogsFolder: () => ipcRenderer.sendSync("logs-folder"),
  saveText: (name, text) => ipcRenderer.sendSync("text-save", name, text),
  quit: () => ipcRenderer.send("quit"),
});
