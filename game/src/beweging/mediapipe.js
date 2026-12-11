import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { BRON } from "../config.js";
import { femto } from "./femto.js";
import { gebaren, leesGebaren } from "./gebaren.js";

const MAP = "/mediapipe";
const MODEL = `${MAP}/pose_landmarker_lite.task`;
const ZEKER = 0.5;
const PUNTEN = {
  hoofd: 0,
  schouder_links: 11,
  schouder_rechts: 12,
  elleboog_links: 13,
  elleboog_rechts: 14,
  pols_links: 15,
  pols_rechts: 16,
  heup_links: 23,
  heup_rechts: 24,
  knie_links: 25,
  knie_rechts: 26,
  enkel_links: 27,
  enkel_rechts: 28,
};

const midden = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function naarSpeler(punten, video) {
  if (!punten) return null;
  const gewrichten = {};
  const onzeker = [];
  Object.entries(PUNTEN).forEach(([naam, nummer]) => {
    const punt = punten[nummer];
    gewrichten[naam] = [-punt.x * video.videoWidth, punt.y * video.videoHeight];
    if (punt.visibility < ZEKER) onzeker.push(naam);
  });
  gewrichten.nek = midden(gewrichten.schouder_links, gewrichten.schouder_rechts);
  gewrichten.bekken = midden(gewrichten.heup_links, gewrichten.heup_rechts);
  gewrichten.borst = midden(gewrichten.nek, gewrichten.bekken);
  return { gewrichten, onzeker };
}

async function start() {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480 },
  });
  await video.play();

  const bestanden = await FilesetResolver.forVisionTasks(MAP);
  const landmarker = await PoseLandmarker.createFromOptions(bestanden, {
    baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
    runningMode: "VIDEO",
    numPoses: 2,
  });
  femto.verbonden = true;

  let vorige = performance.now();
  const kijk = () => {
    const nu = performance.now();
    const resultaat = landmarker.detectForVideo(video, nu);
    femto.fps = Math.round(0.9 * femto.fps + 100 / Math.max(1, nu - vorige));
    vorige = nu;
    const gevonden = resultaat.landmarks
      .map((punten) => naarSpeler(punten, video))
      .sort((a, b) => a.gewrichten.bekken[0] - b.gewrichten.bekken[0]);
    femto.spelers = [gevonden[0] ?? null, gevonden[1] ?? null];
    femto.spelers.forEach((speler, s) => leesGebaren(gebaren[s], speler, nu));
    video.requestVideoFrameCallback(kijk);
  };
  video.requestVideoFrameCallback(kijk);
}

if (BRON === "mediapipe") start();
