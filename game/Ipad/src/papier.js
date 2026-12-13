const RAND = 12;
const SLUIT = 14;
const NEK = 22;
const GLAD = 0.8;
const WIT = { breed: 9, kleur: "#fbfaf5", scheur: 2.6, stap: 3, golf: 0.35 };
const BINNEN = { scheur: 0.9, stap: 5 };
const SCHADUW = { blur: 7, x: 4, y: 5, kleur: "rgba(0, 0, 0, 0.35)" };
const ALFA = 24;
const ONEINDIG = 1e20;
export const BEELDEN = 3;
export const PAPIER_KLEUR = "#fdefd4";
export const PAPIER_MARGE = RAND + SLUIT + WIT.breed + 12;

function doek(breedte, hoogte) {
  const uit = document.createElement("canvas");
  uit.width = breedte;
  uit.height = hoogte;
  return uit;
}

function rij1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -ONEINDIG;
  z[1] = ONEINDIG;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = ONEINDIG;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

export function afstand(binnen, breedte, hoogte) {
  const uit = new Float32Array(breedte * hoogte);
  for (let i = 0; i < uit.length; i++) uit[i] = binnen[i] ? 0 : ONEINDIG;
  const n = Math.max(breedte, hoogte);
  const f = new Float32Array(n);
  const d = new Float32Array(n);
  const v = new Int32Array(n);
  const z = new Float32Array(n + 1);
  for (let x = 0; x < breedte; x++) {
    for (let y = 0; y < hoogte; y++) f[y] = uit[y * breedte + x];
    rij1d(f, hoogte, d, v, z);
    for (let y = 0; y < hoogte; y++) uit[y * breedte + x] = d[y];
  }
  for (let y = 0; y < hoogte; y++) {
    const rij = y * breedte;
    for (let x = 0; x < breedte; x++) f[x] = uit[rij + x];
    rij1d(f, breedte, d, v, z);
    for (let x = 0; x < breedte; x++) uit[rij + x] = d[x];
  }
  return uit;
}

function groei(masker, breedte, hoogte, straal) {
  const d = afstand(masker, breedte, hoogte);
  const uit = new Uint8Array(masker.length);
  for (let i = 0; i < uit.length; i++) uit[i] = d[i] <= straal * straal ? 1 : 0;
  return uit;
}

function krimp(masker, breedte, hoogte, straal) {
  const buiten = new Uint8Array(masker.length);
  for (let i = 0; i < buiten.length; i++) buiten[i] = masker[i] ? 0 : 1;
  const d = afstand(buiten, breedte, hoogte);
  const uit = new Uint8Array(masker.length);
  for (let i = 0; i < uit.length; i++) uit[i] = d[i] > straal * straal ? 1 : 0;
  return uit;
}

export function vulGaten(masker, breedte, hoogte) {
  const buiten = new Uint8Array(breedte * hoogte);
  const rij = [];
  const duw = (i) => {
    if (buiten[i] || masker[i]) return;
    buiten[i] = 1;
    rij.push(i);
  };
  for (let x = 0; x < breedte; x++) {
    duw(x);
    duw((hoogte - 1) * breedte + x);
  }
  for (let y = 0; y < hoogte; y++) {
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
  const uit = new Uint8Array(breedte * hoogte);
  for (let i = 0; i < uit.length; i++) uit[i] = buiten[i] ? 0 : 1;
  return uit;
}

export function delen(masker, breedte, hoogte) {
  const label = new Int32Array(masker.length).fill(-1);
  const lijst = [];
  for (let start = 0; start < masker.length; start++) {
    if (!masker[start] || label[start] >= 0) continue;
    const nummer = lijst.length;
    const pixels = [];
    const rij = [start];
    label[start] = nummer;
    while (rij.length > 0) {
      const i = rij.pop();
      pixels.push(i);
      const x = i % breedte;
      const buren = [
        x > 0 ? i - 1 : -1,
        x < breedte - 1 ? i + 1 : -1,
        i >= breedte ? i - breedte : -1,
        i < breedte * (hoogte - 1) ? i + breedte : -1,
      ];
      for (const j of buren) {
        if (j < 0 || !masker[j] || label[j] >= 0) continue;
        label[j] = nummer;
        rij.push(j);
      }
    }
    lijst.push(pixels);
  }
  return { label, lijst };
}

function randVan(pixels, masker, breedte) {
  return pixels.filter((i) => {
    const x = i % breedte;
    return (
      x === 0 ||
      !masker[i - 1] ||
      !masker[i + 1] ||
      !masker[i - breedte] ||
      !masker[i + breedte]
    );
  });
}

function dichtstePaar(a, b, breedte) {
  let beste = { d: Infinity, van: 0, naar: 0 };
  for (const i of a) {
    const ix = i % breedte;
    const iy = (i - ix) / breedte;
    for (const j of b) {
      const jx = j % breedte;
      const dx = ix - jx;
      const dy = iy - (j - jx) / breedte;
      const d = dx * dx + dy * dy;
      if (d < beste.d) beste = { d, van: i, naar: j };
    }
  }
  return beste;
}

function verbind(masker, breedte, hoogte, midden) {
  const { label, lijst } = delen(masker, breedte, hoogte);
  if (lijst.length < 2) return masker;
  const hoofd = label[midden] >= 0 ? label[midden] : 0;
  const randen = lijst.map((pixels) => randVan(pixels, masker, breedte));
  const vast = [...randen[hoofd]];
  const los = new Set(lijst.keys());
  los.delete(hoofd);
  const necks = doek(breedte, hoogte);
  const ctx = necks.getContext("2d");
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = NEK;
  ctx.lineCap = "round";
  while (los.size > 0) {
    let beste = null;
    for (const deel of los) {
      const paar = dichtstePaar(randen[deel], vast, breedte);
      if (!beste || paar.d < beste.d) beste = { ...paar, deel };
    }
    const punt = (i) => [(i % breedte) + 0.5, Math.floor(i / breedte) + 0.5];
    ctx.beginPath();
    ctx.moveTo(...punt(beste.van));
    ctx.lineTo(...punt(beste.naar));
    ctx.stroke();
    vast.push(...randen[beste.deel]);
    los.delete(beste.deel);
  }
  const data = ctx.getImageData(0, 0, breedte, hoogte).data;
  const uit = masker.slice();
  for (let i = 0; i < uit.length; i++) if (data[i * 4 + 3] > 0) uit[i] = 1;
  return uit;
}

export function papierMasker(inkt, cirkel) {
  const { width: breedte, height: hoogte } = inkt;
  const data = inkt.getContext("2d").getImageData(0, 0, breedte, hoogte).data;
  const kern = new Uint8Array(breedte * hoogte);
  for (let i = 0; i < kern.length; i++) kern[i] = data[i * 4 + 3] > ALFA ? 1 : 0;
  if (cirkel) {
    const r2 = cirkel.r * cirkel.r;
    for (let y = 0; y < hoogte; y++) {
      for (let x = 0; x < breedte; x++) {
        const dx = x + 0.5 - cirkel.x;
        const dy = y + 0.5 - cirkel.y;
        if (dx * dx + dy * dy <= r2) kern[y * breedte + x] = 1;
      }
    }
  }
  const midden = cirkel
    ? Math.floor(cirkel.y) * breedte + Math.floor(cirkel.x)
    : Math.floor(hoogte / 2) * breedte + Math.floor(breedte / 2);
  let masker = groei(kern, breedte, hoogte, RAND);
  masker = verbind(masker, breedte, hoogte, midden);
  masker = krimp(groei(masker, breedte, hoogte, SLUIT), breedte, hoogte, SLUIT);
  return vulGaten(masker, breedte, hoogte);
}

const RICHTING = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

function volgRand(masker, breedte, hoogte, start) {
  const binnen = (x, y) =>
    x >= 0 && y >= 0 && x < breedte && y < hoogte && masker[y * breedte + x] === 1;
  const vooruit = [
    (x, y) => [binnen(x, y), binnen(x, y - 1)],
    (x, y) => [binnen(x - 1, y), binnen(x, y)],
    (x, y) => [binnen(x - 1, y - 1), binnen(x - 1, y)],
    (x, y) => [binnen(x, y - 1), binnen(x - 1, y - 1)],
  ];
  const x0 = start % breedte;
  const y0 = (start - x0) / breedte;
  let x = x0;
  let y = y0;
  let r = 0;
  const punten = [];
  const max = 4 * (breedte + 1) * (hoogte + 1);
  for (let stap = 0; stap < max; stap++) {
    x += RICHTING[r][0];
    y += RICHTING[r][1];
    const [rechts, links] = vooruit[r](x, y);
    const nieuw = links ? (r + 3) % 4 : rechts ? r : (r + 1) % 4;
    if (nieuw !== r) punten.push([x, y]);
    r = nieuw;
    if (x === x0 && y === y0 && r === 0) break;
  }
  return punten;
}

function vereenvoudig(punten, marge) {
  if (punten.length < 4) return punten;
  let ver = 0;
  let beste = 0;
  punten.forEach(([x, y], i) => {
    const d = (x - punten[0][0]) ** 2 + (y - punten[0][1]) ** 2;
    if (d > ver) {
      ver = d;
      beste = i;
    }
  });
  const helft = (lijst) => {
    const houd = new Uint8Array(lijst.length);
    houd[0] = 1;
    houd[lijst.length - 1] = 1;
    const stapel = [[0, lijst.length - 1]];
    while (stapel.length > 0) {
      const [a, b] = stapel.pop();
      const [ax, ay] = lijst[a];
      const [bx, by] = lijst[b];
      const lengte = Math.hypot(bx - ax, by - ay) || 1;
      let max = 0;
      let k = -1;
      for (let i = a + 1; i < b; i++) {
        const [px, py] = lijst[i];
        const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / lengte;
        if (d > max) {
          max = d;
          k = i;
        }
      }
      if (k >= 0 && max > marge) {
        houd[k] = 1;
        stapel.push([a, k], [k, b]);
      }
    }
    return lijst.filter((_, i) => houd[i]);
  };
  const een = helft(punten.slice(0, beste + 1));
  const twee = helft([...punten.slice(beste), punten[0]]);
  return [...een, ...twee.slice(1, -1)];
}

function verdicht(punten, stap) {
  const uit = [];
  punten.forEach(([x, y], i) => {
    const [nx, ny] = punten[(i + 1) % punten.length];
    const n = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / stap));
    for (let k = 0; k < n; k++) uit.push([x + ((nx - x) * k) / n, y + ((ny - y) * k) / n]);
  });
  return uit;
}

function oppervlak(punten) {
  let som = 0;
  punten.forEach(([x, y], i) => {
    const [nx, ny] = punten[(i + 1) % punten.length];
    som += x * ny - nx * y;
  });
  return som / 2;
}

function scheur(punten, { scheur: hoogte, stap }, golf = 0) {
  const lijst = verdicht(punten, stap);
  const n = lijst.length;
  const teken = oppervlak(lijst) > 0 ? 1 : -1;
  const ruis = Array.from({ length: n }, () => Math.random() * 2 - 1);
  const fase = Math.random() * Math.PI * 2;
  return lijst.map(([x, y], i) => {
    const [ax, ay] = lijst[(i - 1 + n) % n];
    const [bx, by] = lijst[(i + 1) % n];
    const lengte = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (teken * (by - ay)) / lengte;
    const ny = (-teken * (bx - ax)) / lengte;
    const glad = (ruis[(i - 1 + n) % n] + 2 * ruis[i] + ruis[(i + 1) % n]) / 4;
    const d = hoogte * (glad + golf * Math.sin(i * 0.21 + fase));
    return [x + nx * d, y + ny * d];
  });
}

function contouren(masker, breedte, hoogte) {
  return delen(masker, breedte, hoogte).lijst.map((pixels) =>
    vereenvoudig(volgRand(masker, breedte, hoogte, pixels[0]), GLAD),
  );
}

function padVan(lijsten) {
  const pad = new Path2D();
  lijsten.forEach((punten) => {
    punten.forEach(([x, y], i) => (i === 0 ? pad.moveTo(x, y) : pad.lineTo(x, y)));
    pad.closePath();
  });
  return pad;
}

export function papierRanden(masker, breedte, hoogte) {
  const wit = groei(masker, breedte, hoogte, WIT.breed);
  return { binnen: contouren(masker, breedte, hoogte), buiten: contouren(wit, breedte, hoogte) };
}

export function tekenPapier(ctx, randen) {
  const buiten = padVan(randen.buiten.map((p) => scheur(p, WIT, WIT.golf)));
  const binnen = padVan(randen.binnen.map((p) => scheur(p, BINNEN)));
  ctx.save();
  ctx.shadowColor = SCHADUW.kleur;
  ctx.shadowBlur = SCHADUW.blur;
  ctx.shadowOffsetX = SCHADUW.x;
  ctx.shadowOffsetY = SCHADUW.y;
  ctx.fillStyle = WIT.kleur;
  ctx.fill(buiten);
  ctx.restore();
  ctx.fillStyle = PAPIER_KLEUR;
  ctx.fill(binnen);
}

export function knipUit(figuur, { inkt = figuur, cirkel = null } = {}) {
  const { width: breedte, height: hoogte } = figuur;
  const randen = papierRanden(papierMasker(inkt, cirkel), breedte, hoogte);
  const uit = doek(breedte * BEELDEN, hoogte);
  const ctx = uit.getContext("2d");
  for (let i = 0; i < BEELDEN; i++) {
    ctx.save();
    ctx.translate(i * breedte, 0);
    ctx.beginPath();
    ctx.rect(0, 0, breedte, hoogte);
    ctx.clip();
    tekenPapier(ctx, randen);
    ctx.drawImage(figuur, 0, 0);
    ctx.restore();
  }
  return uit;
}
