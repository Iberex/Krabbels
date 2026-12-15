// De usb-poort van de ESP32 zoeken en openen. Van Senne; Windows (COM-poort) kwam erbij.
// De ESP32 moet in de usb-poort zitten waarlangs WLED luistert (de "ingebouwde" usb, /dev/cu.usbmodem1101 of COM3).
import fs from "node:fs";
import { execSync } from "node:child_process";

const WINDOWS = process.platform === "win32";

export function zoekPoort() {
  if (process.env.LED_PORT) return process.env.LED_PORT;
  if (WINDOWS) return zoekPoortWindows();
  let alle = [];
  try { alle = fs.readdirSync("/dev").filter(f => f.startsWith("cu.usbmodem")); } catch {}
  // De ingebouwde usb heeft een kort nummer (usbmodem1101), de andere poort een lange code met letters.
  const juist = alle.find(f => /^cu\.usbmodem\d+$/.test(f)) ?? alle[0];
  return juist ? `/dev/${juist}` : null;
}

// Windows: de ingebouwde usb van de ESP32-S3 verschijnt als COM-poort van de usbser-driver (\Device\USBSER000 → COM3).
// Zet LED_PORT=COM5 als er meer dan één zo'n poort is.
function zoekPoortWindows() {
  try {
    const uit = execSync("reg query HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const rijen = uit.split(/\r?\n/).map(r => r.trim().split(/\s+/)).filter(d => d.length >= 3 && /^COM\d+$/i.test(d.at(-1)));
    const juist = rijen.find(d => /USBSER/i.test(d[0])) ?? rijen[0];
    return juist ? juist.at(-1) : null;
  } catch { return null; } // geen enkele COM-poort
}

// Geeft een file descriptor, of null.
export function openPoort(poort) {
  if (!poort) return null;
  try {
    if (WINDOWS) {
      // DTR en RTS uit: anders kan de ESP32-S3 herstarten. De baudrate negeert de ingebouwde usb.
      try { execSync(`mode ${poort}: baud=115200 parity=n data=8 stop=1 dtr=off rts=off`, { stdio: "ignore" }); } catch {}
      return fs.openSync(`\\\\.\\${poort}`, "r+");
    }
    const fd = fs.openSync(poort, fs.constants.O_RDWR | fs.constants.O_NOCTTY);
    execSync(`stty -f ${poort} 115200 raw -echo -hupcl clocal`);
    return fd;
  } catch { return null; }
}
