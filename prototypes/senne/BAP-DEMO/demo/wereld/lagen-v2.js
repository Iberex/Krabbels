// De nieuwe levels (Figma FINAL GAME DESIGN, export 3/12): elke laag is een SVG, getoond als tegels van 1920 breed
// (uitsneden van dezelfde SVG via #svgView, zoals in 5-demos/wereld-final). Ze liggen als HTML achter het canvas;
// het canvas tekent erbovenop de tutorial, de tekenlijnen, de ankers, Puntje en de Krabbel.
// Diepte: elke laag naar achter volgt de camera trager, f = 1 - 0.08 x stap, rond het midden van de levels.
const TEGEL = 1920;
// die tekent het spel zelf: Puntje tekent het krijt (03b) in, het sjabloon (03a) staat hier; de papierrand en het logo (dat beweegt) staan op het canvas
const NIET = ["03-tekenlijnen.svg", "03b-krijt.svg", "02-anchors.svg", "01-papierrand.svg", "00-ui.svg"];

// vanaf: wereld-x waar deze lagen beginnen; tot: enkel tonen links van deze wereld-x (de tutorial), anders rechts van vanaf
export async function maakLagenV2({ stage, voor, midden = voor, map, vanaf, schermen, tot = null }) {
  const MIDDEN = ((schermen - 1) * 1920) / 2;
  const maakDoos = (voorWie) => {
    const d = document.createElement("div");
    d.className = "lagen-v2";
    Object.assign(d.style, { position: "absolute", left: 0, top: 0, width: "1920px", height: "1080px", transformOrigin: "0 0", pointerEvents: "none" });
    stage.insertBefore(d, voorWie);
    return d;
  };
  const dozen = [maakDoos(midden), maakDoos(voor)];
  const lijst = (await (await fetch(`${map}/lagen.json`)).json()).filter((l) => !NIET.includes(l.bestand));
  const wacht = [];
  const lagen = lijst.map((l) => {
    const el = document.createElement("div");
    Object.assign(el.style, { position: "absolute", top: 0, left: -l.extra + "px", width: l.breedte + "px", height: "1080px", willChange: "transform" });
    const s = l.vb[0] / l.breedte;
    for (let x = 0; x < l.breedte; x += TEGEL) {
      const w = Math.min(TEGEL, l.breedte - x), img = new Image();
      img.alt = ""; img.draggable = false;
      Object.assign(img.style, { position: "absolute", top: 0, left: x + "px", width: w + "px", height: "1080px" });
      img.src = `${map}/${l.bestand}#svgView(viewBox(${(x * s).toFixed(3)},0,${(w * s).toFixed(3)},${l.vb[1]});preserveAspectRatio(none))`;
      el.appendChild(img); wacht.push(img.decode().catch(() => {}));
    }
    dozen[l.stap > 0 ? 0 : 1].appendChild(el);
    return { el, f: 1 - 0.08 * l.stap, x: null };
  });
  await Promise.all(wacht);

  let K = 1;
  const meet = () => { K = stage.clientWidth / 1920; };
  new ResizeObserver(meet).observe(stage); meet();
  let zicht = true;
  return {
    // cx = linkerrand van het beeld (wereld-px), z = zoom, cy = bovenrand; plat = zonder diepte (hele wereld)
    zet(cx, z, cy, aan, plat) {
      const lx = cx - vanaf;
      aan = aan && (tot === null ? lx + 1920 / z > 0 : cx < tot);
      if (aan !== zicht) { zicht = aan; for (const d of dozen) d.style.visibility = aan ? "visible" : "hidden"; }
      if (!aan) return;
      const vorm = `scale(${K * z}) translateY(${-cy}px)`;
      // levels: links van het begin niets tonen; tutorial: rechts van "tot" niets (daar liggen de levels)
      const L = tot === null ? Math.max(0, -lx) : -99999, R = tot === null ? 99999 : tot - cx;
      const knip = `polygon(${L}px -9999px, ${R}px -9999px, ${R}px 9999px, ${L}px 9999px)`;
      for (const d of dozen) { d.style.transform = vorm; d.style.clipPath = knip; }
      for (const l of lagen) {
        const e = plat ? lx : lx * l.f + (1 - l.f) * MIDDEN;
        const r = Math.round(e * 2) / 2; // halve pixels: geen trillende naden tussen de tegels
        if (r !== l.x) { l.x = r; l.el.style.transform = `translate3d(${-r}px,0,0)`; }
      }
    },
  };
}
