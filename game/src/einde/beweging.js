// Kleine hulpjes: alles aan het einde is een functie van de tijd, zodat de preview kan spoelen.
export const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const deel = (t, van, duur) => klem((t - van) / duur);
export const zacht = (x) => 1 - (1 - x) ** 3;
export function veer(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
}
export function toeval(zaad) {
  let a = zaad;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
