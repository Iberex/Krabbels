import { EINDE } from "../einde/instellingen.js";

// Het tweede scherm volgt het spel. Tijden in seconden.
//   wachten      Krabbelland met het scorebord
//   zwart        het spel loopt
//   krabbelland  Puntje vertelt over Krabbelland: zonder scorebord
//   einde        Puntje wijst: hun Krabbel komt uit de deur, daarna het scorebord met hun rij opvallend
// Het feest duurt hier langer dan op het grote scherm, dus "wachten" moet dan nog even geduld hebben.
export const BORD_NA = EINDE.bord - EINDE.wijs;
export const FEEST_DUUR = EINDE.tvKlaar - EINDE.wijs;

export function maakFase() {
  let fase = "wachten";
  let sinds = 0;
  return {
    // true = er begint een nieuwe fase
    ontvang(nieuw, nu) {
      if (nieuw === fase) return false;
      if (nieuw === "wachten" && fase === "einde" && nu - sinds < FEEST_DUUR) return false;
      fase = nieuw;
      sinds = nu;
      return true;
    },
    stand(nu) {
      if (fase === "einde" && nu - sinds >= FEEST_DUUR) {
        fase = "wachten";
        sinds = nu;
      }
      return {
        fase,
        zwart: fase === "zwart",
        feest: fase === "einde",
        bord: fase === "wachten" || (fase === "einde" && nu - sinds >= BORD_NA),
      };
    },
  };
}
