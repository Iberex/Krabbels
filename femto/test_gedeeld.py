import unittest

import numpy as np

import gedeeld
from kalibratie import Kalibratie

RECHTS = [[0.6, 0.6], [0.9, 0.6], [0.9, 0.9], [0.6, 0.9]]
LINKS = [[0.1, 0.6], [0.4, 0.6], [0.4, 0.9], [0.1, 0.9]]


def mens(punt, x=0, z=2000, afstand=None):
    pos = (x, z)
    return gedeeld.beoordeel(
        {
            "index": 0,
            "afstand": afstand if afstand is not None else z,
            "pos": pos,
            "punt": punt,
            "z": z,
        }
    )


class TestPlaatsen(unittest.TestCase):
    def setUp(self):
        gedeeld.kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        gedeeld.kalibratie.zet_vormen([[RECHTS], [LINKS]])
        gedeeld.plaatsen[:] = [None, None]

    def toegewezen(self):
        return [plaats and plaats["id"] for plaats in gedeeld.plaatsen]

    def test_elk_getekend_gebied_eigen_speler(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.7)), 2: mens((0.8, 0.8))}, 0)
        self.assertEqual(self.toegewezen(), [2, 1])

    def test_achtergrond_wordt_geen_speler(self):
        gedeeld.werk_plaatsen_bij({7: mens((0.5, 0.3), afstand=100)}, 0)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_achtergrond_neemt_lege_plek_niet_over(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8))}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8)), 9: mens((0.25, 0.4))}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_speler_blijft_net_buiten_de_rand(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.65, 0.8))}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.6 - 10 / 1280, 0.8))}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_nieuwe_speler_net_buiten_de_rand_telt_niet(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.6 - 10 / 1280, 0.8))}, 0)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_speler_verdwijnt_na_wachttijd_buiten_gebied(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8))}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.5, 0.2))}, gedeeld.WACHTTIJD + 0.1)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_speler_1_in_gebied_2_stuurt_nooit_speler_2(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8))}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.8))}, 0.1)
        spelers = [gedeeld.speler_in_beeld(p, {1: mens((0.2, 0.8))}) for p in range(2)]
        self.assertFalse(spelers[0] is not None and spelers[1] is not None)

    def test_eén_persoon_is_nooit_twee_spelers(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8))}, 0)
        for stap in range(1, 20):
            gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.8))}, stap * 0.1)
            ids = [plaats["id"] for plaats in gedeeld.plaatsen if plaats is not None]
            self.assertEqual(len(ids), len(set(ids)))

    def test_wie_naar_gebied_2_loopt_wordt_pas_na_de_wachttijd_speler_2(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8))}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.8))}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])
        gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.8))}, gedeeld.WACHTTIJD + 0.2)
        gedeeld.werk_plaatsen_bij({1: mens((0.2, 0.8))}, gedeeld.WACHTTIJD + 0.3)
        self.assertEqual(self.toegewezen(), [None, 1])

    def test_alleen_gebied_speler_1_getekend(self):
        gedeeld.kalibratie.zet_vormen([[RECHTS], []], bewaar=False)
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8)), 2: mens((0.2, 0.8))}, 0)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_zonder_kalibratie_oude_zone(self):
        gedeeld.kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        gedeeld.werk_plaatsen_bij({1: mens(None, x=300), 2: mens(None, x=-300)}, 0)
        self.assertEqual(self.toegewezen(), [1, 2])


def grens(mm):
    return {"mm": mm, "punt": [0.5, 0.8]}


class TestDiepte(unittest.TestCase):
    """Speler 1 mag van 1,5 tot 2,8 m staan. Iemand ervoor of erachter, in hetzelfde gebied, nooit."""

    def setUp(self):
        gedeeld.kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        gedeeld.kalibratie.zet_vormen([[RECHTS], [LINKS]], bewaar=False, diepte=[[grens(1500), grens(2800)], None])
        gedeeld.plaatsen[:] = [None, None]

    def toegewezen(self):
        return [plaats and plaats["id"] for plaats in gedeeld.plaatsen]

    def test_iemand_erachter_wordt_geen_speler(self):
        gedeeld.werk_plaatsen_bij({9: mens((0.8, 0.8), z=3500, afstand=100)}, 0)
        self.assertEqual(self.toegewezen(), [None, None])
        self.assertEqual(mens((0.8, 0.8), z=3500)["diepte_fout"], "te ver")

    def test_iemand_ervoor_wordt_geen_speler(self):
        gedeeld.werk_plaatsen_bij({9: mens((0.8, 0.8), z=900)}, 0)
        self.assertEqual(self.toegewezen(), [None, None])
        self.assertEqual(mens((0.8, 0.8), z=900)["diepte_fout"], "te dichtbij")

    def test_juiste_persoon_ook_als_iemand_dichterbij_staat(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=2000), 2: mens((0.75, 0.85), z=1000)}, 0)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_speler_blijft_net_over_de_grens(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=2700)}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=2900)}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_speler_die_echt_te_ver_gaat_valt_weg(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=2700)}, 0)
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=3200)}, gedeeld.WACHTTIJD + 0.1)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_iemand_erachter_neemt_de_plek_niet_over(self):
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8), z=2000)}, 0)
        gedeeld.werk_plaatsen_bij({9: mens((0.8, 0.8), z=3500)}, 0.1)
        gedeeld.werk_plaatsen_bij({9: mens((0.8, 0.8), z=3500)}, gedeeld.WACHTTIJD + 0.5)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_speler_2_zonder_grens_mag_overal_in_zijn_gebied(self):
        gedeeld.werk_plaatsen_bij({5: mens((0.2, 0.8), z=4000)}, 0)
        self.assertEqual(self.toegewezen(), [None, 5])


class TestVoetZ(unittest.TestCase):
    def setUp(self):
        gedeeld.voeten.clear()

    def test_enkels_geven_de_afstand(self):
        self.assertEqual(gedeeld.voet_z_van(1, [2000, 2100], 1800), 2050)

    def test_zonder_enkels_bekken_plus_eerder_verschil(self):
        gedeeld.voet_z_van(1, [2200], 2000)
        self.assertEqual(gedeeld.voet_z_van(1, [], 2500), 2700)

    def test_zonder_enkels_en_geschiedenis_het_bekken(self):
        self.assertEqual(gedeeld.voet_z_van(2, [], 1900), 1900)

    def test_een_rare_meting_verandert_weinig(self):
        for _ in range(4):
            gedeeld.voet_z_van(1, [2000], 1800)
        self.assertEqual(gedeeld.voet_z_van(1, [3500], 1800), 2000)


class TestMediaanRond(unittest.TestCase):
    def test_mediaan_van_geldige_pixels(self):
        diepte = np.full((20, 20), 2000, dtype=np.uint16)
        diepte[10, 10] = 0
        self.assertEqual(gedeeld.mediaan_rond(diepte, 10, 10), 2000)

    def test_te_veel_gaten_geeft_niets(self):
        self.assertIsNone(gedeeld.mediaan_rond(np.zeros((20, 20), dtype=np.uint16), 10, 10))

    def test_buiten_het_beeld_geeft_niets(self):
        self.assertIsNone(gedeeld.mediaan_rond(np.full((20, 20), 2000, dtype=np.uint16), 30, 5))


class TestOpBeeld(unittest.TestCase):
    def test_voeten_onder_het_beeld_tellen_op_de_onderrand(self):
        self.assertEqual(gedeeld.op_beeld((0.4, 1.12)), ((0.4, 1.0), True))

    def test_punt_in_beeld_blijft(self):
        self.assertEqual(gedeeld.op_beeld((0.4, 0.8)), ((0.4, 0.8), False))

    def test_geen_punt(self):
        self.assertEqual(gedeeld.op_beeld(None), (None, False))


class TestVloer(unittest.TestCase):
    def setUp(self):
        gedeeld.vloeren.clear()

    def test_sprong_verandert_de_vloer_niet(self):
        for _ in range(40):
            gedeeld.vloer_van(1, [900], 0)
        for _ in range(15):
            vloer = gedeeld.vloer_van(1, [500], -400)
        self.assertEqual(vloer, 900)

    def test_elke_persoon_eigen_vloer(self):
        for _ in range(10):
            gedeeld.vloer_van(1, [900], 0)
            gedeeld.vloer_van(2, [1400], 500)
        self.assertEqual(gedeeld.vloer_van(1, [900], 0), 900)
        self.assertEqual(gedeeld.vloer_van(2, [1400], 500), 1400)

    def test_wie_terugkomt_begint_opnieuw(self):
        for _ in range(60):
            gedeeld.vloer_van(1, [1500], 0)
        gedeeld.vergeet_vloeren({})
        self.assertEqual(gedeeld.vloer_van(1, [900], 0), 900)

    def test_zonder_enkels_schatting_vanaf_bekken(self):
        self.assertEqual(gedeeld.vloer_van(3, [], 0), gedeeld.BEKKEN_BOVEN_VLOER)


if __name__ == "__main__":
    unittest.main()
