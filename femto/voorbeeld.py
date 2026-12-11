import base64
import ctypes
import math

import cv2
import numpy as np
import pykinect_azure as pykinect
from pykinect_azure.k4a import _k4a

from gedeeld import ACHTERGROND

SPELER_KLEUREN = [(0, 140, 255), (80, 220, 80)]
GENEGEERD = (60, 60, 220)
ONBEKEND = (150, 150, 150)
KLEUR_BREEDTE = 640
JPEG_KWALITEIT = 70
CIRKEL_PUNTEN = 48
ZONE_DEKKING = 0.35
LICHAAM_DEKKING = 0.7
LICHAAM_HOOGTE = 2300
ONDER_VLOER = 100
MAX_DIEPTE = 5000


def als_jpeg(beeld):
    gelukt, data = cv2.imencode(".jpg", beeld, [cv2.IMWRITE_JPEG_QUALITY, JPEG_KWALITEIT])
    return base64.b64encode(data).decode("ascii") if gelukt else None


def naar_kleurbeeld(calibration, punt):
    bron = pykinect.k4a_float3_t(punt)
    doel = pykinect.k4a_float2_t()
    geldig = ctypes.c_int()
    resultaat = _k4a.k4a_calibration_3d_to_2d(
        calibration._handle, bron, _k4a.K4A_CALIBRATION_TYPE_DEPTH, _k4a.K4A_CALIBRATION_TYPE_COLOR, doel, geldig
    )
    if resultaat != _k4a.K4A_RESULT_SUCCEEDED or not geldig.value:
        return None
    return int(doel.xy.x), int(doel.xy.y)


def cirkel_op_vloer(calibration, plek, straal, vloer):
    punten = []
    for i in range(CIRKEL_PUNTEN):
        hoek = 2 * math.pi * i / CIRKEL_PUNTEN
        punt = naar_kleurbeeld(calibration, (plek[0] + straal * math.cos(hoek), vloer, plek[1] + straal * math.sin(hoek)))
        if punt is not None:
            punten.append(punt)
    return np.array(punten, dtype=np.int32) if len(punten) >= 3 else None


def kleur_van(mens, toegewezen):
    for p, id in enumerate(toegewezen):
        if id == mens["id"]:
            return SPELER_KLEUREN[p], f"Speler {p + 1}"
    return GENEGEERD, "genegeerd"


def tekst(beeld, woorden, plek, kleur, schaal=0.8):
    cv2.putText(beeld, woorden, plek, cv2.FONT_HERSHEY_SIMPLEX, schaal, (0, 0, 0), 5, cv2.LINE_AA)
    cv2.putText(beeld, woorden, plek, cv2.FONT_HERSHEY_SIMPLEX, schaal, kleur, 2, cv2.LINE_AA)


def maak_kleurbeeld(kleur, calibration, kalibratie, mensen, toegewezen):
    beeld = kleur[:, :, :3].copy() if kleur.ndim == 3 else cv2.cvtColor(kleur, cv2.COLOR_GRAY2BGR)

    vloer = kalibratie.vloer
    if vloer is None and mensen:
        vloer = max(mens["vloer"] for mens in mensen)
    if vloer is not None:
        laag = beeld.copy()
        for p, plek in enumerate(kalibratie.plekken):
            if plek is None:
                continue
            cirkel = cirkel_op_vloer(calibration, plek, kalibratie.straal, vloer)
            if cirkel is None:
                continue
            cv2.fillPoly(laag, [cirkel], SPELER_KLEUREN[p])
            cv2.polylines(beeld, [cirkel], True, SPELER_KLEUREN[p], 3, cv2.LINE_AA)
        beeld = cv2.addWeighted(laag, ZONE_DEKKING, beeld, 1 - ZONE_DEKKING, 0)
        for p, plek in enumerate(kalibratie.plekken):
            midden = plek and naar_kleurbeeld(calibration, (plek[0], vloer, plek[1]))
            if midden:
                tekst(beeld, f"Plek {p + 1}", (midden[0] - 50, midden[1] + 10), SPELER_KLEUREN[p])

    for mens in mensen:
        punt = naar_kleurbeeld(calibration, mens["bekken"])
        if punt is None:
            continue
        kleur_mens, naam = kleur_van(mens, toegewezen)
        if naam == "genegeerd":
            cv2.drawMarker(beeld, punt, kleur_mens, cv2.MARKER_TILTED_CROSS, 40, 5)
        else:
            cv2.circle(beeld, punt, 18, kleur_mens, -1, cv2.LINE_AA)
            cv2.circle(beeld, punt, 18, (255, 255, 255), 3, cv2.LINE_AA)
        tekst(beeld, naam, (punt[0] + 26, punt[1] + 8), kleur_mens)

    hoogte = round(beeld.shape[0] * KLEUR_BREEDTE / beeld.shape[1])
    return als_jpeg(cv2.resize(beeld, (KLEUR_BREEDTE, hoogte), interpolation=cv2.INTER_AREA))


def zone_masker(punten, vorm, kalibratie):
    zones = np.full(vorm, -1, dtype=np.int8)
    x = punten[:, 0].astype(np.float32).reshape(vorm)
    y = punten[:, 1].astype(np.float32).reshape(vorm)
    z = punten[:, 2].astype(np.float32).reshape(vorm)
    bruikbaar = z > 0
    if kalibratie.vloer is not None:
        bruikbaar &= (y < kalibratie.vloer + ONDER_VLOER) & (y > kalibratie.vloer - LICHAAM_HOOGTE)
    afstanden = []
    for plek in kalibratie.plekken:
        if plek is None:
            afstanden.append(np.full(vorm, np.inf, dtype=np.float32))
        else:
            afstanden.append(np.hypot(x - plek[0], z - plek[1]))
    for p in range(len(afstanden)):
        andere = afstanden[1 - p] if len(afstanden) == 2 else np.inf
        binnen = bruikbaar & (afstanden[p] < kalibratie.straal) & (afstanden[p] <= andere)
        zones[binnen] = p
    return zones


def maak_maskerbeeld(diepte, punten, body_map, kalibratie, mensen, toegewezen):
    grijs = cv2.convertScaleAbs(diepte, alpha=255 / MAX_DIEPTE)
    beeld = cv2.cvtColor(grijs // 2, cv2.COLOR_GRAY2BGR)

    if punten is not None and len(punten) == diepte.size:
        zones = zone_masker(punten, diepte.shape, kalibratie)
        for p, kleur in enumerate(SPELER_KLEUREN):
            binnen = zones == p
            beeld[binnen] = (beeld[binnen] * (1 - ZONE_DEKKING * 2) + np.array(kleur) * ZONE_DEKKING * 2).astype(np.uint8)

    iemand = body_map != ACHTERGROND
    beeld[iemand] = (beeld[iemand] * (1 - LICHAAM_DEKKING) + np.array(ONBEKEND) * LICHAAM_DEKKING).astype(np.uint8)
    for mens in mensen:
        kleur, _ = kleur_van(mens, toegewezen)
        lichaam = body_map == mens["index"]
        beeld[lichaam] = (beeld[lichaam] * (1 - LICHAAM_DEKKING) + np.array(kleur) * LICHAAM_DEKKING).astype(np.uint8)

    return als_jpeg(beeld)
