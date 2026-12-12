import { J, KR, solve } from "./skelet.js";

const MAP = `${import.meta.env.BASE_URL}silhouet/`;
const VULLING = "#5398ff";
const LIJN = "#333333";
const BOTTEN = [
  { m: "torso", a: [342, 316], b: [334, 150], r: 38 },
  { m: "head", a: [333, 132], b: [334, 72], r: 26 },
  { m: "upR", a: J.shR, b: J.elR, r: 9 },
  { m: "loR", a: J.elR, b: [580, 160], r: 9 },
  { m: "upL", a: J.shL, b: J.elL, r: 9 },
  { m: "loL", a: J.elL, b: [92, 178], r: 9 },
  { m: "thighR", a: J.hipR, b: J.knR, r: 17 },
  { m: "shinR", a: J.knR, b: J.anR, r: 14 },
  { m: "thighL", a: J.hipL, b: J.knL, r: 17 },
  { m: "shinL", a: J.knL, b: J.anL, r: 14 },
];
const ZACHT = 3;
const MACHT = 4;
const HOUD = 3;
const STEMPEL_SCHERPTE = 0.16;
const BOCHT_STAPPEN = 8;
const PUNT_AFSTAND = 8;

let figuur = null;

function afstandTotBot([x, y], { a, b, r }) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  return Math.max(0, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - r);
}

function weeg(punt) {
  const sterkste = BOTTEN.map((bot, i) => [
    i,
    1 / (afstandTotBot(punt, bot) + ZACHT) ** MACHT,
  ])
    .sort((a, b) => b[1] - a[1])
    .slice(0, HOUD);
  const som = sterkste.reduce((totaal, [, w]) => totaal + w, 0);
  return sterkste.map(([i, w]) => [i, w / som]);
}

function botMatrices(M) {
  const romp = Math.atan2(M.torso.b, M.torso.a);
  return BOTTEN.map(({ m }) => {
    const x = M[m];
    const verschil = Math.atan2(x.b, x.a) - romp;
    const hoek = romp + Math.atan2(Math.sin(verschil), Math.cos(verschil));
    return [x.a, x.b, x.c, x.d, x.e, x.f, hoek];
  });
}

function vervorm(x, y, gewichten, B) {
  let nx = 0;
  let ny = 0;
  for (const [i, w] of gewichten) {
    const m = B[i];
    nx += w * (m[0] * x + m[2] * y + m[4]);
    ny += w * (m[1] * x + m[3] * y + m[5]);
  }
  return [nx, ny];
}

function maakDoek(breedte, hoogte) {
  const doek = document.createElement("canvas");
  doek.width = breedte;
  doek.height = hoogte;
  return doek;
}

function maakStempel(pad) {
  const doek = maakDoek(
    Math.ceil(196 * STEMPEL_SCHERPTE),
    Math.ceil(204 * STEMPEL_SCHERPTE),
  );
  const g = doek.getContext("2d");
  g.scale(STEMPEL_SCHERPTE, STEMPEL_SCHERPTE);
  g.translate(1, 0);
  g.fillStyle = LIJN;
  g.fill(new Path2D(pad));
  return {
    doek,
    vak: [-1, 0, doek.width / STEMPEL_SCHERPTE, doek.height / STEMPEL_SCHERPTE],
  };
}

function maakPapier(plaatje) {
  const doek = maakDoek(120, 200);
  doek.getContext("2d").drawImage(plaatje, 620, 440, 120, 200, 0, 0, 120, 200);
  return doek;
}

function maakKorrel() {
  const doek = maakDoek(160, 160);
  const g = doek.getContext("2d");
  const beeld = g.createImageData(160, 160);
  for (let i = 0; i < beeld.data.length; i += 4) {
    beeld.data[i + 3] = Math.random() < 0.5 ? 34 : 0;
  }
  g.putImageData(beeld, 0, 0);
  return doek;
}

async function laadFiguur() {
  const data = await (await fetch(`${MAP}silhouet.json`)).json();
  const plaatje = new Image();
  plaatje.src = `${MAP}papier.png`;
  await plaatje.decode();

  figuur = {
    omtrek: data.fill.map(([soort, ...getallen]) => {
      const punten = [];
      for (let i = 0; i < getallen.length; i += 2) {
        const punt = [getallen[i], getallen[i + 1]];
        punten.push({ x: punt[0], y: punt[1], gewichten: weeg(punt) });
      }
      return { soort, punten };
    }),
    stempels: data.stamps.map(([x, y, s, r]) => ({
      x,
      y,
      s,
      r,
      gewichten: weeg([x, y]),
    })),
    stempelMidden: data.stampCentre,
    stempel: maakStempel(data.stamp),
    papier: maakPapier(plaatje),
    korrel: maakKorrel(),
  };
}

laadFiguur().catch((fout) => console.warn("Silhouet niet geladen:", fout));

export function figuurKlaar() {
  return figuur !== null;
}

function maakLijf(B) {
  const lijf = new Path2D();
  for (const { soort, punten } of figuur.omtrek) {
    const q = punten.flatMap((p) => vervorm(p.x, p.y, p.gewichten, B));
    if (soort === "M") lijf.moveTo(...q);
    else if (soort === "L") lijf.lineTo(...q);
    else if (soort === "C") lijf.bezierCurveTo(...q);
    else lijf.closePath();
  }
  return lijf;
}

function tekenPapier(g, lijf, schaal) {
  const papier = g.createPattern(figuur.papier, "repeat");
  papier.setTransform(new DOMMatrix().scale(0.5));
  g.shadowColor = "rgba(70, 50, 25, 0.26)";
  g.shadowOffsetX = 2.5 * schaal;
  g.shadowOffsetY = 3.5 * schaal;
  g.fillStyle = g.strokeStyle = papier;
  g.lineWidth = 15;
  g.stroke(lijf);
  g.fill(lijf);
  g.shadowColor = "transparent";
}

function tekenVulling(g, lijf, plaats, kleur) {
  g.fillStyle = kleur;
  g.fill(lijf);
  const korrel = g.createPattern(figuur.korrel, "repeat");
  korrel.setTransform(plaats.inverse());
  g.fillStyle = korrel;
  g.fill(lijf);
}

function tekenKrijtrand(g, plaats, B) {
  const { a, b, c, d, e, f } = plaats;
  const [vx, vy, vb, vh] = figuur.stempel.vak;
  const [mx, my] = figuur.stempelMidden;
  for (const s of figuur.stempels) {
    let draai = (s.r * Math.PI) / 180;
    for (const [i, w] of s.gewichten) draai += w * B[i][6];
    const [x, y] = vervorm(s.x, s.y, s.gewichten, B);
    const co = Math.cos(draai) * s.s;
    const si = Math.sin(draai) * s.s;
    const px = x - (co * mx - si * my);
    const py = y - (si * mx + co * my);
    g.setTransform(
      a * co + c * si,
      b * co + d * si,
      c * co - a * si,
      d * co - b * si,
      a * px + c * py + e,
      b * px + d * py + f,
    );
    g.drawImage(figuur.stempel.doek, vx, vy, vb, vh);
  }
}

function plaatsFiguur(pose, laag, cx, grond, k, basis) {
  const hoogte = 1 + (pose.stretch || 0);
  return basis
    .translate(cx, grond)
    .scale(k / Math.sqrt(hoogte), k * hoogte)
    .translate(-J.hipC[0], -laag - (pose.lift || 0) * KR);
}

export function tekenFiguur(g, pose, cx, grond, k, kleur = VULLING) {
  const { M, laag } = solve(pose);
  const B = botMatrices(M);
  const basis = g.getTransform();
  const plaats = plaatsFiguur(pose, laag, cx, grond, k, basis);
  const lijf = maakLijf(B);

  g.save();
  g.setTransform(plaats);
  g.lineJoin = g.lineCap = "round";
  tekenPapier(g, lijf, Math.hypot(basis.a, basis.b) * k);
  tekenVulling(g, lijf, plaats, kleur);
  tekenKrijtrand(g, plaats, B);
  g.restore();
}

function bochtPunten(van, [a, b, c]) {
  return Array.from({ length: BOCHT_STAPPEN }, (_, i) => {
    const t = (i + 1) / BOCHT_STAPPEN;
    const u = 1 - t;
    return [0, 1].map(
      (as) =>
        u * u * u * van[as] +
        3 * u * u * t * a[as] +
        3 * u * t * t * b[as] +
        t * t * t * c[as],
    );
  });
}

function maakPaden(B) {
  const paden = [];
  let pad = null;
  for (const { soort, punten } of figuur.omtrek) {
    const q = punten.map((p) => vervorm(p.x, p.y, p.gewichten, B));
    if (soort === "M") paden.push((pad = [q[0]]));
    else if (soort === "L") pad.push(q[0]);
    else if (soort === "C") pad.push(...bochtPunten(pad.at(-1), q));
    else pad.push(pad[0]);
  }
  return paden;
}

const afstand = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lengte = (pad) =>
  pad.reduce((som, p, i) => (i ? som + afstand(pad[i - 1], p) : 0), 0);

function verdeel(pad, stap) {
  return pad.slice(1).reduce(
    (uit, [x, y], i) => {
      const [vx, vy] = pad[i];
      const n = Math.max(1, Math.round(afstand(pad[i], [x, y]) / stap));
      for (let j = 1; j <= n; j++) {
        uit.push([vx + ((x - vx) * j) / n, vy + ((y - vy) * j) / n]);
      }
      return uit;
    },
    [pad[0]],
  );
}

export function figuurOmtrek(pose, cx, grond, k) {
  const { M, laag } = solve(pose);
  const plaats = plaatsFiguur(pose, laag, cx, grond, k, new DOMMatrix());
  const langste = maakPaden(botMatrices(M)).sort(
    (a, b) => lengte(b) - lengte(a),
  )[0];
  const punten = langste.map(([x, y]) => {
    const p = plaats.transformPoint(new DOMPoint(x, y));
    return [p.x, p.y];
  });
  const top = punten.reduce(
    (beste, p, i) => (p[1] < punten[beste][1] ? i : beste),
    0,
  );
  const vanTop = [...punten.slice(top), ...punten.slice(0, top + 1)];
  return verdeel(vanTop, PUNT_AFSTAND * k);
}
