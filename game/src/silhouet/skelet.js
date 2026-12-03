export const J = {
  hipC: [342, 338],
  neck: [333, 142],
  shR: [378, 160],
  elR: [480, 162],
  wrR: [565, 160],
  shL: [300, 175],
  elL: [195, 175],
  wrL: [110, 176],
  hipR: [372, 338],
  knR: [391, 445],
  anR: [407, 520],
  hipL: [312, 338],
  knL: [295, 445],
  anL: [279, 520],
};

const DEG = 180 / Math.PI;
const armR = (a, b) => Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * DEG;
const armL = (a, b) => Math.atan2(b[1] - a[1], -(b[0] - a[0])) * DEG;
const been = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * DEG;

export const REST = {
  sR: armR(J.shR, J.elR),
  eR: armR(J.elR, J.wrR) - armR(J.shR, J.elR),
  sL: armL(J.shL, J.elL),
  eL: armL(J.elL, J.wrL) - armL(J.shL, J.elL),
  hR: been(J.hipR, J.knR),
  kR: been(J.knR, J.anR) - been(J.hipR, J.knR),
  hL: been(J.hipL, J.knL),
  kL: been(J.knL, J.anL) - been(J.hipL, J.knL),
};

export const KR = 505 / 696;

export const VOETEN = {
  shinL: [
    [238, 561],
    [289, 557],
  ],
  shinR: [
    [446, 561],
    [397, 557],
  ],
};

export function solve(p) {
  const M = {};
  const draai = (ouder, punt, graden) =>
    ouder
      .translate(punt[0], punt[1])
      .rotate(graden)
      .translate(-punt[0], -punt[1]);
  const wortel = new DOMMatrix();

  M.torso = draai(wortel, J.hipC, -(p.b || 0));
  M.head = draai(M.torso.translate(0, (p.head || 0) * KR), J.neck, -(p.n || 0));
  M.upR = draai(M.torso, J.shR, -(p.sR - REST.sR));
  M.loR = draai(M.upR, J.elR, -(p.eR - REST.eR));
  M.upL = draai(M.torso, J.shL, -(p.sL - REST.sL));
  M.loL = draai(M.upL, J.elL, -(p.eL - REST.eL));
  M.thighR = draai(wortel, J.hipR, -(p.hR - REST.hR));
  M.shinR = draai(M.thighR, J.knR, -(p.kR - REST.kR));
  M.thighL = draai(wortel, J.hipL, -(p.hL - REST.hL));
  M.shinL = draai(M.thighL, J.knL, -(p.kL - REST.kL));

  let laag = -Infinity;
  for (const bot in VOETEN) {
    for (const [x, y] of VOETEN[bot]) {
      laag = Math.max(laag, M[bot].transformPoint(new DOMPoint(x, y)).y);
    }
  }
  return { M, laag };
}
