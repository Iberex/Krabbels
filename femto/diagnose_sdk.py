"""Zoekt uit bij welke stap de Femto-SDK foutmeldingen geeft.

Start de brug NIET tegelijk: de camera kan maar door een programma open staan.
    .venv\\Scripts\\python.exe diagnose_sdk.py [kleur]

Schrijft een stap-markering voor elke SDK-aanroep (naar stderr, net als de SDK zelf)
en zet het Orbbec-logbestand op debug in de map sdk-log/ naast dit script.
"""

import ctypes
import os
import sys
import time

import pykinect_azure as pykinect
from pykinect_azure.k4a import _k4a

from gedeeld import FEMTO_MAP

MAP = os.path.dirname(os.path.abspath(__file__))
LOG_MAP = os.path.join(MAP, "sdk-log")


def stap(tekst):
    print(f"\n===== {tekst} =====", file=sys.stderr, flush=True)


def orbbec_log_aan():
    ob = ctypes.CDLL(os.path.join(FEMTO_MAP, "OrbbecSDK.dll"))
    fout = ctypes.c_void_p()
    os.makedirs(LOG_MAP, exist_ok=True)
    ob.ob_set_logger_to_file(0, LOG_MAP.encode(), ctypes.byref(fout))  # 0 = debug
    return ob


def main():
    kleur = "kleur" in sys.argv[1:]
    os.environ["PATH"] = FEMTO_MAP + os.pathsep + os.environ["PATH"]
    os.add_dll_directory(FEMTO_MAP)

    stap("OrbbecSDK-log naar bestand")
    orbbec_log_aan()

    stap("bibliotheken laden")
    pykinect.initialize_libraries(
        module_k4a_path=os.path.join(FEMTO_MAP, "k4a.dll"),
        module_k4abt_path=os.path.join(FEMTO_MAP, "k4abt.dll"),
        track_body=True,
    )

    stap("k4a_device_open")
    device = pykinect.k4a.Device(0)
    versie = _k4a.k4a_hardware_version_t()
    _k4a.k4a_device_get_version(device.handle(), ctypes.byref(versie))
    print(
        f"firmware rgb {versie.rgb.major}.{versie.rgb.minor}.{versie.rgb.iteration}, "
        f"depth {versie.depth.major}.{versie.depth.minor}.{versie.depth.iteration}, "
        f"serienummer {device.get_serialnum()}",
        file=sys.stderr,
        flush=True,
    )

    config = pykinect.default_configuration
    config.color_resolution = pykinect.K4A_COLOR_RESOLUTION_720P if kleur else pykinect.K4A_COLOR_RESOLUTION_OFF
    config.depth_mode = pykinect.K4A_DEPTH_MODE_NFOV_UNBINNED
    config.camera_fps = pykinect.K4A_FRAMES_PER_SECOND_30
    print(f"config: {config}", file=sys.stderr, flush=True)

    stap("k4a_device_get_calibration")
    calibratie = device.get_calibration(config.depth_mode, pykinect.K4A_COLOR_RESOLUTION_720P)

    stap("k4a_device_start_cameras")
    device.start_cameras(config)

    stap("eerste beelden")
    for _ in range(30):
        device.get_capture(1000)

    stap("k4abt_tracker_create")
    tracker = pykinect.k4abt.Tracker(calibratie, pykinect.K4ABT_DEFAULT_MODEL)

    stap("tracker draait 2 s")
    einde = time.time() + 2
    while time.time() < einde:
        capture = device.update()
        tracker.update(capture)

    stap("stop_cameras")
    device.stop_cameras()
    stap("start_cameras opnieuw (zoals zet_kleur)")
    device.start_cameras(config)
    device.get_capture(1000)

    stap("afsluiten")
    tracker.shutdown()
    tracker.destroy()
    device.stop_cameras()
    device.close()
    stap("klaar")


if __name__ == "__main__":
    main()
