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

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 2.3));
const zon = new THREE.DirectionalLight(0xffffff, 1.4);
zon.castShadow = true;
zon.shadow.mapSize.set(4096, 4096);
zon.shadow.radius = 4;
zon.shadow.normalBias = 2;
Object.assign(zon.shadow.camera, {
  left: -2600,
  right: 2600,
  top: 2600,
  bottom: -2600,
  near: 1,
  far: 8000,
});
scene.add(zon, zon.target);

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

function verwijderStrook(geometry) {
  geometry.computeBoundingBox();
  const grens = geometry.boundingBox.min.y + 0.8;
  const plek = geometry.attributes.position;
  const index = Array.from(geometry.index.array);
  const over = [];
  for (let i = 0; i < index.length; i += 3) {
    const hoeken = index.slice(i, i + 3);
    if (hoeken.some((hoek) => plek.getY(hoek) > grens)) over.push(...hoeken);
  }
  geometry.setIndex(over);
}

async function laad(naam) {
  const gltf = await lader.loadAsync(`/prerender/models/${naam}_level1.glb`);
  const model = gltf.scene;
  model.scale.setScalar(100);
  model.traverse((deel) => {
    if (!deel.isMesh) return;
    deel.castShadow = naam !== "decor";
    deel.receiveShadow = naam !== "decor";
    if (deel.material.name === "krabbels_aarde_onder") deel.visible = false;
    if (deel.material.name === "krabbels_aarde_band") {
      verwijderStrook(deel.geometry);
    }
  });
  wereld.add(model);
  return model;
}

function verleng(model, deel, dx) {
  const kopie = model.getObjectByName(deel).clone();
  kopie.position.x += dx / 100;
  model.add(kopie);
}

function maakBodems(ravijn) {
  ravijn.updateMatrixWorld(true);
  const dozen = ravijn.children.map((deel) =>
    new THREE.Box3().setFromObject(deel),
  );
  dozen.forEach((doos) => {
    const breedte = doos.max.x - doos.min.x - 4;
    const hoogte = doos.max.y - 130 - TEGEL.onder;
    const bodem = new THREE.Mesh(
      new THREE.PlaneGeometry(breedte, hoogte),
      new THREE.MeshBasicMaterial({ color: 0x362419 }),
    );
    bodem.position.set(
      (doos.min.x + doos.max.x) / 2,
      TEGEL.onder + hoogte / 2,
      -60,
    );
    wereld.add(bodem);
  });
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
  const midden = links + TEGEL.breedte / 2;
  zon.position.set(midden + 700, 1900, 1500);
  zon.target.position.set(midden, 300, 0);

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
water.getObjectByName("water_L1_01").visible = false;
maakBodems(ravijn);
[-540, -1080].forEach((dx) => {
  verleng(grond, "grond_L1_01", dx);
  verleng(gras, "gras_L1_01", dx);
});
[600, 1200].forEach((dx) => {
  verleng(grond, "grond_L1_07", dx);
  verleng(gras, "gras_L1_07", dx);
});
["L1_laag8", "L1_laag9", "L1_laag10"].forEach((naam) => {
  decor.getObjectByName(naam).visible = false;
});

for (let i = 0; i < TEGEL.aantal; i++) renderTile(i);
document.getElementById("status").textContent =
  "Klaar. Klik op elk beeld om het te bewaren.";
