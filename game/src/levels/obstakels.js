import { gebaren } from "../beweging/gebaren.js";

const HOEK_MARGE = 25;
const SPRONG_GELDIG = 900;
const LOSLATEN = 0.6;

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

export function brugHoek(gat) {
  const hoek = Math.atan2(gat.van - gat.naar, gat.rechts - gat.links);
  return (hoek * 180) / Math.PI;
}

export function gebaarGelukt(obstakel, nu) {
  if (obstakel.soort === "muur") return nu - gebaren[0].springAt < SPRONG_GELDIG;
  return gebaren[0].bukt;
}

export function houdtVast(obstakel) {
  if (obstakel.soort === "ladder") return gebaren[0].ladder;
  return (
    gebaren[0].armen !== null &&
    Math.abs(gebaren[0].armen - brugHoek(obstakel)) < HOEK_MARGE
  );
}

export function vulLijn(vast, houdt, ms) {
  return houdt ? vast + ms : Math.max(0, vast - ms * LOSLATEN);
}
