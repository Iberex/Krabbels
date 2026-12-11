import json
import queue
import threading
import time

import cv2
import numpy as np
import pykinect_azure as pykinect
from websockets.exceptions import ConnectionClosed
from websockets.sync.server import serve

import gedeeld
from gedeeld import MAX_SPELERS, alle_mensen, maak_masker, plaatsen, speler_in_beeld, start_femto, werk_plaatsen_bij
from kalibratie import Meting
from voorbeeld import maak_kleurbeeld, maak_maskerbeeld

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
        print("Kalibratie verbonden")
    else:
        opdrachten.put(bericht)


def nieuwe_verbinding(websocket):
    verbindingen.add(websocket)
    print("Game verbonden")
    try:
        for tekst in websocket:
            lees_opdracht(websocket, tekst)
    except ConnectionClosed:
        pass
    finally:
        verbindingen.discard(websocket)
        volgers.discard(websocket)
        print("Game weg")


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


server = serve(nieuwe_verbinding, "localhost", POORT)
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


meting = None


def voer_opdracht_uit(bericht, nu):
    global meting
    actie = bericht.get("actie")
    kalibratie = gedeeld.kalibratie
    if actie == "meet" and bericht.get("speler") in range(MAX_SPELERS):
        meting = Meting(bericht["speler"], nu)
        meld(f"Speler {meting.speler + 1}: blijf stil op de sticker staan...")
    elif actie == "straal":
        kalibratie.zet_straal(float(bericht.get("waarde", kalibratie.straal)))
    elif actie == "wis":
        kalibratie.wis()
        plaatsen[:] = [None] * MAX_SPELERS
        meld("Kalibratie gewist. Zonder kalibratie geldt de oude speelzone.")


def meet(alle, nu):
    global meting
    if alle:
        dichtste = min(alle.values(), key=lambda mens: mens["afstand"])
        meting.voeg_toe(dichtste["pos"], dichtste["vloer"])
    if not meting.af(nu):
        return
    p = meting.speler
    if meting.gelukt():
        x, z, vloer = meting.uitkomst()
        gedeeld.kalibratie.zet_plek(p, x, z, vloer)
        plaatsen[:] = [None] * MAX_SPELERS
        meld(f"Plek {p + 1} staat vast: {x / 1000:+.2f} m opzij, {z / 1000:.2f} m van de camera.", "gelukt")
    else:
        meld(f"Plek {p + 1}: niemand gezien. Ga op de sticker staan en probeer opnieuw.", "fout")
    meting = None


def toegewezen(mensen):
    return [plaats["id"] if plaats is not None and plaats["id"] in mensen else None for plaats in plaatsen]


def stand(alle, mensen, fps, nu):
    kalibratie = gedeeld.kalibratie
    spelers = toegewezen(mensen)
    return {
        "type": "kalibratie",
        "fps": round(fps),
        **kalibratie.als_dict(),
        "klaar": kalibratie.klaar(),
        "meting": meting and {"speler": meting.speler, "voortgang": meting.voortgang(nu)},
        "spelers": [id is not None for id in spelers],
        "genegeerd": sum(1 for id in alle if id not in spelers),
    }


def stuur_voorbeeld(capture, diepte, body_map, alle, mensen, fps, nu):
    lijst = [{"id": id, **mens} for id, mens in alle.items()]
    spelers = toegewezen(mensen)
    bericht = stand(alle, mensen, fps, nu)

    ret_kleur, kleur = capture.get_color_image()
    if ret_kleur and kleur is not None:
        bericht["kleur"] = maak_kleurbeeld(kleur, capture.calibration, gedeeld.kalibratie, lijst, spelers)

    ret_punten, punten = capture.get_pointcloud()
    bericht["masker"] = maak_maskerbeeld(diepte, punten if ret_punten else None, body_map, gedeeld.kalibratie, lijst, spelers)
    stuur(volgers, json.dumps(bericht))


device, tracker = start_femto()
print("Femto gestart. Druk op q of Esc in het venster om te stoppen.")

vorige_tijd = time.perf_counter()
vorig_voorbeeld = 0.0
fps = 0.0

while True:
    capture = device.update()
    body_frame = tracker.update()

    ret_diepte, diepte = capture.get_depth_image()
    ret_map, body_map = body_frame.get_body_index_map_image()

    nu = time.perf_counter()
    fps = 0.9 * fps + 0.1 * (1 / (nu - vorige_tijd))
    vorige_tijd = nu

    while not opdrachten.empty():
        voer_opdracht_uit(opdrachten.get(), nu)

    if ret_diepte and ret_map:
        alle = alle_mensen(body_frame, diepte, body_map)
        mensen = {id: mens for id, mens in alle.items() if mens["ruim"] is not None}
        werk_plaatsen_bij(mensen, nu)
        if meting is not None:
            meet(alle, nu)

        bericht = maak_bericht(body_frame, mensen, fps)
        stuur_naar_iedereen(json.dumps(bericht))

        if volgers and nu - vorig_voorbeeld > 1 / VOORBEELD_FPS:
            vorig_voorbeeld = nu
            stuur_voorbeeld(capture, diepte, body_map, alle, mensen, fps, nu)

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
