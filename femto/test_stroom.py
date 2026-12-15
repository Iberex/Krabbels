import unittest
from unittest import mock

import stroom
from stroom import Stroom


class Tempo:
    def mag_volgen(self, nu):
        return True

    def gestart(self, nu):
        pass


class Handle:
    def handle(self):
        return "handle"


class TestStroom(unittest.TestCase):
    def setUp(self):
        self.naar_tracker = []
        k4abt = mock.patch.object(stroom._k4abt, "k4abt_tracker_enqueue_capture", side_effect=self._enqueue)
        k4abt.start()
        self.addCleanup(k4abt.stop)
        self.stroom = Stroom(Handle(), Handle(), Tempo())

    def _enqueue(self, tracker, capture, wacht):
        self.naar_tracker.append(capture)
        return stroom._k4a.K4A_WAIT_RESULT_SUCCEEDED

    def _met_diepte(self, heeft_diepte):
        diepte = mock.patch.object(
            stroom._k4a, "k4a_capture_get_depth_image", return_value="diepte" if heeft_diepte else None
        )
        tijd = mock.patch.object(stroom._k4a, "k4a_image_get_device_timestamp_usec", return_value=1234)
        vrij = mock.patch.object(stroom._k4a, "k4a_image_release")
        for patch in (diepte, tijd, vrij):
            patch.start()
            self.addCleanup(patch.stop)

    def test_beeld_met_diepte_gaat_naar_de_tracker(self):
        self._met_diepte(True)
        self.stroom._geef("beeld")
        self.assertEqual(self.naar_tracker, ["beeld"])
        self.assertEqual(self.stroom.onderweg, 1)

    def test_beeld_zonder_diepte_gaat_niet_naar_de_tracker(self):
        # Met de kleurcamera aan komt soms een beeld met alleen kleur binnen. De tracker
        # meldt daar "Get depth buffer from the capture handle failed!" op.
        self._met_diepte(False)
        self.stroom._geef("alleen kleur")
        self.assertEqual(self.naar_tracker, [])
        self.assertEqual(self.stroom.onderweg, 0)
        self.assertEqual(self.stroom.zonder_diepte, 1)


if __name__ == "__main__":
    unittest.main()
