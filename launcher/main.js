import { app, BrowserWindow } from "electron";

let venster = null;

function maakVenster() {
  venster = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: "#f4efe6",
  });
  venster.loadFile("index.html");
}

app.whenReady().then(maakVenster);
app.on("window-all-closed", () => app.quit());
