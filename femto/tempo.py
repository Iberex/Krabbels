"""Hoe vaak de brug de body tracker laat werken.

ACTIEF: er staat iemand voor de camera, elk camerabeeld gaat naar de tracker
        (of zoveel als `actief_fps` toelaat).
KWIJT:  net niemand meer gezien. De brug blijft nog even op volle snelheid, zodat
        een speler die even wegvalt (draait, bukt, loopt even uit beeld) meteen
        terug gevolgd wordt.
RUST:   al `wachttijd` seconden niemand. De tracker krijgt nog `rust_hz` beelden per
        seconde. De camera zelf blijft gewoon lopen, dus er is geen opstarttijd:
        het eerste beeld met iemand erop zet de brug meteen terug op ACTIEF.
"""

import time

ACTIEF = "actief"
KWIJT = "kwijt"
RUST = "rust"

RUST_HZ = 5
WACHTTIJD = 1.5
SPELING = 0.01
MELD_VANAF = 0.25


class Tempo:
    def __init__(self, actief_fps=None, rust_hz=RUST_HZ, wachttijd=WACHTTIJD, klok=time.perf_counter):
        self.actief_fps = actief_fps
        self.rust_hz = rust_hz
        self.wachttijd = wachttijd
        self.klok = klok
        nu = klok()
        self.toestand = KWIJT
        self.sinds = nu
        self.volgende = None

    def interval(self):
        if self.toestand == RUST:
            return 1 / self.rust_hz
        if self.actief_fps:
            return 1 / self.actief_fps
        return 0.0

    def mag_volgen(self, nu):
        """Mag dit camerabeeld naar de tracker? Wordt per camerabeeld gevraagd."""
        if self.volgende is None:
            return True
        return nu >= self.volgende - SPELING

    def gestart(self, nu):
        """Plan het volgende beeld op een vast ritme, zodat bv. 20/s uit een camera van 30/s
        afwisselend 33 en 67 ms wordt (en niet altijd 67 ms = 15/s)."""
        interval = self.interval()
        if self.volgende is None or interval == 0:
            self.volgende = nu + interval
        else:
            self.volgende = max(self.volgende + interval, nu + interval / 2)

    def resultaat(self, iemand, nu=None):
        """Verwerk een tracker-resultaat. Geeft een logregel terug als de toestand verandert."""
        nu = self.klok() if nu is None else nu
        oud, duur = self.toestand, nu - self.sinds
        if iemand:
            if oud == ACTIEF:
                return None
            self._wordt(ACTIEF, nu)
            if oud == KWIJT:
                return f"Tracking terug na {duur * 1000:.0f} ms" if duur >= MELD_VANAF else None
            return "Tracker op volle snelheid (iemand in beeld of kalibratie open)"
        if oud == ACTIEF:
            self._wordt(KWIJT, nu)
            return None
        if oud == KWIJT and duur > self.wachttijd:
            self._wordt(RUST, nu)
            return f"Niemand in beeld: tracker rust ({self.rust_hz} keer per seconde)"
        return None

    def _wordt(self, toestand, nu):
        self.toestand = toestand
        self.sinds = nu
        if toestand == ACTIEF:
            self.volgende = None  # niet wachten op het trage rust-ritme: het volgende beeld meteen
