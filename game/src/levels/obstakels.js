import { gebaren } from "../beweging/gebaren.js";

const VASTHOUDEN = 200;
const HOEK_MARGE = 25;
const SPRONG_GELDIG = 900;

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
  if (obstakel.soort === "muur") return nu - gebaren.springAt < SPRONG_GELDIG;
  if (obstakel.soort === "plafond") return gebaren.bukt;

  const houding =
    obstakel.soort === "ladder"
      ? gebaren.ladder
      : gebaren.armen !== null &&
        Math.abs(gebaren.armen - brugHoek(obstakel)) < HOEK_MARGE;
  obstakel.vastSinds = houding ? (obstakel.vastSinds ?? nu) : null;
  return houding && nu - obstakel.vastSinds >= VASTHOUDEN;
}
