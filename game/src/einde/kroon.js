// Kroon (plaats 1 tot 3: goud, zilver, brons) of een rond papieren label, met de plaats erin.
const KROON = "M8 84 L5 24 L30 46 L52 8 L74 46 L99 24 L96 84 Z";
const ROND = "M52 5 C80 5 97 22 97 48 C97 74 80 90 52 90 C24 90 7 74 7 48 C7 22 24 5 52 5 Z";

export function kroon(plaats) {
  const vorm = plaats <= 3 ? KROON : ROND;
  return `<svg class="kroon" data-rang="${plaats <= 3 ? plaats : "rest"}" viewBox="-6 -4 116 104">
    <path class="rand" d="${vorm}"/><path class="vul" d="${vorm}"/>
    <text x="52" y="${plaats <= 3 ? 78 : 64}" text-anchor="middle" font-size="${plaats <= 3 ? 40 : plaats > 99 ? 38 : 50}">${plaats}</text></svg>`;
}
