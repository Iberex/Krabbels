import time

HARTSLAG = 5.0


def kalibratie_tekst(kalibratie):
    if not kalibratie.klaar():
        return "Kalibratie: geen gebieden getekend, de oude speelzone geldt (1 tot 3 m ver, links of rechts)."
    delen = []
    for p, vormen in enumerate(kalibratie.vormen):
        if vormen:
            delen.append(f"speler {p + 1}: {len(vormen)} gebied(en)")
        else:
            delen.append(f"speler {p + 1}: GEEN gebied, speler {p + 1} wordt nooit gevolgd")
    return "Kalibratie: " + ", ".join(delen) + "."


def reden(id, mens, spelers, gekalibreerd):
    if id in spelers:
        return f"speler {spelers.index(id) + 1}"
    if mens.get("ruim") is None:
        if not gekalibreerd:
            return "genegeerd, buiten de oude speelzone"
        if mens.get("punt") is None:
            return "genegeerd, geen vloerpunt"
        rand = " (voeten onder het beeld)" if mens.get("rand") else ""
        return f"genegeerd, buiten de gebieden{rand}"
    if mens.get("zone") is None:
        return "genegeerd, net buiten een gebied"
    return f"wacht, plek {mens['zone'] + 1} is bezet"


def status_tekst(fps, alle, spelers, games, gekalibreerd):
    delen = [f"brug {fps:.0f} fps"]
    if not alle:
        delen.append("niemand in beeld")
    else:
        mensen = ", ".join(
            f"id {id} {mens['afstand'] / 1000:.1f} m: {reden(id, mens, spelers, gekalibreerd)}"
            for id, mens in sorted(alle.items())
        )
        delen.append(f"{len(alle)} in beeld ({mensen})")
    if games == 0:
        delen.append("GEEN game verbonden")
    else:
        verstuurd = ", ".join(f"speler {p + 1} {'ja' if id is not None else 'nee'}" for p, id in enumerate(spelers))
        delen.append(f"naar {games} game(s): {verstuurd}")
    return " | ".join(delen)


class Status:
    """Schrijft een regel als er iets verandert aan wie er staat, en anders om de paar seconden."""

    def __init__(self, schrijf=print, klok=time.monotonic):
        self.schrijf = schrijf
        self.klok = klok
        self.vorige = None
        self.laatst = None
        self.beelden = 0

    def update(self, fps, alle, spelers, games, gekalibreerd, extra=None):
        """extra: een functie die een tekst met meetwaarden geeft, alleen aangeroepen als er geschreven wordt."""
        self.beelden += 1
        if self.beelden == 1:
            self.schrijf("Eerste beeld van de camera ontvangen, body tracking draait.")
        sleutel = (
            tuple(sorted((id, reden(id, mens, spelers, gekalibreerd)) for id, mens in alle.items())),
            games,
        )
        nu = self.klok()
        veranderd = sleutel != self.vorige
        if not veranderd and self.laatst is not None and nu - self.laatst < HARTSLAG:
            return
        self.vorige = sleutel
        self.laatst = nu
        tijd = time.strftime("%H:%M:%S")
        tekst = status_tekst(fps, alle, spelers, games, gekalibreerd)
        if extra is not None:
            tekst += f" | {extra()}"
        self.schrijf(f"{tijd}  {tekst}")
