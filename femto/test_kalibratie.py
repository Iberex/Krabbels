import json
import os
import tempfile
import unittest

from kalibratie import DIEPTE_MARGE, Kalibratie

LINKS = [[0.1, 0.6], [0.4, 0.6], [0.4, 0.9], [0.1, 0.9]]
RECHTS = [[0.6, 0.6], [0.9, 0.6], [0.9, 0.9], [0.6, 0.9]]


def getekend():
    kalibratie = Kalibratie(bestand=None, masker_beeld=None)
    kalibratie.zet_vormen([[RECHTS], [LINKS]])
    return kalibratie


class TestKalibratie(unittest.TestCase):
    def test_zonder_vormen_niet_klaar(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        self.assertFalse(kalibratie.klaar())
        self.assertIsNone(kalibratie.zone_van((0.5, 0.5)))

    def test_punt_in_vorm_hoort_bij_speler(self):
        kalibratie = getekend()
        self.assertTrue(kalibratie.klaar())
        self.assertEqual(kalibratie.zone_van((0.75, 0.75)), 0)
        self.assertEqual(kalibratie.zone_van((0.25, 0.75)), 1)

    def test_buiten_de_vormen_is_achtergrond(self):
        kalibratie = getekend()
        self.assertIsNone(kalibratie.zone_van((0.5, 0.75)))
        self.assertIsNone(kalibratie.zone_van((0.75, 0.3)))
        self.assertIsNone(kalibratie.zone_van((1.5, 0.75)))
        self.assertIsNone(kalibratie.zone_van(None))

    def test_ruim_masker_geeft_marge_aan_de_rand(self):
        kalibratie = getekend()
        net_buiten = (0.6 - 15 / 1280, 0.75)
        self.assertIsNone(kalibratie.zone_van(net_buiten))
        self.assertEqual(kalibratie.zone_van(net_buiten, ruim=True), 0)
        self.assertIsNone(kalibratie.zone_van((0.5, 0.75), ruim=True))

    def test_driehoek_telt_alleen_binnenkant(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[[[0.1, 0.1], [0.9, 0.1], [0.1, 0.9]]], []])
        self.assertEqual(kalibratie.zone_van((0.2, 0.2)), 0)
        self.assertIsNone(kalibratie.zone_van((0.8, 0.8)))

    def test_meerdere_vormen_per_speler(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[LINKS, RECHTS], []])
        self.assertEqual(kalibratie.zone_van((0.25, 0.75)), 0)
        self.assertEqual(kalibratie.zone_van((0.75, 0.75)), 0)

    def test_te_kleine_en_kapotte_vormen_vallen_weg(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[[[0.1, 0.1], [0.2, 0.2]], "kapot", [[0, 0], ["a", 1], [1, 1]]], [LINKS]])
        self.assertEqual(kalibratie.vormen[0], [])
        self.assertEqual(len(kalibratie.vormen[1]), 1)

    def test_bewaren_en_laden(self):
        with tempfile.TemporaryDirectory() as map:
            bestand = os.path.join(map, "kalibratie.json")
            beeld = os.path.join(map, "masker.png")
            kalibratie = Kalibratie(bestand, beeld)
            kalibratie.zet_vormen([[RECHTS], [LINKS]])
            self.assertTrue(os.path.exists(beeld))
            geladen = Kalibratie(bestand, None)
            self.assertEqual(geladen.zone_van((0.75, 0.75)), 0)
            self.assertEqual(geladen.zone_van((0.25, 0.75)), 1)

    def test_vorm_vlak_bij_de_rand_loopt_tot_de_rand(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        bijna_alles = [[0.064, 0.049], [0.9602, 0.0597], [0.9594, 0.9268], [0.0542, 0.9282]]
        kalibratie.zet_vormen([[bijna_alles], []], bewaar=False)
        self.assertEqual(kalibratie.zone_van((0.5, 1.0)), 0)
        self.assertEqual(kalibratie.zone_van((0.0, 0.5)), 0)

    def test_vorm_midden_in_beeld_verandert_niet(self):
        kalibratie = getekend()
        self.assertEqual(kalibratie.vormen[0][0][0], (0.6, 0.6))

    def test_alles_wissen(self):
        kalibratie = getekend()
        kalibratie.zet_vormen([[], []])
        self.assertFalse(kalibratie.klaar())
        self.assertIsNone(kalibratie.zone_van((0.75, 0.75)))


def grens(mm, punt=(0.5, 0.8)):
    return {"mm": mm, "punt": list(punt)}


class TestDiepte(unittest.TestCase):
    def test_zonder_grenzen_mag_elke_afstand(self):
        kalibratie = getekend()
        self.assertTrue(kalibratie.diepte_ok(0, 9000))
        self.assertTrue(kalibratie.diepte_ok(0, None))

    def test_strikt_binnen_voor_en_achter(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[RECHTS], [LINKS]], bewaar=False, diepte=[[grens(1500), grens(2800)], None])
        self.assertTrue(kalibratie.diepte_ok(0, 2000))
        self.assertEqual(kalibratie.diepte_fout(0, 1400), "te dichtbij")
        self.assertEqual(kalibratie.diepte_fout(0, 2900), "te ver")
        self.assertTrue(kalibratie.diepte_ok(1, 9000))

    def test_wie_al_speelt_krijgt_marge(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[RECHTS], []], bewaar=False, diepte=[[grens(1500), grens(2800)]])
        self.assertFalse(kalibratie.diepte_ok(0, 2900))
        self.assertTrue(kalibratie.diepte_ok(0, 2900, ruim=True))
        self.assertFalse(kalibratie.diepte_ok(0, 2800 + DIEPTE_MARGE + 1, ruim=True))
        self.assertTrue(kalibratie.diepte_ok(0, 1500 - DIEPTE_MARGE, ruim=True))

    def test_onbekende_afstand_met_grens_telt_niet(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[RECHTS], []], bewaar=False, diepte=[[None, grens(2800)]])
        self.assertFalse(kalibratie.diepte_ok(0, None))
        self.assertTrue(kalibratie.diepte_ok(0, 500))

    def test_verkeerd_om_wordt_omgedraaid(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[RECHTS], []], bewaar=False, diepte=[[grens(3000), grens(1200)]])
        self.assertEqual(kalibratie.grenzen(0), (1200, 3000))

    def test_kapotte_grenzen_vallen_weg(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[RECHTS], []], bewaar=False, diepte=[[{"mm": "x"}, grens(50)], "kapot"])
        self.assertEqual(kalibratie.grenzen(0), (None, None))
        self.assertEqual(kalibratie.grenzen(1), (None, None))

    def test_bewaren_en_laden_met_diepte(self):
        with tempfile.TemporaryDirectory() as map:
            bestand = os.path.join(map, "kalibratie.json")
            kalibratie = Kalibratie(bestand, None)
            kalibratie.zet_vormen([[RECHTS], [LINKS]], diepte=[[grens(1500), grens(2800)], [None, grens(3100)]])
            geladen = Kalibratie(bestand, None)
            self.assertEqual(geladen.grenzen(0), (1500, 2800))
            self.assertEqual(geladen.grenzen(1), (None, 3100))
            self.assertEqual(geladen.als_dict(), kalibratie.als_dict())

    def test_oude_kalibratie_zonder_diepte_laadt(self):
        with tempfile.TemporaryDirectory() as map:
            bestand = os.path.join(map, "kalibratie.json")
            with open(bestand, "w", encoding="utf-8") as f:
                json.dump({"vormen": [[RECHTS], [LINKS]]}, f)
            geladen = Kalibratie(bestand, None)
            self.assertTrue(geladen.klaar())
            self.assertEqual(geladen.grenzen(0), (None, None))


if __name__ == "__main__":
    unittest.main()
