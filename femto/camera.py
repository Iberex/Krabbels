import os

import cv2
import pykinect_azure as pykinect

FEMTO_MAP = r"C:\FemtoBT"

os.environ["PATH"] = FEMTO_MAP + os.pathsep + os.environ["PATH"]
os.add_dll_directory(FEMTO_MAP)

pykinect.initialize_libraries(module_k4a_path=os.path.join(FEMTO_MAP, "k4a.dll"))

config = pykinect.default_configuration
config.color_resolution = pykinect.K4A_COLOR_RESOLUTION_720P
config.depth_mode = pykinect.K4A_DEPTH_MODE_NFOV_UNBINNED
config.camera_fps = pykinect.K4A_FRAMES_PER_SECOND_30

device = pykinect.start_device(config=config)
print("Camera gestart. Druk op q in een venster om te stoppen.")

while True:
    capture = device.update()

    ret_kleur, kleur = capture.get_color_image()
    ret_diepte, diepte = capture.get_colored_depth_image()

    if ret_kleur:
        cv2.imshow("Camera", kleur)
    if ret_diepte:
        cv2.imshow("Diepte", diepte)

    if cv2.waitKey(1) == ord("q"):
        break

cv2.destroyAllWindows()
