import errno
import json
import queue
import sys
import threading
import time

import cv2
import numpy as np
import pykinect_azure as pykinect
from websockets.exceptions import ConnectionClosed
from websockets.sync.server import serve

import gedeeld
from gedeeld import (
    MAX_SPELERS,
    alle_mensen,
    maak_masker,
    plaatsen,
    speler_in_beeld,
    start_femto,
    werk_plaatsen_bij,
    zet_kleur,
)
from diagnose import Status, kalibratie_tekst
from voorbeeld import maak_kleurbeeld

POORT = 8765
SPIEGEL = True
VOORBEELD_FPS = 8

GEWRICHTEN = {
    "hoofd": pykinect.K4ABT_JOINT_HEAD,
    "nek": pykinect.K4ABT_JOINT_NECK,
    "borst": pykinect.K4ABT_JOINT_SPINE_CHEST,
    "bekken": pykinect.K4ABT_JOINT_PELVIS,
    "schouder_links": pykinect.K4ABT_JOINT_SHOULDER_LEFT,
    "schouder_rechts": pykinect.K4ABT_JOINT_SHOULDER_RIGHT,
    "pols_links": pykinect.K4ABT_JOINT_WRIST_LEFT,
    "pols_rechts": pykinect.K4ABT_JOINT_WRIST_RIGHT,
    "elleboog_links": pykinect.K4ABT_JOINT_ELBOW_LEFT,
    "elleboog_rechts": pykinect.K4ABT_JOINT_ELBOW_RIGHT,
    "heup_links": pykinect.K4ABT_JOINT_HIP_LEFT,
    "heup_rechts": pykinect.K4ABT_JOINT_HIP_RIGHT,
    "knie_links": pykinect.K4ABT_JOINT_KNEE_LEFT,
    "knie_rechts": pykinect.K4ABT_JOINT_KNEE_RIGHT,
    "enkel_links": pykinect.K4ABT_JOINT_ANKLE_LEFT,
    "enkel_rechts": pykinect.K4ABT_JOINT_ANKLE_RIGHT,
}


verbindingen = set()
volgers = set()
opdrachten = queue.Queue()


def lees_opdracht(websocket, tekst):
    try:
        bericht = json.loads(tekst)
    except ValueError:
        return
    if not isinstance(bericht, dict) or bericht.get("type") != "kalibratie":
        return
    if bericht.get("actie") == "volg":
        volgers.add(websocket)
        print("Verbinding is de kalibratie van de launcher (krijgt camerabeeld, geen skelet)")
    else:
        opdrachten.put(bericht)


def nieuwe_verbinding(websocket):
    verbindingen.add(websocket)
    print(f"Verbinding open ({len(verbindingen)} open)")
    try:
        for tekst in websocket:
            lees_opdracht(websocket, tekst)
    except ConnectionClosed:
        pass
    finally:
        verbindingen.discard(websocket)
        volgers.discard(websocket)
        print(f"Verbinding gesloten ({len(verbindingen)} open)")


def stuur(websockets, tekst):
    for websocket in list(websockets):
        try:
            websocket.send(tekst)
        except ConnectionClosed:
            verbindingen.discard(websocket)
            volgers.discard(websocket)


def stuur_naar_iedereen(tekst):
    stuur(verbindingen - volgers, tekst)


def meld(tekst, soort="info"):
    print(tekst)
    stuur(volgers, json.dumps({"type": "kalibratie-melding", "tekst": tekst, "soort": soort}))


try:
    server = serve(nieuwe_verbinding, "localhost", POORT)
except OSError as fout:
    if fout.errno not in (errno.EADDRINUSE, 10048):
        raise
    sys.exit(
        f"Fout: poort {POORT} is al in gebruik, er draait al een Femto-brug. "
        "Sluit die eerst (andere launcher of terminal) en start opnieuw."
    )
threading.Thread(target=server.serve_forever, daemon=True).start()
print(f"Brug klaar op ws://localhost:{POORT}")


def maak_speler(body_frame, speler):
    if speler is None:
        return None

    skelet = body_frame.get_body_skeleton(speler["index"])
    gewrichten = {}
    onzeker = []
    for naam, nummer in GEWRICHTEN.items():
        gewricht = skelet.joints[nummer]
        punt = gewricht.position.xyz
        gewrichten[naam] = [round(punt.x), round(punt.y)]
        if gewricht.confidence_level < pykinect.K4ABT_JOINT_CONFIDENCE_MEDIUM:
            onzeker.append(naam)

    if SPIEGEL:
        for punt in gewrichten.values():
            punt[0] = -punt[0]

    return {"gewrichten": gewrichten, "onzeker": onzeker}


def maak_bericht(body_frame, mensen, fps):
    spelers = [maak_speler(body_frame, speler_in_beeld(p, mensen)) for p in range(MAX_SPELERS)]
    return {"fps": round(fps), "spelers": spelers}


def voer_opdracht_uit(bericht):
    if bericht.get("actie") != "bewaar" or not isinstance(bericht.get("vormen"), list):
        return
    kalibratie = gedeeld.kalibratie
    kalibratie.zet_vormen(bericht["vormen"])
    plaatsen[:] = [None] * MAX_SPELERS
    meld("Opgeslagen. " + kalibratie_tekst(kalibratie), "gelukt")


def toegewezen(mensen):
    return [plaats["id"] if plaats is not None and plaats["id"] in mensen else None for plaats in plaatsen]


def stuur_voorbeeld(capture, alle, mensen, fps):
    spelers = toegewezen(mensen)
    bericht = {
        "type": "kalibratie",
        "fps": round(fps),
        "vormen": gedeeld.kalibratie.als_dict()["vormen"],
        "klaar": gedeeld.kalibratie.klaar(),
        "spelers": [id is not None for id in spelers],
        "genegeerd": sum(1 for id in alle if id not in spelers),
    }
    ret_kleur, kleur = capture.get_color_image()
    if ret_kleur and kleur is not None:
        lijst = [{"id": id, **mens} for id, mens in alle.items()]
        bericht["kleur"] = maak_kleurbeeld(kleur, lijst, spelers)
    stuur(volgers, json.dumps(bericht))


print(kalibratie_tekst(gedeeld.kalibratie))
print("Femto starten...")
device, tracker = start_femto(kleur=False)
print(f"Femto gestart (serienummer {device.get_serialnum()}). Druk op q of Esc in het venster om te stoppen.")
status = Status()

vorige_tijd = time.perf_counter()
vorig_voorbeeld = 0.0
fps = 0.0
kleur_aan = False

while True:
    if bool(volgers) != kleur_aan:
        kleur_aan = bool(volgers)
        zet_kleur(device, kleur_aan)
        print("Kleurcamera aan (kalibratie)" if kleur_aan else "Kleurcamera uit")

    capture = device.update()
    body_frame = tracker.update()

    ret_diepte, diepte = capture.get_depth_image()
    ret_map, body_map = body_frame.get_body_index_map_image()

    nu = time.perf_counter()
    fps = 1 / (nu - vorige_tijd) if fps == 0 else 0.9 * fps + 0.1 * (1 / (nu - vorige_tijd))
    vorige_tijd = nu

    while not opdrachten.empty():
        voer_opdracht_uit(opdrachten.get())

    if ret_diepte and ret_map:
        alle = alle_mensen(body_frame, diepte, body_map)
        mensen = {id: mens for id, mens in alle.items() if mens["ruim"] is not None}
        werk_plaatsen_bij(mensen, nu)
        spelers = toegewezen(mensen)
        status.update(fps, alle, spelers, len(verbindingen - volgers), gedeeld.kalibratie.klaar())

        bericht = maak_bericht(body_frame, mensen, fps)
        stuur_naar_iedereen(json.dumps(bericht))

        if volgers and nu - vorig_voorbeeld > 1 / VOORBEELD_FPS:
            vorig_voorbeeld = nu
            stuur_voorbeeld(capture, alle, mensen, fps)

        venster = np.maximum(maak_masker(body_map, mensen, 0), maak_masker(body_map, mensen, 1) // 2)
        tekst = f"{len(verbindingen)} game(s)   {fps:.0f} FPS"
        cv2.putText(venster, tekst, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6, 128, 2)
        cv2.imshow("Brug: speler 1 wit, speler 2 grijs", venster)

    toets = cv2.waitKey(1) & 0xFF
    if toets in (ord("q"), ord("Q"), 27):
        break

server.shutdown()
cv2.destroyAllWindows()
device.close()
