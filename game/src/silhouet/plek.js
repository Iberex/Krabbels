// Waar de silhouetten staan: binnen het beeld en niet over elkaar.
// xs staan van links naar rechts (speler 1 eerst). links/rechts = de randen van wat de camera toont.
// rand = minstens zoveel van het midden van een figuur tot de rand van het beeld,
// tussen = minstens zoveel tussen de middens van twee figuren.
export const RAND = 45; // een figuur in rust is ~70 px breed: 35 px + wat marge
export const TUSSEN = 80;

const klem = (x, min, max) => Math.max(min, Math.min(max, x));

export function klemPlekken(xs, links, rechts, rand = RAND, tussen = TUSSEN) {
  const min = links + rand;
  const max = rechts - rand;
  const uit = xs.map((x) => klem(x, min, max));
  for (let i = 1; i < uit.length; i++) uit[i] = Math.max(uit[i], uit[i - 1] + tussen);
  if (uit.length) uit[uit.length - 1] = Math.min(uit.at(-1), max);
  for (let i = uit.length - 2; i >= 0; i--) uit[i] = Math.min(uit[i], uit[i + 1] - tussen);
  return uit;
}
