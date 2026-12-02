import json
import threading
import time

import cv2
import pykinect_azure as pykinect
from websockets.exceptions import ConnectionClosed
from websockets.sync.server import serve

from gedeeld import maak_masker, speler_in_beeld, start_femto, werk_plaatsen_bij, zoek_mensen

POORT = 8765

# --- De WebSocket-server ---------------------------------------------------

verbindingen = set()


def nieuwe_verbinding(websocket):
    """Draait zolang één game verbonden is."""
    verbindingen.add(websocket)
    print("Game verbonden")
    try:
        for _ in websocket:        # de game stuurt niets, we wachten tot ze weggaat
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
# --- Wat we sturen -----------------------------------------------------------


def maak_bericht(body_frame, body_map, mensen, fps):
    speler = speler_in_beeld(0, mensen)
    if speler is None:
        return {"fps": round(fps), "speler": None}

    i = speler["index"]

    # Waar het bekken staat op het dieptebeeld: 0 = linkerrand, 1 = rechterrand
    bekken = body_frame.get_body2d(i).joints[pykinect.K4ABT_JOINT_PELVIS].position
    x = bekken.x / body_map.shape[1]

    return {
        "fps": round(fps),
        "speler": {
            "x": round(x, 3),
        },
    }


# --- De lus ------------------------------------------------------------------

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

        bericht = maak_bericht(body_frame, body_map, mensen, fps)
        stuur_naar_iedereen(json.dumps(bericht))

        venster = maak_masker(body_map, mensen, 0)
        tekst = f"{len(verbindingen)} game(s)   {fps:.0f} FPS"
        cv2.putText(venster, tekst, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6, 128, 2)
        cv2.imshow("Brug: speler 1", venster)

    toets = cv2.waitKey(1) & 0xFF
    if toets in (ord("q"), ord("Q"), 27):
        break

server.shutdown()
cv2.destroyAllWindows()
device.close()
