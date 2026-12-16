import errno
import json
import os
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
from diagnose import Status, kalibratie_tekst, reden
from stroom import Stroom
from tempo import Tempo
from voorbeeld import maak_kleurbeeld

POORT = 8765
SPIEGEL = True
VOORBEELD_FPS = 8
VENSTER_FPS = 10
WACHT_MS = 50
STIL_MELDING = 5.0
MEET_OMHOOG = 6  # stapjes van 1% omhoog in het beeld als er op het klikpunt geen diepte is
# Hoeveel tracker-resultaten per seconde als er iemand speelt. Leeg = elk camerabeeld (30).
ACTIEF_FPS = float(os.environ.get("KRABBELS_FEMTO_FPS") or 0) or None
# Na hoeveel seconden zonder iemand de tracker gaat rusten.
RUST_NA = float(os.environ.get("KRABBELS_FEMTO_RUST_NA") or 1.5)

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
te_meten = []


def lees_opdracht(websocket, tekst):
    try:
        bericht = json.loads(tekst)
    except ValueError:
        return
    if not isinstance(bericht, dict):
        return
    if bericht.get("type") == "spel":
        opdrachten.put(bericht)
        return
    if bericht.get("type") != "kalibratie":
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

    # id: zo ziet het spel dat er een ander kind op deze plek staat (handvraag) en ijkt het opnieuw.
    return {"id": speler.get("id"), "gewrichten": gewrichten, "onzeker": onzeker}


def maak_bericht(body_frame, mensen, fps):
    spelers = [maak_speler(body_frame, speler_in_beeld(p, mensen)) for p in range(MAX_SPELERS)]
    return {"fps": round(fps), "spelers": spelers}


def voer_opdracht_uit(bericht):
    if bericht.get("type") == "spel":
        if bericht.get("actie") == "handvraag":
            gedeeld.zet_handvraag(bericht.get("slot"), time.perf_counter())
        return
    if bericht.get("actie") == "meet":
        te_meten.append(bericht)
        return
    if bericht.get("actie") != "bewaar" or not isinstance(bericht.get("vormen"), list):
        return
    kalibratie = gedeeld.kalibratie
    kalibratie.zet_vormen(bericht["vormen"], diepte=bericht.get("diepte"))
    plaatsen[:] = [None] * MAX_SPELERS
    meld("Opgeslagen. " + kalibratie_tekst(kalibratie), "gelukt")


def meet_vloer(lichamen):
    """Bolletjes uit de launcher: hoe ver ligt de vloer op dat punt van het camerabeeld?"""
    while te_meten:
        vraag = te_meten.pop(0)
        try:
            u, v = float(vraag["u"]), float(vraag["v"])
        except (KeyError, TypeError, ValueError):
            continue
        # Onderaan het kleurbeeld ziet de dieptecamera niets: schuif dan een beetje omhoog naar de
        # dichtstbijzijnde vloer die hij wel meet, anders kan de voorgrens daar nooit gezet worden.
        mm = None
        for stap in range(MEET_OMHOOG + 1):
            hoger = max(0.0, v - stap * 0.01)
            mm = lichamen.met_diepte(lambda handle, diepte: gedeeld.diepte_op_kleurpunt(handle, diepte, u, hoger))
            if mm is not None:
                break
        antwoord = {"type": "kalibratie-meting", "id": vraag.get("id"), "mm": None if mm is None else round(mm)}
        if mm is None:
            antwoord["fout"] = (
                "Daar meet de Femto geen diepte (te ver, glimmend of buiten het dieptebeeld). "
                "Klik iets anders op de vloer, of laat iemand er staan en klik op zijn stip."
            )
        stuur(volgers, json.dumps(antwoord))


def toegewezen(mensen):
    return [plaats["id"] if plaats is not None and plaats["id"] in mensen else None for plaats in plaatsen]


def stuur_voorbeeld(lichamen, alle, mensen, fps):
    spelers = toegewezen(mensen)
    bericht = {
        "type": "kalibratie",
        "fps": round(fps),
        "vormen": gedeeld.kalibratie.als_dict()["vormen"],
        "klaar": gedeeld.kalibratie.klaar(),
        "diepte": gedeeld.kalibratie.als_dict()["diepte"],
        "spelers": [id is not None for id in spelers],
        "genegeerd": sum(1 for id in alle if id not in spelers),
        "mensen": [
            {
                "u": round(mens["punt"][0], 4),
                "v": round(mens["punt"][1], 4),
                "z": None if mens.get("z") is None else round(mens["z"]),
                "speler": spelers.index(id) if id in spelers else None,
                "reden": reden(id, mens, spelers, gedeeld.kalibratie.klaar()),
            }
            for id, mens in alle.items()
            if mens.get("punt") is not None
        ],
    }
    ret_kleur, kleur = lichamen.get_color_image()
    if ret_kleur and kleur is not None:
        lijst = [{"id": id, **mens} for id, mens in alle.items()]
        bericht["kleur"] = maak_kleurbeeld(kleur, lijst, spelers)
    stuur(volgers, json.dumps(bericht))


class Meting:
    """Meetwaarden tussen twee statusregels. Kost bijna niets: een paar optellingen per beeld."""

    def __init__(self, stroom, tempo):
        self.stroom = stroom
        self.tempo = tempo
        self.begin(time.perf_counter())

    def begin(self, nu):
        self.start = nu
        self.cpu = time.process_time()
        self.beelden = self.stroom.beelden
        self.oud = self.stroom.oud
        self.overgeslagen = self.stroom.overgeslagen
        self.resultaten = 0
        self.ms_som = self.ms_max = 0.0
        self.leeftijd_som = self.leeftijd_max = 0.0
        self.leeftijden = 0

    def voeg_toe(self, ms, leeftijd):
        self.resultaten += 1
        self.ms_som += ms
        self.ms_max = max(self.ms_max, ms)
        if leeftijd is not None:
            self.leeftijden += 1
            self.leeftijd_som += leeftijd
            self.leeftijd_max = max(self.leeftijd_max, leeftijd)

    def tekst(self):
        nu = time.perf_counter()
        duur = max(nu - self.start, 1e-6)
        n = max(self.resultaten, 1)
        delen = [
            self.tempo.toestand,
            f"camera {(self.stroom.beelden - self.beelden) / duur:.0f}/s, tracker {self.resultaten / duur:.0f}/s",
            f"verwerking {self.ms_som / n:.1f} ms (max {self.ms_max:.0f})",
        ]
        if self.leeftijden:
            delen.append(
                f"beeld {self.leeftijd_som / self.leeftijden:.0f} ms oud bij versturen (max {self.leeftijd_max:.0f})"
            )
        delen.append(
            f"{self.stroom.oud - self.oud} oud weg, {self.stroom.overgeslagen - self.overgeslagen} overgeslagen"
        )
        delen.append(f"CPU {100 * (time.process_time() - self.cpu) / duur:.0f}%")
        self.begin(nu)
        return ", ".join(delen)


def toon_venster(body_map, mensen, fps):
    venster = np.maximum(maak_masker(body_map, mensen, 0), maak_masker(body_map, mensen, 1) // 2)
    tekst = f"{len(verbindingen)} game(s)   {fps:.0f} FPS   {tempo.toestand}"
    cv2.putText(venster, tekst, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6, 128, 2)
    cv2.imshow("Brug: speler 1 wit, speler 2 grijs", venster)


def verwerk(lichamen, nu):
    """Een tracker-resultaat: spelers bepalen en meteen naar de games sturen."""
    global fps, vorige_tijd, vorig_voorbeeld, laatste
    if vorige_tijd is not None:
        tussen = max(nu - vorige_tijd, 1e-3)
        fps = 1 / tussen if fps == 0 else 0.9 * fps + 0.1 / tussen
    vorige_tijd = nu

    melding = tempo.resultaat(lichamen.get_num_bodies() > 0 or bool(volgers), nu)
    if melding:
        print(melding)

    ret_diepte, diepte = lichamen.get_depth_image()
    ret_map, body_map = lichamen.get_body_index_map_image()
    if not (ret_diepte and ret_map):
        return

    if te_meten:
        meet_vloer(lichamen)
    alle = alle_mensen(lichamen, diepte, body_map)
    # Iedereen in beeld: een speler blijft het hele spel gevolgd, ook buiten zijn getekende gebied.
    mensen = alle
    werk_plaatsen_bij(mensen, nu)

    bericht = maak_bericht(lichamen, mensen, fps)
    klaar = time.perf_counter()
    ms = (klaar - nu) * 1000
    leeftijd = (klaar - lichamen.binnen) * 1000 if lichamen.binnen is not None else None
    bericht["ms"] = round(ms, 1)
    if leeftijd is not None:
        bericht["t"] = round(leeftijd)
    bericht["toestand"] = tempo.toestand
    stuur_naar_iedereen(json.dumps(bericht))
    meting.voeg_toe(ms, leeftijd)

    spelers = toegewezen(mensen)
    status.update(fps, alle, spelers, len(verbindingen - volgers), gedeeld.kalibratie.klaar(), meting.tekst)

    if volgers and nu - vorig_voorbeeld > 1 / VOORBEELD_FPS:
        vorig_voorbeeld = nu
        stuur_voorbeeld(lichamen, alle, mensen, fps)

    laatste = (body_map, mensen)


print(kalibratie_tekst(gedeeld.kalibratie))
print("Femto starten...")
device, tracker = start_femto(kleur=False)
print(f"Femto gestart (serienummer {device.get_serialnum()}). Druk op q of Esc in het venster om te stoppen.")
status = Status()
tempo = Tempo(actief_fps=ACTIEF_FPS, wachttijd=RUST_NA)
stroom = Stroom(device, tracker, tempo)
meting = Meting(stroom, tempo)
print(f"Tracker: {f'{ACTIEF_FPS:g} keer per seconde' if ACTIEF_FPS else 'elk camerabeeld'} als er iemand speelt.")

vorige_tijd = None
vorig_voorbeeld = 0.0
vorig_venster = 0.0
laatst_resultaat = time.perf_counter()
fps = 0.0
kleur_aan = False
laatste = None

stroom.start()
try:
    while True:
        if bool(volgers) != kleur_aan:
            kleur_aan = bool(volgers)
            with stroom.slot:
                kleur_echt = zet_kleur(device, kleur_aan)
            if kleur_aan and not kleur_echt:
                meld(
                    "De kleurcamera van de Femto start niet, dus er is geen camerabeeld. Het spel werkt wel "
                    "(diepte draait). Haal de USB-kabel van de Femto even uit, steek hem terug en start de brug opnieuw.",
                    "fout",
                )
            else:
                print("Kleurcamera aan (kalibratie)" if kleur_aan else "Kleurcamera uit")

        while not opdrachten.empty():
            voer_opdracht_uit(opdrachten.get())

        lichamen = stroom.volgende(WACHT_MS)
        nu = time.perf_counter()
        if lichamen is not None:
            laatst_resultaat = nu
            try:
                verwerk(lichamen, nu)
            finally:
                lichamen.release()
        elif nu - laatst_resultaat > STIL_MELDING:
            laatst_resultaat = nu
            print(f"Al {STIL_MELDING:.0f} s geen beeld van de tracker (camera-fouten: {stroom.fouten}). Zit de Femto nog vast?")

        # Het venster is alleen voor wie naast de laptop staat: 10 keer per seconde is genoeg.
        # waitKey kan op Windows tot 15 ms duren, dus ook alleen dan, niet na elk beeld.
        if nu - vorig_venster >= 1 / VENSTER_FPS:
            vorig_venster = nu
            if laatste is not None:
                toon_venster(*laatste, fps)
            toets = cv2.waitKey(1) & 0xFF
            if toets in (ord("q"), ord("Q"), 27):
                break
finally:
    print("Brug stopt...")
    stroom.stop()
    server.shutdown()
    cv2.destroyAllWindows()
    tracker.shutdown()
    tracker.destroy()
    device.stop_cameras()
    device.close()
