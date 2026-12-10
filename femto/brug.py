import json
import threading
import time

import cv2
import numpy as np
import pykinect_azure as pykinect
from websockets.exceptions import ConnectionClosed
from websockets.sync.server import serve

from gedeeld import MAX_SPELERS, maak_masker, speler_in_beeld, start_femto, werk_plaatsen_bij, zoek_mensen

POORT = 8765
SPIEGEL = True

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


def nieuwe_verbinding(websocket):
    verbindingen.add(websocket)
    print("Game verbonden")
    try:
        for _ in websocket:
            pass
    except ConnectionClosed:
        pass
    finally:
        verbindingen.discard(websocket)
        print("Game weg")


def stuur_naar_iedereen(tekst):
    for websocket in list(verbindingen):
        try:
            websocket.send(tekst)
        except ConnectionClosed:
            verbindingen.discard(websocket)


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


device, tracker = start_femto()
print("Femto gestart. Druk op q of Esc in het venster om te stoppen.")

vorige_tijd = time.perf_counter()
fps = 0.0

while True:
    capture = device.update()
    body_frame = tracker.update()

    ret_diepte, diepte = capture.get_depth_image()
    ret_map, body_map = body_frame.get_body_index_map_image()

    nu = time.perf_counter()
    fps = 0.9 * fps + 0.1 * (1 / (nu - vorige_tijd))
    vorige_tijd = nu

    if ret_diepte and ret_map:
        mensen = zoek_mensen(body_frame, diepte, body_map)
        werk_plaatsen_bij(mensen, nu)

        bericht = maak_bericht(body_frame, mensen, fps)
        stuur_naar_iedereen(json.dumps(bericht))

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
