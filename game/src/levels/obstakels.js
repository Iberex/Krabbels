import { gebaren } from "../beweging/gebaren.js";
import { pagina } from "./levels.js";

const HOEK_MARGE = 25;
const SPRONG_GELDIG = 900;
const LOSLATEN = 0.6;

export const SAMEN = "samen";

export const LIJN_DUUR = { gat: 1400, ladder: 1800 };

export const OBSTAKEL_TOETS = {
  gat: "B",
  ladder: "L",
  muur: "UP",
  plafond: "DOWN",
};
export const OBSTAKEL_GELUID = {
  muur: "sprong",
  plafond: "buk",
  gat: "vullen",
  ladder: "vullen",
};

export function verdeelBeurten(obstakels) {
  obstakels.forEach((obstakel, i) => {
    const vorige = obstakels[i - 1];
    obstakel.deel = vorige?.level === obstakel.level ? vorige.deel + 1 : 0;
    obstakel.speler =
      pagina(obstakel.level).samen === obstakel.deel ? SAMEN : obstakel.deel % 2;
  });
}

export function spelersVan(obstakel) {
  return obstakel.speler === SAMEN ? [0, 1] : [obstakel.speler];
}

export function brugHoek(gat) {
  const hoek = Math.atan2(gat.van - gat.naar, gat.rechts - gat.links);
  return (hoek * 180) / Math.PI;
}

export function gebaarGelukt(obstakel, nu) {
  return spelersVan(obstakel).every((s) => {
    if (obstakel.soort === "muur") return nu - gebaren[s].springAt < SPRONG_GELDIG;
    return gebaren[s].bukt;
  });
}

export function houdtVast(obstakel, s = obstakel.speler) {
  const staat = gebaren[s];
  if (obstakel.soort === "ladder") return staat.ladder;
  return (
    staat.armen !== null &&
    Math.abs(staat.armen - brugHoek(obstakel)) < HOEK_MARGE
  );
}

export function vulLijn(vast, houdt, ms) {
  return houdt ? vast + ms : Math.max(0, vast - ms * LOSLATEN);
}
