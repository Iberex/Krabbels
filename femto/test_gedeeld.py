import unittest

import gedeeld
from kalibratie import Kalibratie

RECHTS = [[0.6, 0.6], [0.9, 0.6], [0.9, 0.9], [0.6, 0.9]]
LINKS = [[0.1, 0.6], [0.4, 0.6], [0.4, 0.9], [0.1, 0.9]]


def mens(punt, x=0, z=2000, afstand=None):
    pos = (x, z)
    return {
        "index": 0,
        "afstand": afstand if afstand is not None else z,
        "pos": pos,
        "punt": punt,
        "zone": gedeeld.zone_van(pos, punt),
        "ruim": gedeeld.zone_van(pos, punt, ruim=True),
    }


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

    def test_alleen_gebied_speler_1_getekend(self):
        gedeeld.kalibratie.zet_vormen([[RECHTS], []], bewaar=False)
        gedeeld.werk_plaatsen_bij({1: mens((0.8, 0.8)), 2: mens((0.2, 0.8))}, 0)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_zonder_kalibratie_oude_zone(self):
        gedeeld.kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        gedeeld.werk_plaatsen_bij({1: mens(None, x=300), 2: mens(None, x=-300)}, 0)
        self.assertEqual(self.toegewezen(), [1, 2])


class TestVloer(unittest.TestCase):
    def test_vloer_volgt_enkels_en_negeert_sprong(self):
        gedeeld.camera["vloer"] = None
        gedeeld.werk_vloer_bij(900)
        self.assertEqual(gedeeld.camera["vloer"], 900)
        for _ in range(10):
            gedeeld.werk_vloer_bij(500)
        self.assertGreater(gedeeld.camera["vloer"], 850)


if __name__ == "__main__":
    unittest.main()
