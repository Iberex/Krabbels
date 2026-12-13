import unittest

from tempo import ACTIEF, KWIJT, RUST, Tempo


class Klok:
    def __init__(self):
        self.nu = 0.0

    def __call__(self):
        return self.nu


def camera(tempo, klok, seconden, fps=30):
    """Laat de camera `seconden` lang beelden geven; telt hoeveel er naar de tracker gaan."""
    gestart = 0
    for _ in range(round(seconden * fps)):
        klok.nu += 1 / fps
        if tempo.mag_volgen(klok.nu):
            tempo.gestart(klok.nu)
            gestart += 1
    return gestart


class TestTempo(unittest.TestCase):
    def setUp(self):
        self.klok = Klok()
        self.tempo = Tempo(klok=self.klok)

    def test_start_op_volle_snelheid(self):
        self.assertEqual(self.tempo.toestand, KWIJT)
        self.assertEqual(camera(self.tempo, self.klok, 1), 30)

    def test_rust_na_wachttijd_zonder_iemand(self):
        self.tempo.resultaat(False, 1.0)
        self.assertEqual(self.tempo.toestand, KWIJT)
        melding = self.tempo.resultaat(False, 1.6)
        self.assertEqual(self.tempo.toestand, RUST)
        self.assertIn("rust", melding)

    def test_rust_is_ongeveer_5_per_seconde(self):
        self.tempo.resultaat(False, 2.0)
        self.klok.nu = 2.0
        self.assertIn(camera(self.tempo, self.klok, 10), range(48, 51))

    def test_iemand_in_beeld_meteen_actief(self):
        self.tempo.resultaat(False, 2.0)
        self.assertEqual(self.tempo.toestand, RUST)
        melding = self.tempo.resultaat(True, 2.2)
        self.assertEqual(self.tempo.toestand, ACTIEF)
        self.assertIsNotNone(melding)
        self.klok.nu = 2.2
        self.assertEqual(camera(self.tempo, self.klok, 1), 30)

    def test_kort_kwijt_geeft_geen_rust_en_geen_melding(self):
        self.tempo.resultaat(True, 0.0)
        self.tempo.resultaat(False, 0.1)
        self.assertEqual(self.tempo.toestand, KWIJT)
        self.assertIsNone(self.tempo.resultaat(False, 1.0))
        self.assertEqual(self.tempo.toestand, KWIJT)
        self.assertIsNone(self.tempo.resultaat(True, 0.15))
        self.assertEqual(self.tempo.toestand, ACTIEF)

    def test_terug_na_langer_kwijt_wordt_gemeld(self):
        self.tempo.resultaat(True, 0.0)
        self.tempo.resultaat(False, 0.1)
        melding = self.tempo.resultaat(True, 1.1)
        self.assertIn("terug na 1000 ms", melding)

    def test_wankelende_tracking_blijft_op_volle_snelheid(self):
        for i in range(100):
            self.tempo.resultaat(i % 3 != 0, i / 30)
            self.assertNotEqual(self.tempo.toestand, RUST)

    def test_actief_fps_begrenst(self):
        for fps, verwacht in ((15, 30), (20, 40), (10, 20)):
            klok = Klok()
            tempo = Tempo(actief_fps=fps, klok=klok)
            tempo.resultaat(True, 0.0)
            self.assertIn(camera(tempo, klok, 2), range(verwacht - 1, verwacht + 2), f"{fps} fps")

    def test_na_rust_meteen_het_volgende_beeld(self):
        self.tempo.resultaat(False, 2.0)
        self.klok.nu = 2.0
        camera(self.tempo, self.klok, 0.1)  # plant het volgende rustbeeld ~200 ms verder
        self.tempo.resultaat(True, self.klok.nu)
        self.assertTrue(self.tempo.mag_volgen(self.klok.nu + 1 / 30))


if __name__ == "__main__":
    unittest.main()
