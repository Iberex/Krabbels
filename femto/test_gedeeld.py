import unittest

import gedeeld
from kalibratie import Kalibratie


def mens(x, z, afstand=None):
    pos = (x, z)
    return {
        "index": 0,
        "afstand": afstand if afstand is not None else z,
        "pos": pos,
        "zone": gedeeld.zone_van(pos),
        "ruim": gedeeld.zone_van(pos, gedeeld.MARGE),
    }


class TestPlaatsen(unittest.TestCase):
    def setUp(self):
        gedeeld.kalibratie = Kalibratie(bestand=None)
        gedeeld.kalibratie.zet_plek(0, 500, 2000)
        gedeeld.kalibratie.zet_plek(1, -500, 2000)
        gedeeld.kalibratie.straal = 400
        gedeeld.plaatsen[:] = [None, None]

    def toegewezen(self):
        return [plaats and plaats["id"] for plaats in gedeeld.plaatsen]

    def test_elke_sticker_eigen_speler(self):
        gedeeld.werk_plaatsen_bij({1: mens(-480, 2050), 2: mens(520, 1950)}, 0)
        self.assertEqual(self.toegewezen(), [2, 1])

    def test_achtergrond_wordt_geen_speler(self):
        gedeeld.werk_plaatsen_bij({7: mens(500, 3800, afstand=100)}, 0)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_achtergrond_neemt_lege_plek_niet_over(self):
        gedeeld.werk_plaatsen_bij({1: mens(500, 2000)}, 0)
        gedeeld.werk_plaatsen_bij({1: mens(500, 2000), 9: mens(-500, 3600)}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_speler_blijft_bij_kleine_stap_uit_cirkel(self):
        gedeeld.werk_plaatsen_bij({1: mens(500, 2000)}, 0)
        gedeeld.werk_plaatsen_bij({1: mens(500, 2500)}, 0.1)
        self.assertEqual(self.toegewezen(), [1, None])

    def test_speler_verdwijnt_na_wachttijd_buiten_zone(self):
        gedeeld.werk_plaatsen_bij({1: mens(500, 2000)}, 0)
        gedeeld.werk_plaatsen_bij({1: mens(500, 3500)}, gedeeld.WACHTTIJD + 0.1)
        self.assertEqual(self.toegewezen(), [None, None])

    def test_zonder_kalibratie_oude_zone(self):
        gedeeld.kalibratie = Kalibratie(bestand=None)
        gedeeld.werk_plaatsen_bij({1: mens(300, 2000), 2: mens(-300, 2000)}, 0)
        self.assertEqual(self.toegewezen(), [1, 2])


if __name__ == "__main__":
    unittest.main()
