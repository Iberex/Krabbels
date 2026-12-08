const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("launcher", {
  processen: () => ipcRenderer.invoke("processen"),
  adressen: () => ipcRenderer.invoke("adressen"),
  start: (id) => ipcRenderer.send("start", id),
  stop: (id) => ipcRenderer.send("stop", id),
  open: (url) => ipcRenderer.send("open", url),
  spelVenster: () => ipcRenderer.send("spel-venster"),
  opMelding: (functie) =>
    ipcRenderer.on("melding", (_, melding) => functie(melding)),
});
