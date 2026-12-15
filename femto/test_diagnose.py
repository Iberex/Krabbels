import unittest

from diagnose import Status, kalibratie_tekst, reden, status_tekst
from kalibratie import Kalibratie

VIERKANT = [[0.5, 0.5], [0.9, 0.5], [0.9, 0.9], [0.5, 0.9]]


def mens(punt=(0.7, 0.7), zone=0, ruim=0, rand=False):
    return {"afstand": 2000, "punt": punt, "zone": zone, "ruim": ruim, "rand": rand}


class TestDiagnose(unittest.TestCase):
    def test_kalibratie_zonder_gebied_voor_speler_2(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[VIERKANT], []], bewaar=False)
        tekst = kalibratie_tekst(kalibratie)
        self.assertIn("speler 1: 1 gebied", tekst)
        self.assertIn("speler 2: GEEN gebied", tekst)

    def test_redenen(self):
        self.assertEqual(reden(3, mens(), [3, None], True), "speler 1")
        self.assertEqual(reden(4, mens(zone=None, ruim=None), [None, None], True), "genegeerd, buiten de gebieden")
        self.assertIn("voeten onder het beeld", reden(4, mens(zone=None, ruim=None, rand=True), [None, None], True))
        self.assertEqual(reden(4, mens(punt=None, zone=None, ruim=None), [None, None], True), "genegeerd, geen vloerpunt")
        self.assertEqual(reden(5, mens(), [3, None], True), "wacht, plek 1 is bezet")
        self.assertEqual(reden(6, mens(zone=None, ruim=None), [None, None], False), "genegeerd, buiten de oude speelzone")

    def test_redenen_diepte(self):
        te_ver = {**mens(zone=None, ruim=None), "diepte_fout": "te ver", "z": 3520}
        self.assertEqual(reden(4, te_ver, [None, None], True), "genegeerd, te ver (voeten op 3.52 m)")
        net = {**mens(zone=None, ruim=0), "diepte_fout": "te dichtbij", "z": 1450}
        self.assertEqual(reden(4, net, [None, None], True), "genegeerd, net te dichtbij (voeten op 1.45 m)")

    def test_kalibratie_tekst_met_diepte(self):
        kalibratie = Kalibratie(bestand=None, masker_beeld=None)
        kalibratie.zet_vormen([[VIERKANT], [VIERKANT]], bewaar=False, diepte=[[{"mm": 1500}, {"mm": 2800}], None])
        tekst = kalibratie_tekst(kalibratie)
        self.assertIn("speler 1: 1 gebied(en), 1.50 m tot 2.80 m", tekst)
        self.assertIn("speler 2: 1 gebied(en), geen dieptegrens", tekst)

    def test_statusregel(self):
        tekst = status_tekst(29.6, {3: mens()}, [3, None], 1, True)
        self.assertEqual(tekst, "brug 30 fps | 1 in beeld (id 3 2.0 m: speler 1) | naar 1 game(s): speler 1 ja, speler 2 nee")
        self.assertIn("GEEN game verbonden", status_tekst(30, {}, [None, None], 0, True))

    def test_schrijft_bij_verandering_en_hartslag(self):
        regels, tijd = [], [0.0]
        status = Status(schrijf=regels.append, klok=lambda: tijd[0])
        status.update(30, {}, [None, None], 1, True)
        status.update(30, {}, [None, None], 1, True)
        self.assertEqual(len(regels), 2)
        status.update(30, {3: mens()}, [3, None], 1, True)
        self.assertEqual(len(regels), 3)
        tijd[0] = 6
        status.update(30, {3: mens()}, [3, None], 1, True)
        self.assertEqual(len(regels), 4)


if __name__ == "__main__":
    unittest.main()
