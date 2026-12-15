import { laadAchtergrond, laadWachtAchtergrond } from "./levels/achtergrond.js";
import { laadEindwereld } from "./onboarding/droomballon.js";

export const GELUIDEN = ["sprong", "buk", "vullen", "foutje", "deur"];

export function laadWachtBestanden(scene) {
  laadWachtAchtergrond(scene);
  scene.load.image("papier", "tutorial/papier.jpg");
}

export function laadSpelBestanden(scene) {
  laadAchtergrond(scene);
  laadEindwereld(scene);
  scene.load.image("papier", "tutorial/papier.jpg");
  scene.load.audio("muziek", "geluid/krabbel-theme.m4a");
  GELUIDEN.forEach((naam) => scene.load.audio(naam, `geluid/${naam}.mp3`));
}

export function naLaden(scene, klaar) {
  if (scene.load.isLoading() || scene.load.list.size > 0) {
    scene.load.once("complete", klaar);
    if (!scene.load.isLoading()) scene.load.start();
    return;
  }
  klaar();
}
