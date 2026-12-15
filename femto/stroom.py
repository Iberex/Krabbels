"""Camerabeelden zo vers mogelijk door de body tracker.

Een eigen thread haalt de beelden van de camera. Liggen er meerdere klaar, dan
houdt hij alleen het nieuwste (de rest is oud). Hij geeft een beeld aan de
tracker zolang die er niet al MAX_ONDERWEG heeft liggen; anders wacht dat beeld
niet, het nieuwe beeld van 33 ms later is beter. De hoofdlus haalt intussen de
resultaten op zodra de tracker klaar is. Zo overlappen wachten op de camera en
rekenen op de GPU, en werkt de brug nooit een achterstand van oude beelden af.

Alle SDK-handles worden hier zelf vrijgegeven: de Frame- en Capture-klassen van
pykinect maken per beeld een nieuw Transformation-object aan, en dat is traag.
"""

import threading
import time

from pykinect_azure.k4a import Image, _k4a
from pykinect_azure.k4abt import _k4abt

MAX_ONDERWEG = 2
CAMERA_WACHT_MS = 200


def _bijhouden_tijd(capture):
    """De apparaat-tijd van het dieptebeeld, als sleutel om een resultaat aan zijn beeld te koppelen."""
    beeld = _k4a.k4a_capture_get_depth_image(capture)
    if not beeld:
        return None
    try:
        return _k4a.k4a_image_get_device_timestamp_usec(beeld)
    finally:
        _k4a.k4a_image_release(beeld)


class Lichamen:
    """Een resultaat van de tracker, met dezelfde namen als pykinect's Frame."""

    def __init__(self, handle, binnen):
        self._handle = handle
        self.binnen = binnen  # perf_counter toen het camerabeeld binnenkwam

    def get_num_bodies(self):
        return _k4abt.k4abt_frame_get_num_bodies(self._handle)

    def get_body_skeleton(self, index=0):
        skelet = _k4abt.k4abt_skeleton_t()
        _k4abt.VERIFY(
            _k4abt.k4abt_frame_get_body_skeleton(self._handle, index, skelet), "Body tracker get body skeleton failed!"
        )
        return skelet

    def get_body_id(self, index=0):
        return _k4abt.k4abt_frame_get_body_id(self._handle, index)

    def get_body_index_map_image(self):
        return Image(_k4abt.k4abt_frame_get_body_index_map(self._handle)).to_numpy()

    def _beeld(self, haal):
        capture = _k4abt.k4abt_frame_get_capture(self._handle)
        if not capture:
            return False, None
        try:
            return Image(haal(capture)).to_numpy()
        finally:
            _k4a.k4a_capture_release(capture)

    def met_diepte(self, doe):
        """doe(handle, dieptebeeld) met het dieptebeeld van dit resultaat; geeft terug wat doe teruggeeft."""
        capture = _k4abt.k4abt_frame_get_capture(self._handle)
        if not capture:
            return None
        try:
            handle = _k4a.k4a_capture_get_depth_image(capture)
            if not handle:
                return None
            beeld = Image(handle)  # geeft het handle zelf vrij
            gelukt, diepte = beeld.to_numpy()
            return doe(handle, diepte) if gelukt else None
        finally:
            _k4a.k4a_capture_release(capture)

    def get_depth_image(self):
        return self._beeld(_k4a.k4a_capture_get_depth_image)

    def get_color_image(self):
        return self._beeld(_k4a.k4a_capture_get_color_image)

    def release(self):
        if self._handle:
            _k4abt.k4abt_frame_release(self._handle)
            self._handle = None


class Stroom:
    def __init__(self, device, tracker, tempo, max_onderweg=MAX_ONDERWEG):
        self.device = device.handle()
        self.tracker = tracker.handle()
        self.tempo = tempo
        self.max_onderweg = max_onderweg
        self.slot = threading.Lock()  # wie de camera bedient (zet_kleur stopt/start hem)
        self._teller = threading.Lock()
        self._stop = threading.Event()
        self._tijden = {}
        self.onderweg = 0
        self.beelden = 0  # camerabeelden binnen
        self.oud = 0  # weggegooid omdat er al een nieuwer klaarlag
        self.overgeslagen = 0  # niet naar de tracker omdat die vol zat
        self.fouten = 0
        self.zonder_diepte = 0  # alleen kleur, niet naar de tracker
        self._thread = threading.Thread(target=self._lees, name="femto-camera", daemon=True)

    def start(self):
        self._thread.start()

    def stop(self):
        self._stop.set()
        self._thread.join(timeout=2)

    def _haal(self, wacht_ms):
        capture = _k4a.k4a_capture_t()
        resultaat = _k4a.k4a_device_get_capture(self.device, capture, wacht_ms)
        return capture if resultaat == _k4a.K4A_WAIT_RESULT_SUCCEEDED else None

    def _lees(self):
        while not self._stop.is_set():
            with self.slot:
                capture = self._haal(CAMERA_WACHT_MS)
                if capture is None:
                    continue
                while (nieuwer := self._haal(0)) is not None:
                    _k4a.k4a_capture_release(capture)
                    capture = nieuwer
                    self.oud += 1
            try:
                self._geef(capture)
            finally:
                _k4a.k4a_capture_release(capture)

    def _geef(self, capture):
        nu = time.perf_counter()
        self.beelden += 1
        if not self.tempo.mag_volgen(nu):
            return
        if self.onderweg >= self.max_onderweg:
            self.overgeslagen += 1
            return
        sleutel = _bijhouden_tijd(capture)
        if sleutel is None:
            # Met de kleurcamera aan komt soms een beeld met alleen kleur. De tracker heeft diepte
            # nodig en meldt anders "Get depth buffer from the capture handle failed!".
            self.zonder_diepte += 1
            return
        resultaat = _k4abt.k4abt_tracker_enqueue_capture(self.tracker, capture, 0)
        if resultaat != _k4a.K4A_WAIT_RESULT_SUCCEEDED:
            self.overgeslagen += 1
            return
        with self._teller:
            self.onderweg += 1
            if len(self._tijden) > 30:
                self._tijden.clear()
            self._tijden[sleutel] = nu
        self.tempo.gestart(nu)

    def volgende(self, wacht_ms):
        """Het volgende resultaat van de tracker, of None als er binnen wacht_ms niets klaar is."""
        handle = _k4abt.k4abt_frame_t()
        resultaat = _k4abt.k4abt_tracker_pop_result(self.tracker, handle, wacht_ms)
        if resultaat != _k4a.K4A_WAIT_RESULT_SUCCEEDED:
            if resultaat == _k4a.K4A_WAIT_RESULT_FAILED:
                self.fouten += 1
            return None
        lichamen = Lichamen(handle, None)
        capture = _k4abt.k4abt_frame_get_capture(handle)
        sleutel = None
        if capture:
            sleutel = _bijhouden_tijd(capture)
            _k4a.k4a_capture_release(capture)
        with self._teller:
            self.onderweg = max(0, self.onderweg - 1)
            lichamen.binnen = self._tijden.pop(sleutel, None)
        return lichamen
