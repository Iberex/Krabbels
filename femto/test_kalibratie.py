import os
import tempfile
import unittest

from kalibratie import MAX_STRAAL, MEET_TIJD, Kalibratie, Meting


def gekalibreerd():
    kalibratie = Kalibratie(bestand=None)
    kalibratie.zet_plek(0, 500, 2000)
    kalibratie.zet_plek(1, -500, 2000)
    kalibratie.straal = 400
    return kalibratie


class TestKalibratie(unittest.TestCase):
    def test_zonder_plekken_niet_klaar(self):
        kalibratie = Kalibratie(bestand=None)
        self.assertFalse(kalibratie.klaar())
        self.assertIsNone(kalibratie.zone_van((0, 2000)))

    def test_zone_per_sticker(self):
        kalibratie = gekalibreerd()
        self.assertTrue(kalibratie.klaar())
        self.assertEqual(kalibratie.zone_van((550, 2100)), 0)
        self.assertEqual(kalibratie.zone_van((-450, 1900)), 1)

    def test_achtergrond_valt_buiten(self):
        kalibratie = gekalibreerd()
        self.assertIsNone(kalibratie.zone_van((500, 3500)))
        self.assertIsNone(kalibratie.zone_van((1500, 2000)))

    def test_marge_houdt_speler_vast(self):
        kalibratie = gekalibreerd()
        self.assertIsNone(kalibratie.zone_van((500, 2500)))
        self.assertEqual(kalibratie.zone_van((500, 2500), marge=150), 0)

    def test_dichtste_sticker_wint(self):
        kalibratie = gekalibreerd()
        kalibratie.straal = 1000
        self.assertEqual(kalibratie.zone_van((100, 2000)), 0)
        self.assertEqual(kalibratie.zone_van((-100, 2000)), 1)

    def test_straal_blijft_binnen_grenzen(self):
        kalibratie = gekalibreerd()
        kalibratie.zet_straal(99999)
        self.assertEqual(kalibratie.straal, MAX_STRAAL)

    def test_bewaren_en_laden(self):
        with tempfile.TemporaryDirectory() as map:
            bestand = os.path.join(map, "kalibratie.json")
            kalibratie = Kalibratie(bestand)
            kalibratie.zet_plek(0, 400, 1800, vloer=900)
            kalibratie.zet_plek(1, -400, 1850)
            kalibratie.zet_straal(500)
            geladen = Kalibratie(bestand)
            self.assertEqual(geladen.plekken, [(400, 1800), (-400, 1850)])
            self.assertEqual(geladen.straal, 500)
            self.assertEqual(geladen.vloer, 900)


class TestMeting(unittest.TestCase):
    def test_mediaan_negeert_uitschieter(self):
        meting = Meting(0, begin=0)
        for x in [500, 510, 490, 505, 3000]:
            meting.voeg_toe((x, 2000), 900)
        self.assertTrue(meting.gelukt())
        self.assertEqual(meting.uitkomst(), (505, 2000, 900))

    def test_te_weinig_metingen(self):
        meting = Meting(1, begin=0)
        meting.voeg_toe((0, 2000), None)
        self.assertFalse(meting.gelukt())

    def test_klaar_na_meettijd(self):
        meting = Meting(0, begin=10)
        self.assertFalse(meting.af(10 + MEET_TIJD / 2))
        self.assertAlmostEqual(meting.voortgang(10 + MEET_TIJD / 2), 0.5)
        self.assertTrue(meting.af(10 + MEET_TIJD))


if __name__ == "__main__":
    unittest.main()
