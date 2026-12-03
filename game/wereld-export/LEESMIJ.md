# Krabbels · wereld (export 2/12/2026)

Alle lagen van de wereld als SVG, klaar om in het spel te zetten. Ontwerp: Figma, teambestand, pagina **FINAL GAME DESIGN**: https://www.figma.com/design/il1fYEYM105y7QyESDm8zu/?node-id=464-2

```
export-wereld/
  levels/       11 lagen voor de 5 levels   + lagen.json
  tutorial/     10 lagen voor start + tutorial + lagen.json
  geometrie.json  loopvlakken, ankers, tekenlijnen, obstakels, deur (levels én tutorial)
```

Kijken hoe het eruitziet: de viewer in `5-demos/wereld-final`.

```bash
python3 -m http.server 5191 --directory 5-demos/wereld-final
```

Open daarna http://localhost:5191. Daar wissel je tussen Levels en Tutorial, en tussen Diepte en Plat.

## Opstelling

**Scherm en coördinaten**
- Het beeld is 1920 × 1080. Alle coördinaten zijn design-px, met y vanaf de bovenkant.
- **Levels:** 5 schermen van 1920 breed. Level *k* (1–5) begint op x = (k − 1) × 1920; het speelvlak is 9600 breed.
- **Tutorial:** 4 schermen (start, T1, T2, T3), samen 7680 breed. De tutorial is een aparte wereld: de overgang naar level 1 regelt de code, de lagen lopen niet in elkaar over.
- Camera: per scherm staat ze stil, en ze schuift pas naar het volgende scherm als de Krabbel de obstakels gedaan heeft.

**Lagen** (van achter naar voor; `lagen.json` bevat dezelfde getallen)

| Bestand | Laag | Diepte-stap | Breedte levels | Breedte tutorial |
|---|---|---|---|---|
| `12-backdrop.svg` | lucht / papier | 5 | 14400 | 11520 |
| `11-bg-layer-4.svg` | verste bergen, bosheuvels | 4 | 13440 | (geen) |
| `10-bg-layer-3.svg` | besneeuwde bergen, verre bomen | 3 | 12480 | 9984 |
| `09-bg-layer-2.svg` | heuvels achter, bomen | 2 | 11520 | 9216 |
| `08-bg-layer-1.svg` | heuvels voor, huizen, hekken, bomen | 1 | 10560 | 8448 |
| `07-overige-foreground.svg` | zon, wolken, bloemen, springpotloden, deur | 0 | 9600 | (geen) |
| `06-obstakels.svg` | water, ravijnen, hangend potlood/blok | 0 | 9600 | 7680 |
| `05-grond.svg` | grond | 0 | 9600 | 7680 |
| `04-gras.svg` | gras | 0 | 9600 | (geen) |
| `03-tekenlijnen.svg` | brug, helling, ladder (krijt op papier) | 0 | 9600 | 7680 |
| `02-anchors.svg` | ankerpunten, liggen bovenop de uiteinden van de tekenlijnen | 0 | 9600 | 7680 |
| `01-papierrand.svg` | scheur tussen tutorial en level 1 (staat op x 7700) | 0 | | 7880 |
| `00-ui.svg` | logo op het startscherm | 0 | | 7680 |

- Elke stap naar achter is **10% breder** dan het speelvlak. De extra breedte zit verdeeld links en rechts (`extra` in `lagen.json`).
- **Plaats een laag op x = −extra**, dan valt ze precies op het ontwerp. Alle lagen zijn 1080 hoog.
- **Diepte (parallax):** in de viewer volgt een laag de camera met factor `f = 1 − 0.08 × stap`. Het speelvlak volgt dus exact, en de backdrop schuift 40% trager. Ze draait rond het midden van de wereld:
  `x = camera × f + (1 − f) × midden`, met midden = (aantal schermen − 1) × 1920 / 2.
  De extra breedte is zo gekozen dat er bij deze factoren nooit een rand in beeld komt.

**Tekenen (belangrijk voor de snelheid)**
- Teken een laag niet als één groot beeld: 14400 px is op een retinascherm te groot, en dan berekent de browser de schaduwen per stuk fout.
- De viewer toont elke laag als **tegels van 1920 breed**: telkens dezelfde SVG, met een andere uitsnede (`bestand.svg#svgView(viewBox(…))`). Zie `5-demos/wereld-final/index.html`.
- De papiertextuur zit als afbeelding in de SVG's, dus elk bestand werkt op zichzelf.
- De schaduwen zijn al gecorrigeerd zodat ze overeenkomen met Figma.

## Geometrie (`geometrie.json`)

De voorgrond van de levels staat **150 px lager** dan in de demo van 29/11. De oude coördinaten in de code kloppen dus niet meer. Gebruik deze:

- `loopvlakken`: waar de Krabbel loopt. Elk loopvlak heeft x0, x1 en y (de bovenkant van het gras, of van het witte blok in de tutorial).
- `ankers`: middelpunten van de ankerpunten.
- `tekenlijnen`:
  - **brug:** van → tot, met de hoogte van de boog
  - **helling:** van → tot
  - **ladder:** de x van beide stijlen, boven en onder
- `obstakels`:
  - **water / ravijn:** x0–x1, met de rand (de bovenkant van de put)
  - **springen:** x0–x1, met de top van de potloden of het blok
  - **bukken:** x0–x1, met de onderkant van het hangende potlood of blok
- `deur` (levels): de plek van de deur op het einde.

In de tutorial staat de voorgrond nog op de oude hoogte (laagste loopvlak 975). Die hoeft niet aan te sluiten op level 1.

## Opnieuw maken na een aanpassing in Figma

1. Figma: de lagen staan in **LAGEN APART** (pagina FINAL GAME DESIGN). Claude maakt er een exportkopie van in de sectie **EXPORT**: de achterste lagen breder, de gelijke kleuren samengevoegd, de papierafbeeldingen tijdelijk vervangen door plaatskleuren.
2. Exporteer elke laag als SVG naar `5-demos/wereld-final/lagen-raw/` of `tutorial-raw/`.
3. `python3 5-demos/wereld-final/bouw.py` maakt de lagen klaar (afmetingen, schaduwen, textuur). Kopieer daarna `lagen/` en `tutorial/` naar deze map.
