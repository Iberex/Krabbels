import ctypes
import itertools
import math
import os
from collections import deque

import numpy as np
import pykinect_azure as pykinect
from pykinect_azure.k4a import _k4a

from kalibratie import BREEDTE, HOOGTE, Kalibratie

FEMTO_MAP = r"C:\FemtoBT"
SDK_LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sdk-log")
STAP = 2  # afstand meten op elke 2e pixel in beide richtingen: 4x minder werk, zelfde mediaan
ACHTERGROND = 255

MAX_SPELERS = 2
WACHTTIJD = 1.0
MAX_SPRONG = 600
ID_BONUS = 200
ZONE_VOOR = 1000
ZONE_ACHTER = 3000
ZONE_BREEDTE = 2000
VLOER_METINGEN = 60
BEKKEN_BOVEN_VLOER = 950
VOET_METINGEN = 5  # mediaan van de laatste 5 enkel-afstanden: weg met ruis, nauwelijks vertraging
MEET_BLOK = 4  # meten op de vloer: mediaan van een blokje van 9x9 dieptepixels
NIEUW_ID = 0.5  # s: een nummer dat pas zo kort bestaat, mag een kwijte speler zijn (de tracker hernummerde hem)
HAND_TIJD = 0.4  # s: zo lang moet een hand omhoog om bij de handvraag een plek over te nemen
HANDVRAAG_MAX = 20.0  # s: noodrem als het spel de handvraag niet meer afsluit

plaatsen = [None] * MAX_SPELERS
eerst_gezien = {}
hand_sinds = {}
handvraag = {"slot": None, "tot": 0.0}
kalibratie = Kalibratie()
camera = {"calibratie": None}
vloeren = {}
voeten = {}


def in_zone(pos):
    x, z = pos
    return ZONE_VOOR < z < ZONE_ACHTER and abs(x) < ZONE_BREEDTE / 2


def kant(pos):
    return 0 if pos[0] > 0 else 1


def zone_van(pos, punt, z=None, ruim=False):
    """Welke speler deze persoon mag zijn: zijn vloerpunt in een gebied EN z binnen de dieptegrenzen."""
    if kalibratie.klaar():
        zone = kalibratie.zone_van(punt, ruim)
        if zone is None or not kalibratie.diepte_ok(zone, z, ruim):
            return None
        return zone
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


def vloer_van(id, enkels, bekken_y):
    """De vloerhoogte onder deze persoon: de mediaan van zijn eigen enkels.

    Elke persoon heeft een eigen vloer, want bij een schuine camera ligt de vloer
    verder weg op een andere hoogte. Een sprong duurt korter dan de helft van de
    metingen en verandert de mediaan dus niet.
    """
    if enkels:
        vloeren.setdefault(id, deque(maxlen=VLOER_METINGEN)).append(max(enkels))
    metingen = vloeren.get(id)
    if not metingen:
        return bekken_y + BEKKEN_BOVEN_VLOER
    return float(np.median(metingen))


def voet_z_van(id, enkels_z, bekken_z):
    """Hoe ver de voeten van deze persoon van de camera staan (mm).

    Dat is hetzelfde getal als de diepte van de vloer waar hij staat, dus te vergelijken
    met de bolletjes uit de launcher. Het bekken kan dat niet: bij een schuine camera
    ligt het bekken tot 25 cm dichterbij dan de voeten. Ziet de tracker de enkels even
    niet, dan het bekken min het verschil dat we eerder zagen.
    """
    metingen = voeten.setdefault(id, {"z": deque(maxlen=VOET_METINGEN), "verschil": deque(maxlen=VLOER_METINGEN)})
    if enkels_z:
        enkel = sum(enkels_z) / len(enkels_z)
        metingen["z"].append(enkel)
        metingen["verschil"].append(enkel - bekken_z)
        return float(np.median(metingen["z"]))
    if metingen["verschil"]:
        return bekken_z + float(np.median(metingen["verschil"]))
    return bekken_z


def vergeet_vloeren(aanwezig):
    for lijst in (vloeren, voeten):
        for id in list(lijst):
            if id not in aanwezig:
                del lijst[id]


def diepte_op_kleurpunt(diepte_handle, diepte, u, v):
    """De afstand (mm) van de vloer op punt (u, v) van het camerabeeld: voor de bolletjes in de launcher."""
    calibratie = camera["calibratie"]
    if calibratie is None or diepte is None:
        return None
    bron = pykinect.k4a_float2_t((u * (BREEDTE - 1), v * (HOOGTE - 1)))
    doel = pykinect.k4a_float2_t()
    geldig = ctypes.c_int()
    resultaat = _k4a.k4a_calibration_color_2d_to_depth_2d(calibratie._handle, bron, diepte_handle, doel, geldig)
    if resultaat != _k4a.K4A_RESULT_SUCCEEDED or not geldig.value:
        return None
    return mediaan_rond(diepte, doel.xy.x, doel.xy.y)


def mediaan_rond(diepte, x, y, blok=MEET_BLOK):
    """De mediaan van de geldige dieptes (> 0) in een blokje rond (x, y), of None."""
    x, y = round(x), round(y)
    hoogte, breedte = diepte.shape[:2]
    if not (0 <= x < breedte and 0 <= y < hoogte):
        return None
    stuk = diepte[max(0, y - blok) : y + blok + 1, max(0, x - blok) : x + blok + 1]
    geldig = stuk[stuk > 0]
    if geldig.size < stuk.size // 3:
        return None
    return float(np.median(geldig))


def kleur_resolutie(aan):
    return pykinect.K4A_COLOR_RESOLUTION_720P if aan else pykinect.K4A_COLOR_RESOLUTION_OFF


def _start_cameras(device, config):
    # Niet device.start_cameras: die stopt bij een fout het hele programma (sys.exit in pykinect).
    return _k4a.k4a_device_start_cameras(device.handle(), config.handle()) == _k4a.K4A_RESULT_SUCCEEDED


def zet_kleur(device, aan):
    """Herstart de camera met of zonder kleur. Geeft terug of de kleur echt aan staat.

    Start de kleurcamera niet (bv. Windows meldt "Hardware MFT ... lack of hardware
    resources"), dan draait de diepte gewoon verder zonder kleur: het spel blijft werken.
    """
    config = device.configuration
    config.color_resolution = kleur_resolutie(aan)
    device.stop_cameras()
    if _start_cameras(device, config):
        return aan
    config.color_resolution = kleur_resolutie(False)
    if aan and _start_cameras(device, config):
        return False
    raise RuntimeError("De Femto start niet meer. Steek de USB-kabel opnieuw in en start de brug opnieuw.")


def sdk_log(niveau):
    """Het OrbbecSDK-logbestand in femto/sdk-log/ (0 = debug, 2 = waarschuwingen).

    Tijdens het opstarten staat het op debug: als de SDK dan een fout meldt, staat in het
    bestand ernaast welke instelling (property-nummer) de camera weigerde. Zie SDK-FOUTEN.md.
    """
    try:
        ob = ctypes.CDLL(os.path.join(FEMTO_MAP, "OrbbecSDK.dll"))
        os.makedirs(SDK_LOG, exist_ok=True)
        ob.ob_set_logger_to_file(niveau, SDK_LOG.encode(), ctypes.byref(ctypes.c_void_p()))
    except (OSError, AttributeError) as fout:
        print(f"OrbbecSDK-log niet beschikbaar: {fout}")


def start_femto(kleur=True):
    os.environ["PATH"] = FEMTO_MAP + os.pathsep + os.environ["PATH"]
    os.add_dll_directory(FEMTO_MAP)
    sdk_log(0)

    pykinect.initialize_libraries(
        module_k4a_path=os.path.join(FEMTO_MAP, "k4a.dll"),
        module_k4abt_path=os.path.join(FEMTO_MAP, "k4abt.dll"),
        track_body=True,
    )

    config = pykinect.default_configuration
    config.color_resolution = kleur_resolutie(kleur)
    config.depth_mode = pykinect.K4A_DEPTH_MODE_NFOV_UNBINNED
    config.camera_fps = pykinect.K4A_FRAMES_PER_SECOND_30

    device = pykinect.start_device(config=config)
    camera["calibratie"] = device.get_calibration(config.depth_mode, pykinect.K4A_COLOR_RESOLUTION_720P)

    tracker_config = pykinect.k4abt_tracker_default_configuration
    tracker_config.processing_mode = pykinect.K4ABT_TRACKER_PROCESSING_MODE_GPU_CUDA
    tracker = pykinect.start_body_tracker(model_type=pykinect.K4ABT_DEFAULT_MODEL)
    tracker.set_temporal_smoothing(0.0)  # geen vertraging in de tracker zelf, het spel volgt zelf
    sdk_log(2)
    return device, tracker


def zoek_mensen(body_frame, diepte, body_map):
    # Iedereen: wie al speelt, blijft gevolgd ook buiten het gebied. Nieuwe spelers kiest werk_plaatsen_bij.
    return alle_mensen(body_frame, diepte, body_map)


def op_beeld(punt):
    """Houdt het vloerpunt binnen het camerabeeld.

    Staat iemand zo dicht dat zijn voeten onder het beeld vallen, dan telt de onderrand
    recht onder hem. Zo valt hij in een gebied dat tot de onderrand getekend is, en de
    stip in de launcher staat op dezelfde plek.
    """
    if punt is None:
        return None, False
    u, v = punt
    binnen = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))
    return binnen, binnen != (u, v)


def vloerpunt(bekken, vloer):
    """Het punt op de vloer onder het bekken. Blijft staan als de speler springt of bukt."""
    return (bekken[0], vloer, bekken[2])


def alle_mensen(body_frame, diepte, body_map):
    mensen = {}
    diepte_klein = diepte[::STAP, ::STAP]
    map_klein = np.where(diepte_klein > 0, body_map[::STAP, ::STAP], ACHTERGROND)

    for i in range(body_frame.get_num_bodies()):
        pixels = diepte_klein[map_klein == i]
        if pixels.size == 0:
            continue

        gewrichten = body_frame.get_body_skeleton(i).joints
        bekken = gewrichten[pykinect.K4ABT_JOINT_PELVIS].position.xyz
        enkels = [
            gewrichten[j].position.xyz
            for j in (pykinect.K4ABT_JOINT_ANKLE_LEFT, pykinect.K4ABT_JOINT_ANKLE_RIGHT)
            if gewrichten[j].confidence_level >= pykinect.K4ABT_JOINT_CONFIDENCE_LOW
        ]
        id = body_frame.get_body_id(i)
        mensen[id] = {
            "id": id,
            "index": i,
            "hand": hand_omhoog(gewrichten),
            "afstand": np.median(pixels),
            "pos": (bekken.x, bekken.z),
            "bekken": (bekken.x, bekken.y, bekken.z),
            "vloer": vloer_van(id, [e.y for e in enkels], bekken.y),
            "z": voet_z_van(id, [e.z for e in enkels], bekken.z),
        }

    vergeet_vloeren(mensen)
    for mens in mensen.values():
        punt, rand = op_beeld(in_beeld(vloerpunt(mens["bekken"], mens["vloer"])) or in_beeld(mens["bekken"]))
        mens["punt"] = punt
        mens["rand"] = rand
        beoordeel(mens)

    return mensen


def hand_omhoog(gewrichten):
    """Een pols boven het hoofd (y van de camera wijst naar beneden), net als gebaren.js in het spel."""
    hoofd = gewrichten[pykinect.K4ABT_JOINT_HEAD]
    if hoofd.confidence_level < pykinect.K4ABT_JOINT_CONFIDENCE_LOW:
        return False
    for nummer in (pykinect.K4ABT_JOINT_WRIST_LEFT, pykinect.K4ABT_JOINT_WRIST_RIGHT):
        pols = gewrichten[nummer]
        if pols.confidence_level >= pykinect.K4ABT_JOINT_CONFIDENCE_LOW and pols.position.xyz.y < hoofd.position.xyz.y:
            return True
    return False


def beoordeel(mens):
    """Zet zone (nieuwe speler), ruim (wie al speelt) en de reden als de diepte niet klopt."""
    punt, z = mens["punt"], mens.get("z")
    mens["zone"] = zone_van(mens["pos"], punt, z)
    mens["ruim"] = zone_van(mens["pos"], punt, z, ruim=True)
    mens["diepte_fout"] = None
    if kalibratie.klaar():
        gebied = kalibratie.zone_van(punt, ruim=True)
        if gebied is not None and mens["zone"] is None:
            mens["diepte_fout"] = kalibratie.diepte_fout(gebied, z, ruim=mens["ruim"] is None)
    return mens


def afstand_tussen(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def werk_plaatsen_bij(mensen, nu):
    """mensen = iedereen die de camera ziet.

    Speler worden kan enkel in het getekende gebied (zone). Wie eenmaal speler is, blijft het het hele spel,
    ook buiten het gebied: pas als de camera hem helemaal kwijt is (WACHTTIJD), komt zijn plek vrij.
    Bij de handvraag van het spel neemt wie zijn hand opsteekt de plek over (neem_over_met_hand).
    """
    for id in mensen:
        eerst_gezien.setdefault(id, nu)
    for id in list(eerst_gezien):
        if id not in mensen:
            del eerst_gezien[id]

    bezet = [p for p, plaats in enumerate(plaatsen) if plaats is not None]

    beste, beste_kost = {}, None
    for keuze in itertools.permutations(list(mensen) + [None] * len(bezet), len(bezet)):
        kost = 0
        mogelijk = True
        for p, id in zip(bezet, keuze):
            if id is None:
                kost += MAX_SPRONG
                continue
            if id == plaatsen[p]["id"]:
                kost -= ID_BONUS
                continue
            # Een ander nummer mag de speler alleen zijn als het net verschenen is, vlak bij waar hij stond:
            # de tracker gaf dezelfde persoon een nieuw nummer. Iemand die al rondliep, pikt de plek nooit.
            sprong = afstand_tussen(plaatsen[p]["pos"], mensen[id]["pos"])
            if sprong > MAX_SPRONG or nu - eerst_gezien[id] > NIEUW_ID:
                mogelijk = False
                break
            kost += sprong
        if mogelijk and (beste_kost is None or kost < beste_kost):
            beste, beste_kost = dict(zip(bezet, keuze)), kost

    for p in bezet:
        id = beste.get(p)
        if id is not None:
            plaatsen[p].update(id=id, pos=mensen[id]["pos"], laatst_gezien=nu)
        elif nu - plaatsen[p]["laatst_gezien"] > WACHTTIJD:
            plaatsen[p] = None

    neem_over_met_hand(mensen, nu)

    vast = {plaats["id"] for plaats in plaatsen if plaats is not None}
    nieuw = sorted((id for id in mensen if id not in vast), key=lambda id: mensen[id]["afstand"])

    for p in range(MAX_SPELERS):
        aan_mijn_kant = [id for id in nieuw if mensen[id]["zone"] == p]
        if plaatsen[p] is None and aan_mijn_kant:
            id = aan_mijn_kant[0]
            nieuw.remove(id)
            plaatsen[p] = {"id": id, "pos": mensen[id]["pos"], "laatst_gezien": nu}


def zet_handvraag(slot, nu):
    """Het spel vraagt "Van wie is deze Krabbel?": wie (nog geen speler) zijn hand opsteekt, krijgt plek slot."""
    if slot not in range(MAX_SPELERS):
        slot = None
    handvraag.update(slot=slot, tot=nu + HANDVRAAG_MAX)
    hand_sinds.clear()


def neem_over_met_hand(mensen, nu):
    slot = handvraag["slot"]
    if slot is None or nu > handvraag["tot"]:
        handvraag["slot"] = None
        hand_sinds.clear()
        return
    vast = {plaats["id"] for plaats in plaatsen if plaats is not None}
    for id in list(hand_sinds):
        if id not in mensen or id in vast or not mensen[id].get("hand"):
            del hand_sinds[id]
    for id, mens in mensen.items():
        if id not in vast and mens.get("hand"):
            hand_sinds.setdefault(id, nu)
    klaar = [id for id, sinds in hand_sinds.items() if nu - sinds >= HAND_TIJD]
    if not klaar:
        return
    id = min(klaar, key=lambda id: hand_sinds[id])
    plaatsen[slot] = {"id": id, "pos": mensen[id]["pos"], "laatst_gezien": nu}
    hand_sinds.clear()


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
