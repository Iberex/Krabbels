// De server stuurt elke paar seconden een hartslag. Hoort de iPad niets meer, dan is de wifi weg zonder melding
// (de browser denkt dan nog dat de verbinding OPEN is en "Versturen..." blijft eeuwig staan): opnieuw verbinden.
export const STIL_NA = 9000;
// Na het versturen van een tekening moet de server snel antwoorden ("ontvangen" of "bezig").
export const ONTVANGST_NA = 5000;

// Wordt elke seconde gevraagd. Kwam de vraag veel later dan een seconde, dan stond de pagina zelf vast
// (level laden, iPad in slaapstand): berichten van de server wachten dan nog en tellen niet als stilte.
const VASTGELOPEN = 3000;

export function maakStilteWacht(stilNa = STIL_NA) {
  let laatste = 0;
  let laatsteVraag = null;
  return {
    gehoord(nu) {
      laatste = nu;
    },
    isStil(nu) {
      const vast = laatsteVraag !== null && nu - laatsteVraag > VASTGELOPEN;
      laatsteVraag = nu;
      if (vast) laatste = nu;
      return nu - laatste >= stilNa;
    },
  };
}
