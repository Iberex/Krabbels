import json
import os

import cv2
import numpy as np

MAP = os.path.dirname(os.path.abspath(__file__))
BESTAND = os.path.join(MAP, "kalibratie.json")
MASKER_BEELD = os.path.join(MAP, "kalibratie-masker.png")

MAX_SPELERS = 2
BREEDTE = 1280
HOOGTE = 720
MARGE = 30
RAND = 0.08
GEEN = 0


def geldige_vorm(vorm):
    try:
        punten = [(float(u), float(v)) for u, v in vorm]
    except (TypeError, ValueError):
        return None
    if len(punten) < 3:
        return None
    return [(naar_rand(u), naar_rand(v)) for u, v in punten]


def naar_rand(waarde):
    """Een punt vlak bij de rand van het beeld hoort op de rand: wie zo dicht staat dat
    zijn voeten onder het beeld vallen, telt op de onderrand en moet dan nog binnen zijn."""
    if waarde < RAND:
        return 0.0
    if waarde > 1 - RAND:
        return 1.0
    return waarde


class Kalibratie:
    """Per speler een of meer vormen op het camerabeeld (u, v tussen 0 en 1).

    Het masker zegt per pixel van het camerabeeld welke speler daar mag staan:
    0 = niemand, 1 = speler 1, 2 = speler 2. Het ruime masker is iets groter,
    zodat wie al speelt niet meteen wegvalt aan de rand.
    """

    def __init__(self, bestand=BESTAND, masker_beeld=MASKER_BEELD):
        self.bestand = bestand
        self.masker_beeld = masker_beeld
        self.vormen = [[] for _ in range(MAX_SPELERS)]
        self.maak_maskers()
        self.laad()

    def laad(self):
        if not self.bestand or not os.path.exists(self.bestand):
            return
        try:
            with open(self.bestand, encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, ValueError):
            print("kalibratie.json is kapot, ik begin zonder kalibratie")
            return
        self.zet_vormen(data.get("vormen", []), bewaar=False)

    def bewaar(self):
        if not self.bestand:
            return
        with open(self.bestand, "w", encoding="utf-8") as f:
            json.dump(self.als_dict(), f, indent=2)
        if self.masker_beeld:
            cv2.imwrite(self.masker_beeld, (self.masker * 120).astype(np.uint8))

    def als_dict(self):
        return {
            "vormen": [[[[round(u, 4), round(v, 4)] for u, v in vorm] for vorm in speler] for speler in self.vormen],
        }

    def klaar(self):
        return any(self.vormen)

    def zet_vormen(self, vormen, bewaar=True):
        nieuw = [[] for _ in range(MAX_SPELERS)]
        for p, speler in enumerate(vormen[:MAX_SPELERS]):
            for vorm in speler or []:
                geldig = geldige_vorm(vorm)
                if geldig:
                    nieuw[p].append(geldig)
        self.vormen = nieuw
        self.maak_maskers()
        if bewaar:
            self.bewaar()

    def maak_maskers(self):
        self.masker = np.zeros((HOOGTE, BREEDTE), dtype=np.uint8)
        self.ruim = np.zeros((HOOGTE, BREEDTE), dtype=np.uint8)
        kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * MARGE + 1, 2 * MARGE + 1))
        for p, speler in enumerate(self.vormen):
            eigen = np.zeros((HOOGTE, BREEDTE), dtype=np.uint8)
            for vorm in speler:
                punten = np.array([(u * (BREEDTE - 1), v * (HOOGTE - 1)) for u, v in vorm], dtype=np.int32)
                cv2.fillPoly(eigen, [punten], 1)
            self.masker[eigen > 0] = p + 1
            groter = cv2.dilate(eigen, kern)
            self.ruim[(groter > 0) & (self.ruim == GEEN)] = p + 1
        self.ruim[self.masker > 0] = self.masker[self.masker > 0]

    def zone_van(self, punt, ruim=False):
        if punt is None:
            return None
        u, v = punt
        if not (0 <= u <= 1 and 0 <= v <= 1):
            return None
        masker = self.ruim if ruim else self.masker
        waarde = masker[round(v * (HOOGTE - 1)), round(u * (BREEDTE - 1))]
        return None if waarde == GEEN else int(waarde) - 1
