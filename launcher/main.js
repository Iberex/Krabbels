import { app, BrowserWindow, ipcMain, screen, shell } from "electron";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { PROCESSEN, start, stop, stopAlles } from "./processen.js";

const SPEL = "http://localhost:5173";

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
const ICOON = fileURLToPath(new URL("./icon.png", import.meta.url));

let venster = null;
let spelVenster = null;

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
    icon: ICOON,
    webPreferences: {
      preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
    },
  });
  venster.loadFile("index.html");
}

function openSpel() {
  if (spelVenster && !spelVenster.isDestroyed()) {
    spelVenster.focus();
    return;
  }
  const hoofd = screen.getPrimaryDisplay();
  const scherm =
    screen.getAllDisplays().find((s) => s.id !== hoofd.id) ?? hoofd;
  spelVenster = new BrowserWindow({
    x: scherm.bounds.x,
    y: scherm.bounds.y,
    fullscreen: true,
    backgroundColor: "#222222",
  });
  spelVenster.loadURL(SPEL);
}

const HOTSPOT = "192.168.137.1"; // vast adres van de mobiele hotspot in Windows

function adressen() {
  const alle = Object.values(networkInterfaces())
    .flat()
    .filter((adres) => adres.family === "IPv4" && !adres.internal)
    .map((adres) => adres.address)
    // 169.254.x.x = een adapter zonder netwerk (bv. Bluetooth): daar kan geen iPad bij.
    .filter((adres) => !adres.startsWith("169.254."));
  // Staat de hotspot aan, dan zitten de iPads daarop en niet op het andere netwerk.
  return alle.includes(HOTSPOT) ? [HOTSPOT] : alle;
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
ipcMain.handle("adressen", adressen);
ipcMain.on("open", (_, url) => shell.openExternal(url));
ipcMain.on("spel-venster", openSpel);

app.whenReady().then(() => {
  app.dock?.setIcon(ICOON);
  maakVenster();
});
app.on("before-quit", stopAlles);
app.on("window-all-closed", () => app.quit());
