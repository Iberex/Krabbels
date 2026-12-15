// ?test&einde: meteen naar het echte eindscherm, met een testtekening en een verzonnen tijd.
export function laadDeur() {
  return new Promise((klaar) => {
    const beeld = new Image();
    beeld.onload = () => klaar(beeld);
    beeld.onerror = () => klaar(null);
    beeld.src = new URL("./preview/deur.jpg", import.meta.url).href;
  });
}

export const testTijd = () => Math.round(60000 + Math.random() * 60000);
