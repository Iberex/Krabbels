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
DIEPTE_MARGE = 150  # mm: wie al speelt, mag zo ver over de voor- of achtergrens
MIN_DIEPTE = 300
MAX_DIEPTE = 10000
VOOR, ACHTER = 0, 1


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


def geldige_grens(grens):
    """Een dieptegrens: {"mm": afstand tot de camera, "punt": [u, v] waar hij gezet is}."""
    if not isinstance(grens, dict):
        return None
    try:
        mm = float(grens["mm"])
    except (KeyError, TypeError, ValueError):
        return None
    if not MIN_DIEPTE <= mm <= MAX_DIEPTE:
        return None
    punt = grens.get("punt")
    try:
        punt = [round(min(1.0, max(0.0, float(punt[0]))), 4), round(min(1.0, max(0.0, float(punt[1]))), 4)]
    except (TypeError, ValueError, IndexError):
        punt = None
    return {"mm": round(mm), "punt": punt}


def geldige_diepte(speler):
    """[voor, achter] voor een speler. Staan ze verkeerd om, dan worden ze omgedraaid."""
    if not isinstance(speler, (list, tuple)):
        return [None, None]
    grenzen = [geldige_grens(g) for g in list(speler[:2]) + [None] * (2 - len(speler[:2]))]
    voor, achter = grenzen
    if voor and achter and voor["mm"] > achter["mm"]:
        voor, achter = achter, voor
    return [voor, achter]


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
        self.diepte = [[None, None] for _ in range(MAX_SPELERS)]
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
        self.zet_vormen(data.get("vormen", []), bewaar=False, diepte=data.get("diepte"))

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
            "diepte": [[dict(g) if g else None for g in speler] for speler in self.diepte],
        }

    def klaar(self):
        return any(self.vormen)

    def zet_vormen(self, vormen, bewaar=True, diepte=None):
        """Nieuwe gebieden en dieptegrenzen. Zonder diepte (oude kalibratie.json) is er geen grens."""
        diepte = diepte if isinstance(diepte, list) else []
        self.diepte = [geldige_diepte(diepte[p]) if p < len(diepte) else [None, None] for p in range(MAX_SPELERS)]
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

    def grenzen(self, p):
        """(voor, achter) in mm voor speler p; None = geen grens aan die kant."""
        if p is None or not 0 <= p < MAX_SPELERS:
            return None, None
        return tuple(g["mm"] if g else None for g in self.diepte[p])

    def diepte_fout(self, p, z, ruim=False):
        """None als z binnen de dieptegrenzen van speler p ligt, anders "te dichtbij" of "te ver".

        z is de afstand van de voeten tot de camera (mm). Heeft p grenzen maar is z
        onbekend, dan telt dat als fout: liever niemand volgen dan de verkeerde.
        """
        voor, achter = self.grenzen(p)
        if voor is None and achter is None:
            return None
        if z is None:
            return "diepte onbekend"
        marge = DIEPTE_MARGE if ruim else 0
        if voor is not None and z < voor - marge:
            return "te dichtbij"
        if achter is not None and z > achter + marge:
            return "te ver"
        return None

    def diepte_ok(self, p, z, ruim=False):
        return self.diepte_fout(p, z, ruim) is None
