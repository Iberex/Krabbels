import itertools
import math
import os

import numpy as np
import pykinect_azure as pykinect

FEMTO_MAP = r"C:\FemtoBT"
ACHTERGROND = 255                  # waarde in de body index map waar niemand staat

# Plaatsen voor spelers. De game kiest later zelf of ze 1 of 2 spelers gebruikt.
MAX_SPELERS = 2
WACHTTIJD = 1.0                    # seconden uit beeld voor een plaats vrijkomt
MAX_SPRONG = 600                   # mm: verder dan dit kan een speler niet "springen" tussen twee beelden
ID_BONUS = 200                     # mm: hetzelfde nummer van de tracker telt alsof je zoveel dichter staat

# Elke plaats is leeg (None) of {"id": nummer van de tracker, "pos": (x, z) in mm, "laatst_gezien": tijd}
plaatsen = [None] * MAX_SPELERS


def start_femto():
    """Start de camera en de body tracker. Geeft (device, tracker)."""
    os.environ["PATH"] = FEMTO_MAP + os.pathsep + os.environ["PATH"]
    os.add_dll_directory(FEMTO_MAP)

    pykinect.initialize_libraries(
        module_k4a_path=os.path.join(FEMTO_MAP, "k4a.dll"),
        module_k4abt_path=os.path.join(FEMTO_MAP, "k4abt.dll"),
        track_body=True,
    )

    config = pykinect.default_configuration
    config.color_resolution = pykinect.K4A_COLOR_RESOLUTION_720P
    config.depth_mode = pykinect.K4A_DEPTH_MODE_NFOV_UNBINNED
    config.camera_fps = pykinect.K4A_FRAMES_PER_SECOND_30

    device = pykinect.start_device(config=config)

    tracker_config = pykinect.k4abt_tracker_default_configuration
    tracker_config.processing_mode = pykinect.K4ABT_TRACKER_PROCESSING_MODE_GPU_CUDA
    tracker = pykinect.start_body_tracker(model_type=pykinect.K4ABT_DEFAULT_MODEL)
    return device, tracker


def zoek_mensen(body_frame, diepte, body_map):
    """Geeft {id: {"index", "afstand", "pos"}} voor iedereen in beeld."""
    mensen = {}

    for i in range(body_frame.get_num_bodies()):
        pixels = diepte[(body_map == i) & (diepte > 0)]
        if pixels.size == 0:
            continue

        # Het bekken uit het skelet: waar de persoon staat, in mm (x = links/rechts, z = afstand)
        bekken = body_frame.get_body_skeleton(i).joints[pykinect.K4ABT_JOINT_PELVIS].position.xyz

        mensen[body_frame.get_body_id(i)] = {
            "index": i,                     # nummer in de body_map van dit beeld
            "afstand": np.median(pixels),
            "pos": (bekken.x, bekken.z),
        }

    return mensen


def afstand_tussen(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def werk_plaatsen_bij(mensen, nu):
    """Elke speler houdt zijn plaats: wie het dichtst staat bij waar die speler net was."""
    bezet = [p for p, plaats in enumerate(plaatsen) if plaats is not None]

    # Probeer elke manier om de bezette plaatsen te verdelen over de mensen in beeld
    # (None = die speler is even niet te zien). Kies de verdeling met de kleinste sprongen.
    beste, beste_kost = {}, None
    for keuze in itertools.permutations(list(mensen) + [None] * len(bezet), len(bezet)):
        kost = 0
        mogelijk = True
        for p, id in zip(bezet, keuze):
            if id is None:
                kost += MAX_SPRONG
                continue
            sprong = afstand_tussen(plaatsen[p]["pos"], mensen[id]["pos"])
            if id == plaatsen[p]["id"]:
                kost += min(sprong, MAX_SPRONG) - ID_BONUS   # zelfde nummer: de tracker zegt "dit is hem"
            elif sprong > MAX_SPRONG:
                mogelijk = False                              # te ver weg om dezelfde persoon te zijn
                break
            else:
                kost += sprong
        if mogelijk and (beste_kost is None or kost < beste_kost):
            beste, beste_kost = dict(zip(bezet, keuze)), kost

    for p in bezet:
        id = beste.get(p)
        if id is not None:
            plaatsen[p].update(id=id, pos=mensen[id]["pos"], laatst_gezien=nu)
        elif nu - plaatsen[p]["laatst_gezien"] > WACHTTIJD:
            plaatsen[p] = None     # te lang weg: de plaats komt vrij

    # Wie nog geen plaats heeft, krijgt een vrije plaats (dichtste eerst)
    toegewezen = {id for id in beste.values() if id is not None}
    nieuw = sorted((id for id in mensen if id not in toegewezen), key=lambda id: mensen[id]["afstand"])

    for p in range(MAX_SPELERS):
        if plaatsen[p] is None and nieuw:
            id = nieuw.pop(0)
            plaatsen[p] = {"id": id, "pos": mensen[id]["pos"], "laatst_gezien": nu}


def speler_in_beeld(p, mensen):
    """Geeft de gegevens van speler p als die nu te zien is, anders None."""
    plaats = plaatsen[p]
    if plaats is None or plaats["id"] not in mensen:
        return None
    return mensen[plaats["id"]]


def maak_masker(body_map, mensen, p):
    """Wit waar speler p staat, zwart elders."""
    masker = np.zeros(body_map.shape, dtype=np.uint8)
    speler = speler_in_beeld(p, mensen)
    if speler is not None:
        masker[body_map == speler["index"]] = 255
    return masker
