import json
import math
import os

BESTAND = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kalibratie.json")

STRAAL = 600
MIN_STRAAL = 250
MAX_STRAAL = 1200
MARGE = 150
MEET_TIJD = 1.5
MIN_METINGEN = 5


class Kalibratie:
    def __init__(self, bestand=BESTAND):
        self.bestand = bestand
        self.plekken = [None, None]
        self.straal = STRAAL
        self.vloer = None
        self.laad()

    def laad(self):
        if not self.bestand or not os.path.exists(self.bestand):
            return
        with open(self.bestand, encoding="utf-8") as f:
            data = json.load(f)
        self.plekken = [tuple(p) if p else None for p in data.get("plekken", [None, None])]
        self.straal = data.get("straal", STRAAL)
        self.vloer = data.get("vloer")

    def bewaar(self):
        if not self.bestand:
            return
        with open(self.bestand, "w", encoding="utf-8") as f:
            json.dump(self.als_dict(), f, indent=2)

    def als_dict(self):
        return {
            "plekken": [list(p) if p else None for p in self.plekken],
            "straal": self.straal,
            "vloer": self.vloer,
        }

    def klaar(self):
        return all(p is not None for p in self.plekken)

    def zet_plek(self, p, x, z, vloer=None):
        self.plekken[p] = (round(x), round(z))
        if vloer is not None:
            self.vloer = round(vloer)
        self.bewaar()

    def zet_straal(self, straal):
        self.straal = max(MIN_STRAAL, min(MAX_STRAAL, round(straal)))
        self.bewaar()

    def wis(self):
        self.plekken = [None, None]
        self.vloer = None
        self.bewaar()

    def zone_van(self, pos, marge=0):
        beste, beste_afstand = None, None
        for p, plek in enumerate(self.plekken):
            if plek is None:
                continue
            afstand = math.hypot(pos[0] - plek[0], pos[1] - plek[1])
            if afstand > self.straal + marge:
                continue
            if beste_afstand is None or afstand < beste_afstand:
                beste, beste_afstand = p, afstand
        return beste


class Meting:
    def __init__(self, speler, begin):
        self.speler = speler
        self.begin = begin
        self.posities = []
        self.vloeren = []

    def voeg_toe(self, pos, vloer):
        self.posities.append(pos)
        if vloer is not None:
            self.vloeren.append(vloer)

    def voortgang(self, nu):
        return min(1.0, (nu - self.begin) / MEET_TIJD)

    def af(self, nu):
        return nu - self.begin >= MEET_TIJD

    def gelukt(self):
        return len(self.posities) >= MIN_METINGEN

    def uitkomst(self):
        x = sorted(p[0] for p in self.posities)[len(self.posities) // 2]
        z = sorted(p[1] for p in self.posities)[len(self.posities) // 2]
        vloer = sorted(self.vloeren)[len(self.vloeren) // 2] if self.vloeren else None
        return x, z, vloer
