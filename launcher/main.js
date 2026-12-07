import { app, BrowserWindow, ipcMain } from "electron";
import { fileURLToPath } from "node:url";
import { PROCESSEN, start, stop, stopAlles } from "./processen.js";

let venster = null;

function melding(id, soort, tekst) {
  venster?.webContents.send("melding", { id, soort, tekst, tijd: Date.now() });
}

function maakVenster() {
  venster = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: "#f4efe6",
    webPreferences: {
      preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
    },
  });
  venster.loadFile("index.html");
}

ipcMain.handle("processen", () =>
  Object.entries(PROCESSEN).map(([id, proces]) => ({
    id,
    naam: proces.naam,
    poort: proces.poort,
    kan: !proces.alleenWindows || process.platform === "win32",
  })),
);
ipcMain.on("start", (_, id) => start(id, melding));
ipcMain.on("stop", (_, id) => stop(id));

app.whenReady().then(maakVenster);
app.on("before-quit", stopAlles);
app.on("window-all-closed", () => app.quit());
