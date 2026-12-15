import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const WINDOWS = process.platform === "win32";
const GAME = fileURLToPath(new URL("../game", import.meta.url));
const FEMTO = fileURLToPath(new URL("../femto", import.meta.url));
const LEDSTRIP = fileURLToPath(new URL("../ledstrip", import.meta.url));
const VENV = fileURLToPath(new URL("../femto/.venv/Scripts/python.exe", import.meta.url));

export const PROCESSEN = {
  server: { naam: "Server", map: GAME, commando: "npm", args: ["run", "server"], poort: 3000 },
  spel: { naam: "Spel", map: GAME, commando: "npm", args: ["run", "dev"], poort: 5173 },
  femto: {
    naam: "Femto-brug",
    map: FEMTO,
    commando: existsSync(VENV) ? VENV : "python",
    args: ["brug.py"],
    poort: 8765,
    alleenWindows: true,
  },
  ledstrip: { naam: "Ledstrip", map: LEDSTRIP, commando: "node", args: ["server.mjs"], poort: 8090 },
  tests: { naam: "Tests", map: GAME, commando: "npm", args: ["test"] },
};

const lopend = new Map();

export function start(id, melding) {
  if (lopend.has(id)) return;
  const proces = PROCESSEN[id];
  const kind = spawn(proces.commando, proces.args, {
    cwd: proces.map,
    shell: WINDOWS,
    detached: !WINDOWS,
    env: { ...process.env, FORCE_COLOR: "0", PYTHONUNBUFFERED: "1" },
  });
  lopend.set(id, kind);
  melding(id, "status", "aan");

  kind.stdout.on("data", (data) => melding(id, "log", data.toString()));
  kind.stderr.on("data", (data) => melding(id, "fout", data.toString()));
  kind.on("error", (fout) => {
    lopend.delete(id);
    melding(id, "fout", fout.message);
    melding(id, "status", "mislukt");
  });
  kind.on("exit", (code) => {
    lopend.delete(id);
    if (kind.gestopt) melding(id, "status", "uit");
    else melding(id, "status", code === 0 ? "klaar" : "mislukt");
  });
}

export function stop(id) {
  const kind = lopend.get(id);
  if (!kind) return;
  kind.gestopt = true;
  if (WINDOWS) {
    spawn("taskkill", ["/pid", String(kind.pid), "/T", "/F"]);
    return;
  }
  try {
    process.kill(-kind.pid);
  } catch {
    lopend.delete(id);
  }
}

export function stopAlles() {
  [...lopend.keys()].forEach(stop);
}
