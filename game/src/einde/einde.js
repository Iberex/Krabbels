// Het winmoment op het grote scherm: confetti, hun tijd, hun plaats, en Puntje die naar het tweede scherm wijst.
// toon(t) tekent elk moment opnieuw, zonder eigen klok: het spel geeft de tijd, de preview kan spoelen.
import "./einde.css";
import { tijdTekst, taartPad, minuutDeel } from "../hud.js";
import { EINDE } from "./instellingen.js";
import { kroon } from "./kroon.js";
import { deel, klem, veer, zacht } from "./beweging.js";
import { maakSnippers, tekenSnippers } from "./confetti.js";

const PIJL = "M8 62 L112 58 L108 18 L206 92 L110 168 L113 127 L10 122 Z";

export function maakEinde(root) {
  root.classList.add("einde");
  root.innerHTML = `
    <div class="einde-donker"></div>
    <canvas class="einde-confetti" width="1280" height="720"></canvas>
    <div class="einde-kaart">
      <div class="einde-vel papier">
        <svg class="einde-klok" viewBox="-12 -24 102 118">
          <path d="M30 -20 H49 M39.2 -20 V-8" fill="none" stroke="#24367e" stroke-width="9" stroke-linecap="round"/>
          <circle cx="39.2" cy="41" r="46" fill="#fffdf8" stroke="#24367e" stroke-width="7"/>
          <path class="taart" fill="#ff821c"/>
        </svg>
        <b class="einde-tijd"></b>
        <img class="einde-vink" src="/hud/vinkje.svg" alt="" />
      </div>
      <div class="einde-plaats"></div>
    </div>
    <svg class="einde-pijl" viewBox="-14 -4 240 196">
      <path class="schaduw" d="${PIJL}"/><path class="rand" d="${PIJL}"/><path class="vul" d="${PIJL}"/>
    </svg>
    <div class="einde-puntje"></div>`;
  const $ = (naam) => root.querySelector(`.einde-${naam}`);
  const ctx = $("confetti").getContext("2d");
  const taart = root.querySelector(".taart");
  let snippers = [];
  let aantal = -1;

  return {
    puntje: $("puntje"),
    // data: { tijd (ms of null), plaats (nummer of null), record (bool) }
    toon(t, data, inst = EINDE) {
      const weg = 1 - deel(t, inst.terug - 0.5, 0.5);
      const spiegel = inst.kant === "links" ? -1 : 1;
      const heeftTijd = data.tijd > 0;
      root.style.setProperty("--kaart", inst.kaart / 100);
      root.style.setProperty("--puntje", inst.puntje / 100);
      root.classList.toggle("links", spiegel < 0);
      root.classList.toggle("record", Boolean(data.record && heeftTijd));
      root.classList.toggle("zonder-tijd", !heeftTijd);

      $("donker").style.opacity = (inst.donker / 100) * deel(t, inst.feest - 0.5, 0.7) * weg;

      // confetti: één keer bij het feest, en nog eens bij een record
      const nodig = Math.round((inst.confetti / 100) * 130);
      if (nodig !== aantal) {
        aantal = nodig;
        snippers = [maakSnippers(nodig, 7), maakSnippers(nodig, 21)];
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, 1280, 720);
      ctx.setTransform(2 / 3, 0, 0, 2 / 3, 0, 0);
      tekenSnippers(ctx, snippers[0], t - inst.feest, weg);
      if (data.record && heeftTijd) tekenSnippers(ctx, snippers[1], t - inst.plaats, weg);

      // de kaart valt van boven binnen en wipt bij de stempel
      const val = veer(deel(t, inst.tijd - 0.6, 0.6));
      const telt = zacht(deel(t, inst.tijd, inst.tel));
      const klaar = inst.tijd + inst.tel;
      const tik = heeftTijd ? Math.sin(deel(t, klaar, 0.3) * Math.PI) * 0.12 : 0;
      const stempel = deel(t, inst.plaats, 0.28);
      const klap = data.plaats ? Math.sin(deel(t, inst.plaats + 0.2, 0.25) * Math.PI) * 0.05 : 0;
      const wieg = Math.sin(t * 1.6) * 0.8;
      const opzij = zacht(1 - weg);
      $("kaart").style.transform =
        `translate(-50%, -50%) translateY(calc(${(val - 1) * 1100 - opzij * 1100} * var(--u))) rotate(${-2 + wieg}deg) scale(calc(var(--kaart) * ${1 - klap}))`;
      const ms = (data.tijd ?? 0) * telt;
      $("tijd").textContent = tijdTekst(telt >= 1 ? data.tijd : ms);
      $("tijd").style.transform = `scale(${1 + tik})`;
      taart.setAttribute("d", taartPad(klem(telt >= 1 ? minuutDeel(data.tijd) || 0.001 : (ms / 60000) % 1)));

      const plaats = $("plaats");
      plaats.hidden = !data.plaats || !heeftTijd || stempel <= 0;
      if (plaats.dataset.nr !== String(data.plaats)) {
        plaats.dataset.nr = data.plaats;
        plaats.innerHTML = data.plaats ? kroon(data.plaats) : "";
      }
      plaats.style.transform = `rotate(9deg) scale(${1 + (1 - zacht(stempel)) * 1.6})`;
      plaats.style.opacity = klem(stempel * 2);

      // Puntje springt in beeld; de pijl duwt mee naar de kant van het tweede scherm
      const op = veer(deel(t, inst.feest - 0.1, 0.6));
      $("puntje").style.transform = `translateY(calc(${(1 - op + zacht(1 - weg)) * 900} * var(--u))) scaleX(${spiegel})`;
      const pijl = veer(deel(t, inst.wijs, 0.5)) * weg;
      $("pijl").style.transform = `scaleX(${spiegel}) translateX(calc(${Math.sin(t * 5) * 22} * var(--u))) scale(${pijl})`;
    },
    // welke houding Puntje heeft als hij niets zegt (in het spel neemt de stem dit over)
    houding(t, inst = EINDE) {
      if (t >= inst.wijs) return "wijzen";
      return "juichen";
    },
    weg() {
      root.innerHTML = "";
    },
  };
}
