const RAND = 10;
const RAFEL = 5;
const RAFEL_CEL = 26;
const ZACHT = 3;
const STAPPEN = 28;
const KORREL = 0.07;
const SCHADUW = { blur: 6, x: 3, y: 4, kleur: "rgba(45, 35, 25, 0.3)" };
export const PAPIER_KLEUR = "#fffaf0";
export const PAPIER_MARGE = RAND + RAFEL + SCHADUW.blur + SCHADUW.y;

function doek(breedte, hoogte) {
  const uit = document.createElement("canvas");
  uit.width = breedte;
  uit.height = hoogte;
  return uit;
}

function stempel(bron, straal) {
  const uit = doek(bron.width, bron.height);
  const ctx = uit.getContext("2d");
  ctx.drawImage(bron, 0, 0);
  for (const deel of [0.5, 1]) {
    for (let i = 0; i < STAPPEN; i += 1) {
      const hoek = (i / STAPPEN) * Math.PI * 2;
      ctx.drawImage(bron, Math.cos(hoek) * straal * deel, Math.sin(hoek) * straal * deel);
    }
  }
  return ctx.getImageData(0, 0, uit.width, uit.height).data;
}

function vulGaten(alfa, breedte, hoogte) {
  const buiten = new Uint8Array(breedte * hoogte);
  const rij = [];
  const duw = (i) => {
    if (buiten[i] || alfa[i]) return;
    buiten[i] = 1;
    rij.push(i);
  };
  for (let x = 0; x < breedte; x += 1) {
    duw(x);
    duw((hoogte - 1) * breedte + x);
  }
  for (let y = 0; y < hoogte; y += 1) {
    duw(y * breedte);
    duw(y * breedte + breedte - 1);
  }
  while (rij.length > 0) {
    const i = rij.pop();
    const x = i % breedte;
    if (x > 0) duw(i - 1);
    if (x < breedte - 1) duw(i + 1);
    if (i >= breedte) duw(i - breedte);
    if (i < breedte * (hoogte - 1)) duw(i + breedte);
  }
  return buiten;
}

function ruis(breedte, hoogte, cel) {
  const klein = doek(Math.ceil(breedte / cel) + 2, Math.ceil(hoogte / cel) + 2);
  const ctx = klein.getContext("2d");
  const pixels = ctx.createImageData(klein.width, klein.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i + 3] = Math.random() * 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const groot = doek(breedte, hoogte);
  const gctx = groot.getContext("2d");
  gctx.imageSmoothingEnabled = true;
  gctx.drawImage(klein, -cel, -cel, klein.width * cel, klein.height * cel);
  return gctx.getImageData(0, 0, breedte, hoogte).data;
}

function alfaVan(data) {
  const alfa = new Uint8Array(data.length / 4);
  for (let i = 0; i < alfa.length; i += 1) alfa[i] = data[i * 4 + 3] > 24 ? 1 : 0;
  return alfa;
}

export function papierVorm(figuur) {
  const { width: breedte, height: hoogte } = figuur;
  const binnen = alfaVan(stempel(figuur, RAND));
  const ruim = alfaVan(stempel(figuur, RAND + RAFEL));
  const binnenBuiten = vulGaten(binnen, breedte, hoogte);
  const ruimBuiten = vulGaten(ruim, breedte, hoogte);
  const rafel = ruis(breedte, hoogte, RAFEL_CEL);
  const vorm = doek(breedte, hoogte);
  const ctx = vorm.getContext("2d");
  const pixels = ctx.createImageData(breedte, hoogte);
  for (let i = 0; i < binnen.length; i += 1) {
    const kern = !binnenBuiten[i];
    const rand = !ruimBuiten[i] && rafel[i * 4 + 3] > 128;
    pixels.data[i * 4 + 3] = kern || rand ? 255 : 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return verzacht(vorm);
}

function verzacht(vorm) {
  const klein = doek(Math.ceil(vorm.width / ZACHT), Math.ceil(vorm.height / ZACHT));
  const kctx = klein.getContext("2d");
  kctx.imageSmoothingQuality = "high";
  kctx.drawImage(vorm, 0, 0, klein.width, klein.height);
  const uit = doek(vorm.width, vorm.height);
  const uctx = uit.getContext("2d");
  uctx.imageSmoothingQuality = "high";
  uctx.drawImage(klein, 0, 0, klein.width * ZACHT, klein.height * ZACHT);
  return uit;
}

function korrel(breedte, hoogte) {
  const uit = doek(breedte, hoogte);
  const ctx = uit.getContext("2d");
  const pixels = ctx.createImageData(breedte, hoogte);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grijs = 120 + Math.random() * 100;
    pixels.data[i] = grijs;
    pixels.data[i + 1] = grijs * 0.97;
    pixels.data[i + 2] = grijs * 0.9;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return uit;
}

export function maakPapier(vorm) {
  const papier = doek(vorm.width, vorm.height);
  const ctx = papier.getContext("2d");
  ctx.drawImage(vorm, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = PAPIER_KLEUR;
  ctx.fillRect(0, 0, papier.width, papier.height);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = KORREL;
  ctx.drawImage(korrel(papier.width, papier.height), 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  const uit = doek(vorm.width, vorm.height);
  const uctx = uit.getContext("2d");
  uctx.shadowColor = SCHADUW.kleur;
  uctx.shadowBlur = SCHADUW.blur;
  uctx.shadowOffsetX = SCHADUW.x;
  uctx.shadowOffsetY = SCHADUW.y;
  uctx.drawImage(papier, 0, 0);
  return uit;
}

export function knipUit(figuur) {
  const uit = maakPapier(papierVorm(figuur));
  uit.getContext("2d").drawImage(figuur, 0, 0);
  return uit;
}
