import ctypes
import itertools
import math
import os

import numpy as np
import pykinect_azure as pykinect
from pykinect_azure.k4a import _k4a

from kalibratie import BREEDTE, HOOGTE, Kalibratie

FEMTO_MAP = r"C:\FemtoBT"
ACHTERGROND = 255

MAX_SPELERS = 2
WACHTTIJD = 1.0
MAX_SPRONG = 600
ID_BONUS = 200
ZONE_VOOR = 1000
ZONE_ACHTER = 3000
ZONE_BREEDTE = 2000
VLOER_OMHOOG = 0.01
VLOER_OMLAAG = 0.2

plaatsen = [None] * MAX_SPELERS
kalibratie = Kalibratie()
camera = {"calibratie": None, "vloer": kalibratie.vloer}


def in_zone(pos):
    x, z = pos
    return ZONE_VOOR < z < ZONE_ACHTER and abs(x) < ZONE_BREEDTE / 2


def kant(pos):
    return 0 if pos[0] > 0 else 1


def zone_van(pos, punt, ruim=False):
    if kalibratie.klaar():
        return kalibratie.zone_van(punt, ruim)
    return kant(pos) if in_zone(pos) else None


def in_beeld(punt):
    """Een 3D-punt van de dieptecamera (mm) naar het camerabeeld (u, v tussen 0 en 1)."""
    calibratie = camera["calibratie"]
    if calibratie is None:
        return None
    bron = pykinect.k4a_float3_t(punt)
    doel = pykinect.k4a_float2_t()
    geldig = ctypes.c_int()
    resultaat = _k4a.k4a_calibration_3d_to_2d(
        calibratie._handle, bron, _k4a.K4A_CALIBRATION_TYPE_DEPTH, _k4a.K4A_CALIBRATION_TYPE_COLOR, doel, geldig
    )
    if resultaat != _k4a.K4A_RESULT_SUCCEEDED or not geldig.value:
        return None
    return doel.xy.x / BREEDTE, doel.xy.y / HOOGTE


def werk_vloer_bij(enkels):
    vloer = camera["vloer"]
    if vloer is None:
        camera["vloer"] = enkels
        return
    snelheid = VLOER_OMLAAG if enkels > vloer else VLOER_OMHOOG
    camera["vloer"] = vloer + snelheid * (enkels - vloer)


def start_femto():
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
    camera["calibratie"] = device.calibration

    tracker_config = pykinect.k4abt_tracker_default_configuration
    tracker_config.processing_mode = pykinect.K4ABT_TRACKER_PROCESSING_MODE_GPU_CUDA
    tracker = pykinect.start_body_tracker(model_type=pykinect.K4ABT_DEFAULT_MODEL)
    return device, tracker


def zoek_mensen(body_frame, diepte, body_map):
    return {id: mens for id, mens in alle_mensen(body_frame, diepte, body_map).items() if mens["ruim"] is not None}


def vloerpunt(bekken):
    """Het punt op de vloer onder het bekken. Blijft staan als de speler springt of bukt."""
    return (bekken[0], camera["vloer"], bekken[2])


def alle_mensen(body_frame, diepte, body_map):
    mensen = {}

    for i in range(body_frame.get_num_bodies()):
        pixels = diepte[(body_map == i) & (diepte > 0)]
        if pixels.size == 0:
            continue

        gewrichten = body_frame.get_body_skeleton(i).joints
        bekken = gewrichten[pykinect.K4ABT_JOINT_PELVIS].position.xyz
        enkels = [gewrichten[j].position.xyz.y for j in (pykinect.K4ABT_JOINT_ANKLE_LEFT, pykinect.K4ABT_JOINT_ANKLE_RIGHT)]
        werk_vloer_bij(max(enkels))
        mensen[body_frame.get_body_id(i)] = {
            "index": i,
            "afstand": np.median(pixels),
            "pos": (bekken.x, bekken.z),
            "bekken": (bekken.x, bekken.y, bekken.z),
        }

    for mens in mensen.values():
        punt = in_beeld(vloerpunt(mens["bekken"]))
        mens["punt"] = punt
        mens["zone"] = zone_van(mens["pos"], punt)
        mens["ruim"] = zone_van(mens["pos"], punt, ruim=True)

    return mensen


def afstand_tussen(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def werk_plaatsen_bij(mensen, nu):
    bezet = [p for p, plaats in enumerate(plaatsen) if plaats is not None]

    beste, beste_kost = {}, None
    for keuze in itertools.permutations(list(mensen) + [None] * len(bezet), len(bezet)):
        kost = 0
        mogelijk = True
        for p, id in zip(bezet, keuze):
            if id is None:
                kost += MAX_SPRONG
                continue
            sprong = afstand_tussen(plaatsen[p]["pos"], mensen[id]["pos"])
            if mensen[id]["ruim"] != p:
                mogelijk = False
                break
            if id == plaatsen[p]["id"]:
                kost += min(sprong, MAX_SPRONG) - ID_BONUS
            elif sprong > MAX_SPRONG:
                mogelijk = False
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
            plaatsen[p] = None

    toegewezen = {id for id in beste.values() if id is not None}
    nieuw = sorted((id for id in mensen if id not in toegewezen), key=lambda id: mensen[id]["afstand"])

    for p in range(MAX_SPELERS):
        aan_mijn_kant = [id for id in nieuw if mensen[id]["zone"] == p]
        if plaatsen[p] is None and aan_mijn_kant:
            id = aan_mijn_kant[0]
            nieuw.remove(id)
            plaatsen[p] = {"id": id, "pos": mensen[id]["pos"], "laatst_gezien": nu}


def speler_in_beeld(p, mensen):
    plaats = plaatsen[p]
    if plaats is None or plaats["id"] not in mensen:
        return None
    return mensen[plaats["id"]]


def maak_masker(body_map, mensen, p):
    masker = np.zeros(body_map.shape, dtype=np.uint8)
    speler = speler_in_beeld(p, mensen)
    if speler is not None:
        masker[body_map == speler["index"]] = 255
    return masker
