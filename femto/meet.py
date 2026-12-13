"""Meet een draaiende Femto-brug van buitenaf, zoals een game hem ziet.

Gebruik (met de brug al gestart, bv. door de launcher):
    .venv\\Scripts\\python.exe meet.py [seconden] [--pid PID]

Schrijft: berichten per seconde, tijd tussen berichten (p50/p95/max),
wat de brug zelf meldt (verwerkingstijd, leeftijd van het beeld, toestand),
CPU van het brugproces en GPU-gebruik (nvidia-smi).
"""

import ctypes
import json
import statistics
import subprocess
import sys
import threading
import time
from ctypes import wintypes

from websockets.sync.client import connect

ADRES = "ws://localhost:8765"


def cpu_seconden(pid):
    """Totale CPU-tijd (user + kernel) van een proces, of None."""
    kernel32 = ctypes.windll.kernel32
    handle = kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return None
    try:
        tijden = [wintypes.FILETIME() for _ in range(4)]
        if not kernel32.GetProcessTimes(handle, *[ctypes.byref(t) for t in tijden]):
            return None
        kern, user = tijden[2], tijden[3]
        return ((kern.dwHighDateTime << 32 | kern.dwLowDateTime) + (user.dwHighDateTime << 32 | user.dwLowDateTime)) / 1e7
    finally:
        kernel32.CloseHandle(handle)


def start_gpu_meting():
    try:
        return subprocess.Popen(
            ["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits", "-lms", "500"],
            stdout=subprocess.PIPE,
            stdin=subprocess.DEVNULL,
            text=True,
        )
    except OSError:
        return None


def lees_gpu(proces, uit):
    for regel in proces.stdout:
        try:
            uit.append(float(regel.strip()))
        except ValueError:
            pass


def kwantiel(waarden, q):
    if not waarden:
        return float("nan")
    waarden = sorted(waarden)
    return waarden[min(len(waarden) - 1, int(q * len(waarden)))]


def main():
    args = sys.argv[1:]
    pid = None
    if "--pid" in args:
        i = args.index("--pid")
        pid = int(args[i + 1])
        del args[i : i + 2]
    duur = float(args[0]) if args else 30.0

    gpu = []
    nvidia = start_gpu_meting()
    if nvidia:
        threading.Thread(target=lees_gpu, args=(nvidia, gpu), daemon=True).start()

    aankomst, verwerking, leeftijd, toestanden, spelers = [], [], [], {}, 0
    cpu_start = cpu_seconden(pid) if pid else None
    start = time.perf_counter()
    try:
        with connect(ADRES, open_timeout=5) as socket:
            while time.perf_counter() - start < duur:
                try:
                    tekst = socket.recv(timeout=1)
                except TimeoutError:
                    continue
                aankomst.append(time.perf_counter())
                bericht = json.loads(tekst)
                if "ms" in bericht:
                    verwerking.append(bericht["ms"])
                if "t" in bericht:
                    leeftijd.append(bericht["t"])
                toestand = bericht.get("toestand", "-")
                toestanden[toestand] = toestanden.get(toestand, 0) + 1
                spelers += any(bericht.get("spelers", []))
    finally:
        if nvidia:
            nvidia.kill()
            nvidia.wait()
    wand = time.perf_counter() - start
    cpu_eind = cpu_seconden(pid) if pid else None

    tussen = [(b - a) * 1000 for a, b in zip(aankomst, aankomst[1:])]
    print(f"duur {wand:.1f} s, {len(aankomst)} berichten = {len(aankomst) / wand:.1f}/s, met speler: {spelers}")
    if tussen:
        print(
            f"tussen berichten ms: p50 {statistics.median(tussen):.1f}  p95 {kwantiel(tussen, 0.95):.1f}  max {max(tussen):.1f}"
        )
    if verwerking:
        print(f"brug verwerking ms: p50 {statistics.median(verwerking):.1f}  p95 {kwantiel(verwerking, 0.95):.1f}")
    if leeftijd:
        print(f"beeld oud bij versturen ms: p50 {statistics.median(leeftijd):.1f}  p95 {kwantiel(leeftijd, 0.95):.1f}")
    print(f"toestanden: {toestanden}")
    if cpu_start is not None and cpu_eind is not None:
        print(f"brug CPU: {100 * (cpu_eind - cpu_start) / wand:.0f}% van 1 kern")
    if gpu:
        print(f"GPU: gemiddeld {statistics.mean(gpu):.0f}%  max {max(gpu):.0f}%")


if __name__ == "__main__":
    main()
