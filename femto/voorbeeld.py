import base64

import cv2

SPELER_KLEUREN = [(0, 140, 255), (80, 220, 80)]
GENEGEERD = (60, 60, 220)
BREEDTE = 960
JPEG_KWALITEIT = 70


def als_jpeg(beeld):
    gelukt, data = cv2.imencode(".jpg", beeld, [cv2.IMWRITE_JPEG_QUALITY, JPEG_KWALITEIT])
    return base64.b64encode(data).decode("ascii") if gelukt else None


def tekst(beeld, woorden, plek, kleur):
    cv2.putText(beeld, woorden, plek, cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 5, cv2.LINE_AA)
    cv2.putText(beeld, woorden, plek, cv2.FONT_HERSHEY_SIMPLEX, 0.7, kleur, 2, cv2.LINE_AA)


def maak_kleurbeeld(kleur, mensen, toegewezen):
    """Het camerabeeld met een stip op de vloer onder elke persoon.

    Die stip is precies het punt dat de brug in het masker opzoekt: ligt hij in een
    getekend gebied, dan mag die persoon daar speler zijn.
    """
    beeld = kleur[:, :, :3] if kleur.ndim == 3 else cv2.cvtColor(kleur, cv2.COLOR_GRAY2BGR)
    hoogte = round(beeld.shape[0] * BREEDTE / beeld.shape[1])
    beeld = cv2.resize(beeld, (BREEDTE, hoogte), interpolation=cv2.INTER_AREA)

    for mens in mensen:
        if mens.get("punt") is None:
            continue
        u, v = mens["punt"]
        if not (0 <= u <= 1 and 0 <= v <= 1):
            continue
        punt = (round(u * BREEDTE), round(v * hoogte))
        speler = toegewezen.index(mens["id"]) if mens["id"] in toegewezen else None
        afstand = f" {mens['z'] / 1000:.2f} m" if mens.get("z") is not None else ""
        if speler is None:
            woord = mens.get("diepte_fout") or "genegeerd"
            cv2.drawMarker(beeld, punt, GENEGEERD, cv2.MARKER_TILTED_CROSS, 28, 4, cv2.LINE_AA)
            tekst(beeld, woord + afstand, (punt[0] + 20, punt[1] + 6), GENEGEERD)
        else:
            cv2.circle(beeld, punt, 13, SPELER_KLEUREN[speler], -1, cv2.LINE_AA)
            cv2.circle(beeld, punt, 13, (255, 255, 255), 3, cv2.LINE_AA)
            tekst(beeld, f"speler {speler + 1}" + afstand, (punt[0] + 20, punt[1] + 6), SPELER_KLEUREN[speler])

    return als_jpeg(beeld)
