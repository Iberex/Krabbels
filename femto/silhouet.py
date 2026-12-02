import time

import cv2
import numpy as np

from gedeeld import (
    ACHTERGROND,
    MAX_SPELERS,
    maak_masker,
    plaatsen,
    speler_in_beeld,
    start_femto,
    werk_plaatsen_bij,
    zoek_mensen,
)

ANDERE_KLEUR = (255, 120, 0)       # blauw (BGR): mensen die geen speler zijn
SPELER_KLEUREN = [
    (0, 140, 255),                 # oranje (BGR): speler 1
    (80, 220, 80),                 # groen (BGR): speler 2
]
TOON_IDS = True                    # toon het nummer van de tracker bovenaan (handig om te testen)

device, tracker = start_femto()
print("Body tracking gestart. Druk op q of Esc in een venster om te stoppen.")


def maak_silhouetbeeld(diepte, body_map, mensen):
    grijs = cv2.convertScaleAbs(diepte, alpha=255 / 4000)
    beeld = cv2.cvtColor(grijs, cv2.COLOR_GRAY2BGR)

    # Eerst iedereen blauw
    iemand = body_map != ACHTERGROND
    beeld[iemand] = (0.3 * beeld[iemand] + 0.7 * np.array(ANDERE_KLEUR)).astype(np.uint8)

    # Daarna elke speler in zijn eigen kleur
    for p in range(MAX_SPELERS):
        speler = speler_in_beeld(p, mensen)
        if speler is None:
            continue
        is_speler = body_map == speler["index"]
        beeld[is_speler] = (0.3 * beeld[is_speler] + 0.7 * np.array(SPELER_KLEUREN[p])).astype(np.uint8)

    return beeld


vorige_tijd = time.perf_counter()
fps = 0.0

while True:
    capture = device.update()
    body_frame = tracker.update()

    ret_kleur, kleur = capture.get_color_image()
    ret_diepte, diepte = capture.get_depth_image()
    ret_map, body_map = body_frame.get_body_index_map_image()

    nu = time.perf_counter()
    fps = 0.9 * fps + 0.1 * (1 / (nu - vorige_tijd))
    vorige_tijd = nu

    if ret_kleur:
        cv2.imshow("Camera", kleur)

    if ret_diepte and ret_map:
        mensen = zoek_mensen(body_frame, diepte, body_map)
        werk_plaatsen_bij(mensen, nu)

        beeld = maak_silhouetbeeld(diepte, body_map, mensen)

        # Bovenaan: per speler de afstand, of "wacht" als zijn plaats leeg is
        delen = []
        for p, plaats in enumerate(plaatsen):
            speler = speler_in_beeld(p, mensen)
            if plaats is None:
                delen.append(f"S{p + 1}: wacht")
            elif speler is None:
                delen.append(f"S{p + 1}: even weg")
            else:
                id_tekst = f" (id {plaats['id']})" if TOON_IDS else ""
                delen.append(f"S{p + 1}: {speler['afstand'] / 1000:.1f} m{id_tekst}")
        tekst = f"{len(mensen)} in beeld   " + "   ".join(delen) + f"   {fps:.0f} FPS"
        cv2.putText(beeld, tekst, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        cv2.imshow("Silhouet", beeld)

        for p in range(MAX_SPELERS):
            cv2.imshow(f"Speler {p + 1}", maak_masker(body_map, mensen, p))

    toets = cv2.waitKey(1) & 0xFF
    if toets in (ord("q"), ord("Q"), 27):   # q, Q of Esc
        break

cv2.destroyAllWindows()
device.close()
