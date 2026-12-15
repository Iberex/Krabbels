// Alle drempels om bij te stellen. Hoogtes zijn een deel van de romp (nek tot bekken),
// want die blijft even lang als een kind zich draait. Met ?test zie je de waarden live.
export const GEBAAR = {
  armenWijd: 1.4,
  armenRecht: 55,
  ladderHoek: 50,
  ladderLos: 38,
  bukIn: 0.45, // zo ver moeten de schouders zakken om te bukken
  bukUit: 0.3,
  bukOp: 0.25,
  bukOpDeel: 0.4,
  // Zo lang moet je laag zitten voor het als bukken telt. Landen na een sprong
  // wordt al apart tegengehouden door landTijd.
  bukTijd: 350,
  landTijd: 1300, // landen telt als springen, nooit als bukken (voorheen 900)
  springIn: 0.2, // zo ver moeten de schouders stijgen om te springen
  springUit: 0.08,
  springTijd: 80, // zo lang (en minstens 2 beelden) hoog blijven
  afkoel: 600, // rust na een sprong of buk
  herstel: 1500, // zo lang stijgt de rusthoogte mee nadat je uit een diepe buk overeind komt
  leerTijd: 1000, // zo lang stilstaan voor de rusthouding
  ijkMax: 4000, // beweegt iemand voortdurend, neem de rusthouding dan toch
  volgSnel: 0.04,
  volgTraag: 0.004,
  maxSprong: 900,
  maxBuk: 6000,
  stilMarge: 0.1,
  voordoenTijd: 3000,
  ballonTijd: 3500,
  armenGenade: 300,
};

export function maakGebaren() {
  return {
    armen: null,
    armenAt: -Infinity,
    armenLaatst: null,
    ladder: false,
    hand: false,
    bukt: false,
    springt: false,
    springAt: -Infinity,
    luchtAt: -Infinity,
    hoogte: 0,
    normaal: null,
    rompOffset: null,
    rompKort: 0,
    herstelTot: -Infinity,
    gezienSinds: 0,
    geijkt: false,
    romp: 1,
    hoogSinds: null,
    hoogBeelden: 0,
    vrijVanaf: -Infinity,
    buktSinds: 0,
    diepste: 0,
    laagSinds: null,
    anker: null,
    stilSinds: null,
  };
}

export const gebaren = [maakGebaren(), maakGebaren()];

const graden = (radialen) => (radialen * 180) / Math.PI;
const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function hoekTussen(u, v) {
  const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return graden(Math.acos(Math.max(-1, Math.min(1, cos))));
}

export function leesGebaren(staat, speler, nu) {
  if (!speler) {
    Object.assign(staat, { armen: null, armenAt: -Infinity, armenLaatst: null, ladder: false, hand: false, bukt: false, springt: false, normaal: null, rompOffset: null, rompKort: 0, herstelTot: -Infinity, geijkt: false, hoogte: 0, hoogSinds: null, hoogBeelden: 0, vrijVanaf: -Infinity, laagSinds: null, anker: null, stilSinds: null });
    return;
  }

  const punt = (naam) => ({ x: speler.gewrichten[naam][0], y: speler.gewrichten[naam][1] });
  const hoofd = punt("hoofd");
  const schouderL = punt("schouder_links");
  const schouderR = punt("schouder_rechts");
  const polsL = punt("pols_links");
  const polsR = punt("pols_rechts");

  const breedte = Math.max(1, afstand(schouderL, schouderR));
  const schouders = (schouderL.y + schouderR.y) / 2;

  const gewrichten = Object.values(speler.gewrichten);
  const beweegt =
    staat.anker?.length !== gewrichten.length ||
    gewrichten.reduce(
      (som, [x, y], i) =>
        som + Math.hypot(x - staat.anker[i][0], y - staat.anker[i][1]),
      0,
    ) /
      gewrichten.length >
      GEBAAR.stilMarge * breedte;
  if (beweegt) {
    staat.anker = gewrichten;
    staat.stilSinds = nu;
  }

  const onzeker = (naam) => speler.onzeker?.includes(naam) ?? false;
  const twijfel = onzeker("schouder_links") || onzeker("schouder_rechts");
  const armenOmhoog = polsL.y < hoofd.y && polsR.y < hoofd.y;

  // Hoe veel korter de romp (schouders tot bekken) is dan in rust, als deel van de rompmaat.
  const bekken = speler.gewrichten.bekken;
  if (bekken && !onzeker("bekken") && staat.rompOffset !== null) {
    staat.rompKort = (staat.rompOffset - (bekken[1] - schouders)) / staat.romp;
  } else {
    staat.rompKort = 0;
  }

  if (!staat.geijkt) {
    ijk(staat, speler, punt, breedte, schouders, twijfel || onzeker("bekken"), nu);
  } else {
    volgHoogte(staat, schouders, twijfel, armenOmhoog, nu);
  }

  staat.hand = polsL.y < hoofd.y || polsR.y < hoofd.y;
  const ladderHoek = staat.ladder ? GEBAAR.ladderLos : GEBAAR.ladderHoek;
  staat.ladder = isLadder(ladderHoek, hoofd, [schouderL, polsL], [schouderR, polsR]);
  const geraden = ["pols_links", "pols_rechts"].every((naam) => speler.onzeker?.includes(naam));
  staat.armen =
    staat.ladder || geraden ? null : armenHoek(breedte, [schouderL, polsL], [schouderR, polsR]);
  if (staat.armen !== null) {
    staat.armenAt = nu;
    staat.armenLaatst = staat.armen;
  }
}

// De rusthouding: pas als het kind een tel stilstaat en goed in beeld is. Tot dan geen sprong of buk.
function ijk(staat, speler, punt, breedte, schouders, twijfel, nu) {
  const heeftRomp = speler.gewrichten.nek && speler.gewrichten.bekken;
  const romp = Math.max(1, heeftRomp ? afstand(punt("nek"), punt("bekken")) : breedte * 1.3);
  if (staat.normaal === null) {
    staat.normaal = schouders;
    staat.romp = romp;
    staat.gezienSinds = nu;
    staat.stilSinds = nu;
  }
  staat.normaal += (schouders - staat.normaal) * 0.25;
  if (heeftRomp && !twijfel) {
    const offset = speler.gewrichten.bekken[1] - schouders;
    staat.rompOffset = staat.rompOffset === null ? offset : staat.rompOffset + (offset - staat.rompOffset) * 0.25;
  }
  staat.romp += (romp - staat.romp) * 0.25;
  staat.hoogte = 0;
  const stil = !twijfel && nu - staat.stilSinds >= GEBAAR.leerTijd;
  if (stil || nu - staat.gezienSinds >= GEBAAR.ijkMax) {
    staat.geijkt = true;
    staat.normaal = schouders;
  }
}

function volgHoogte(staat, schouders, twijfel, armenOmhoog, nu) {
  // Net overeind na een buk: de rusthoogte stond nog op de lage schouders. Laat hem meestijgen tot je rechtop staat,
  // anders lijkt opstaan een sprong.
  if (!twijfel && nu < staat.herstelTot && schouders < staat.normaal) staat.normaal = schouders;
  // Onzekere schouders: niets nieuws beslissen, de vorige stand blijft.
  if (!twijfel) staat.hoogte = (staat.normaal - schouders) / staat.romp;
  const vrij = !twijfel && nu >= staat.vrijVanaf;

  // Geen controle op een kortere romp: in een diepe buk lijkt de romp tot 80% korter en is het bekken onbetrouwbaar.
  // Gemeten met de echte Femto: dat filter blokkeerde echte bukken.
  const laag = vrij && staat.hoogte < -GEBAAR.bukIn && nu - staat.luchtAt > GEBAAR.landTijd;
  staat.laagSinds = laag ? (staat.laagSinds ?? nu) : null;

  if (staat.bukt && !twijfel) staat.diepste = Math.max(staat.diepste, schouders);
  const diepte = (staat.diepste - staat.normaal) / staat.romp;
  const opgestaan =
    !twijfel &&
    (staat.diepste - schouders) / staat.romp >
      Math.max(GEBAAR.bukOp, GEBAAR.bukOpDeel * diepte);

  if (!staat.bukt && laag && nu - staat.laagSinds >= GEBAAR.bukTijd) {
    staat.bukt = true;
    staat.buktSinds = nu;
    staat.diepste = schouders;
  } else if (staat.bukt && (staat.hoogte > -GEBAAR.bukUit || opgestaan)) {
    staat.bukt = false;
    staat.vrijVanaf = nu + GEBAAR.afkoel;
    if (staat.hoogte <= -GEBAAR.bukUit) {
      staat.normaal = schouders;
      staat.herstelTot = nu + GEBAAR.herstel;
      staat.hoogte = 0;
      staat.laagSinds = null;
    }
  }

  const hoog = vrij && staat.hoogte > GEBAAR.springIn && !armenOmhoog;
  staat.hoogSinds = hoog ? (staat.hoogSinds ?? nu) : null;
  staat.hoogBeelden = hoog ? staat.hoogBeelden + 1 : 0;

  if (!staat.springt && hoog && staat.hoogBeelden >= 2 && nu - staat.hoogSinds >= GEBAAR.springTijd) {
    staat.springt = true;
    staat.springAt = nu;
  } else if (staat.springt && staat.hoogte < GEBAAR.springUit) {
    staat.springt = false;
    // De sprong eindigt vaak al in de lucht: de landingsknik komt daarna. Reken de landtijd vanaf nu.
    staat.luchtAt = nu;
    staat.vrijVanaf = nu + GEBAAR.afkoel;
  }

  if (staat.springt) {
    staat.luchtAt = nu;
    staat.bukt = false;
    staat.laagSinds = null;
  }

  if (staat.springt && nu - staat.springAt > GEBAAR.maxSprong) {
    staat.springt = false;
    staat.luchtAt = nu;
    staat.vrijVanaf = nu + GEBAAR.afkoel;
    staat.normaal = schouders;
  }
  if (staat.bukt && nu - staat.buktSinds > GEBAAR.maxBuk) {
    staat.bukt = false;
    staat.vrijVanaf = nu + GEBAAR.afkoel;
    staat.normaal = schouders;
  }

  const gewoon = !staat.bukt && !staat.springt && Math.abs(staat.hoogte) < GEBAAR.springUit;
  if (!twijfel && !staat.bukt && staat.laagSinds === null && staat.hoogBeelden === 0) {
    const volg = gewoon ? GEBAAR.volgSnel : GEBAAR.volgTraag;
    staat.normaal += (schouders - staat.normaal) * volg;
  }
}

const hoekAfstand = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

export function houdtHoek(staat, hoek, marge, nu) {
  const recent = nu - staat.armenAt <= GEBAAR.armenGenade;
  const armen = staat.armen ?? (recent ? staat.armenLaatst : null);
  return armen !== null && hoekAfstand(armen, hoek) < marge;
}

function isLadder(grens, hoofd, ...armen) {
  return armen.every(([schouder, pols]) => {
    const omhoog = schouder.y - pols.y;
    const hoek = graden(Math.atan2(omhoog, Math.abs(pols.x - schouder.x)));
    return pols.y < hoofd.y && hoek > grens;
  });
}

function armenHoek(breedte, armA, armB) {
  const [links, rechts] = armA[1].x < armB[1].x ? [armA, armB] : [armB, armA];
  const [schouderL, polsL] = links;
  const [schouderR, polsR] = rechts;

  if (afstand(polsL, polsR) < GEBAAR.armenWijd * breedte) return null;

  const lijn = { x: polsR.x - polsL.x, y: polsR.y - polsL.y };
  const armR = { x: polsR.x - schouderR.x, y: polsR.y - schouderR.y };
  const armL = { x: polsL.x - schouderL.x, y: polsL.y - schouderL.y };
  if (hoekTussen(armR, lijn) > GEBAAR.armenRecht) return null;
  if (hoekTussen(armL, { x: -lijn.x, y: -lijn.y }) > GEBAAR.armenRecht) return null;

  return graden(Math.atan2(-lijn.y, lijn.x));
}
