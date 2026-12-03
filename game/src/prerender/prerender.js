import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const TEGEL = { begin: -810, breedte: 3760, onder: -360, boven: 1080, aantal: 3 };
const SCHUIN = { x: 0.2, y: 0.25 };
const DIKTE = 1.6;
const MODELLEN = ["grond", "gras", "water", "ravijn", "decor"];

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(TEGEL.breedte, TEGEL.boven - TEGEL.onder, false);

const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 2.5));
const zon = new THREE.DirectionalLight(0xffffff, 1.1);
zon.position.set(300, 800, 700);
scene.add(zon);

const wereld = new THREE.Group();
wereld.matrixAutoUpdate = false;
wereld.matrix.set(
  1, 0, -SCHUIN.x * DIKTE, 0,
  0, 1, -SCHUIN.y * DIKTE, 0,
  0, 0, DIKTE, 0,
  0, 0, 0, 1,
);
scene.add(wereld);

const lader = new GLTFLoader();

async function laad(naam) {
  const gltf = await lader.loadAsync(`/prerender/models/${naam}_level1.glb`);
  const model = gltf.scene;
  model.scale.setScalar(100);
  wereld.add(model);
  return model;
}

function renderTile(i) {
  const links = TEGEL.begin + i * TEGEL.breedte;
  const camera = new THREE.OrthographicCamera(
    0,
    TEGEL.breedte,
    TEGEL.boven,
    TEGEL.onder,
    1,
    4000,
  );
  camera.position.set(links, 0, 2000);

  renderer.render(scene, camera);

  const link = document.createElement("a");
  link.href = renderer.domElement.toDataURL("image/png");
  link.download = `platform_${i}.png`;
  const beeld = new Image();
  beeld.src = link.href;
  link.append(beeld);
  document.body.append(link);
}

const [grond, gras, water, ravijn, decor] = await Promise.all(
  MODELLEN.map(laad),
);
["L1_laag8", "L1_laag9", "L1_laag10"].forEach((naam) => {
  decor.getObjectByName(naam).visible = false;
});

for (let i = 0; i < TEGEL.aantal; i++) renderTile(i);
document.getElementById("status").textContent =
  "Klaar. Klik op elk beeld om het te bewaren.";
