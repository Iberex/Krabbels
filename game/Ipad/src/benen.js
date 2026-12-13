export const EENHEID = 150;
export const DIKTE = 8;
export const BENEN = {
  kort: { hoogte: 0.35, stappen: 4.5, wip: 0.06, plet: 0.05 },
  lang: { hoogte: 0.9, stappen: 1.7, wip: 0.14, plet: 0.09 },
  poten: { hoogte: 0.22, stappen: 8, wip: 0.03, plet: 0.03 },
};

const rand = (x) => -(1 - Math.sqrt(1 - x * x));

export function beenVormen(soort, fase = 0, loopt = 0, heupY = 0) {
  const lijnen = [];
  const poten = [];
  if (soort === "lang") {
    [-0.25, 0.25].forEach((heupX, i) => {
      const stap = fase + i * Math.PI;
      const til = Math.max(0, Math.cos(stap)) * 0.22 * loopt;
      const voetX = heupX + Math.sin(stap) * 0.34 * loopt;
      const voetY = 0.9 - til;
      const boven = heupY + rand(heupX);
      lijnen.push([
        [heupX, boven],
        [(heupX + voetX) / 2 + 0.06 + til * 0.9, (boven + voetY) / 2],
        [voetX, voetY],
        [voetX + 0.2, voetY],
      ]);
    });
  } else if (soort === "poten") {
    [-0.55, -0.2, 0.2, 0.55].forEach((heupX, i) => {
      const stap = fase + (i % 2) * Math.PI;
      const til = Math.max(0, Math.cos(stap)) * 0.07 * loopt;
      const voetX = heupX + Math.sin(stap) * 0.08 * loopt;
      const voetY = 0.17 - til;
      lijnen.push([
        [heupX, heupY + rand(heupX)],
        [voetX, voetY],
      ]);
      poten.push([voetX, voetY]);
    });
  } else {
    [-0.3, 0.3].forEach((heupX, i) => {
      const stap = fase + i * Math.PI;
      const til = Math.max(0, Math.cos(stap)) * 0.1 * loopt;
      const voetX = heupX + Math.sin(stap) * 0.14 * loopt;
      const voetY = 0.35 - til;
      lijnen.push([
        [heupX, heupY + rand(heupX)],
        [voetX, voetY],
        [voetX + 0.14, voetY],
      ]);
    });
  }
  return { lijnen, poten, poot: 0.05 };
}

const PAPIER = { kleur: "#fffaf0", breed: 3.2, schaduw: "rgba(45, 35, 25, 0.22)", verschuif: 0.025 };

function trekLijnen(ctx, vorm, dx = 0, dy = 0) {
  vorm.lijnen.forEach((lijn) => {
    ctx.beginPath();
    lijn.forEach(([x, y]) => ctx.lineTo(x + dx, y + dy));
    ctx.stroke();
  });
  vorm.poten.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, vorm.poot, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function tekenPapierBenen(ctx, vorm) {
  ctx.lineWidth = (DIKTE / EENHEID) * PAPIER.breed;
  ctx.strokeStyle = PAPIER.schaduw;
  trekLijnen(ctx, vorm, PAPIER.verschuif, PAPIER.verschuif * 1.4);
  ctx.strokeStyle = PAPIER.kleur;
  trekLijnen(ctx, vorm);
}

export function tekenBenen(
  ctx,
  soort,
  fase = 0,
  loopt = 0,
  heupY = 0,
  kleur = "#222222",
  papier = false,
) {
  const vorm = beenVormen(soort, fase, loopt, heupY);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (papier) tekenPapierBenen(ctx, vorm);
  ctx.strokeStyle = kleur;
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = DIKTE / EENHEID;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  vorm.lijnen.forEach((lijn) => {
    ctx.beginPath();
    lijn.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  });
  vorm.poten.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, vorm.poot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}
