// Het scorebord op het tweede scherm: kroon of plaats, hun Krabbel(s) en hun tijd. Geen namen, geen woorden.
// Krijgt het bericht van de server: { top: [{ id, tijd, krabbels }], laatste: { id, tijd, krabbels, plaats } }.
import "../einde/einde.css";
import { tijdTekst } from "../hud.js";
import { kroon } from "../einde/kroon.js";
import { EINDE } from "../einde/instellingen.js";
import { veer } from "../einde/beweging.js";
import { BENEN, tekenBenen, EENHEID } from "../../Ipad/src/benen.js";

// Een Krabbel stilstaand op zijn benen, zoals krabbel.js hem in het spel tekent.
function maakPortret(krabbel) {
  const beeld = new Image();
  if (krabbel.heel) {
    beeld.src = krabbel.png;
    if (krabbel.filter) beeld.style.filter = krabbel.filter;
    return beeld;
  }
  const doek = document.createElement("canvas");
  beeld.onload = () => {
    const soort = BENEN[krabbel.benen] ? krabbel.benen : "kort";
    const breed = beeld.width / (krabbel.beelden > 1 ? krabbel.beelden : 1);
    const [mx, my] = krabbel.midden ?? [breed / 2, beeld.height / 2];
    doek.width = breed;
    doek.height = Math.max(beeld.height, my + EENHEID * (1 + BENEN[soort].hoogte) + 10);
    const ctx = doek.getContext("2d");
    ctx.save();
    ctx.translate(mx, my + EENHEID);
    ctx.scale(EENHEID, EENHEID);
    tekenBenen(ctx, soort, 0, 0, 0, "#24367e");
    ctx.restore();
    ctx.drawImage(beeld, 0, 0, breed, beeld.height, 0, 0, breed, beeld.height);
  };
  beeld.src = krabbel.png;
  return doek;
}

function maakRij(score, plaats, hun) {
  const rij = document.createElement("div");
  rij.className = `score${hun ? " hun" : ""}${score ? "" : " leeg"}`;
  rij.innerHTML = `<div class="plek">${kroon(plaats)}</div><div class="wie"></div><b>${score ? tijdTekst(score.tijd) : ""}</b>`;
  rij.querySelector(".wie").append(...(score?.krabbels ?? []).map(maakPortret));
  return rij;
}

export function maakScorebord(root) {
  root.classList.add("scorebord-laag");
  const bord = document.createElement("div");
  bord.className = "scorebord papier";
  root.append(bord);
  let hunRij = null;

  return {
    // hun: de laatste score opvallend maken (tijdens het feest)
    vul({ top = [], laatste = null }, { hun = false, rijen = EINDE.rijen } = {}) {
      const eigen = hun ? laatste : null;
      const los = eigen && eigen.plaats > rijen;
      const aantal = los ? rijen - 1 : rijen;
      bord.replaceChildren(
        ...Array.from({ length: aantal }, (_, i) => maakRij(top[i], i + 1, eigen && top[i]?.id === eigen.id)),
      );
      if (los) {
        bord.append(maakRij(eigen, eigen.plaats, true));
        bord.lastChild.classList.add("los");
      }
      bord.style.setProperty("--rijmaat", Math.min(150, 830 / (rijen + (los ? 0.3 : 0))));
      hunRij = bord.querySelector(".hun");
    },
    // in: 0 = buiten beeld, 1 = op zijn plaats
    toon(ver, t, inst = EINDE) {
      bord.classList.toggle("links", inst.bordkant === "links");
      bord.classList.toggle("midden", inst.bordkant === "midden");
      bord.style.visibility = ver <= 0 ? "hidden" : "visible";
      bord.style.transform = `translateY(-50%) translateY(calc(${(veer(ver) - 1) * 1150} * var(--u))) rotate(${1 - ver * 0.6}deg) scale(${inst.bordmaat / 100})`;
      if (!hunRij) return;
      const puls = Math.sin(t * 4);
      hunRij.style.transform = `scale(${1.05 + puls * 0.015}) rotate(${puls * 0.5}deg)`;
      [...hunRij.querySelector(".wie").children].forEach((k, i) => {
        k.style.transform = `translateY(${-Math.abs(Math.sin(t * 6 + i)) * 14}%)`;
      });
    },
  };
}
