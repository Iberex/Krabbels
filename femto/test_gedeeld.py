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
