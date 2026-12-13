# Metingen van de Femto-brug

13 december 2026, schoollaptop op netstroom, Femto Bolt (firmware 1.1.3), k4abt 1.1.2 op CUDA, diepte NFOV
unbinned 30 fps. Gemeten met `meet.py` (verbindt als game, 30-40 s per meting). CPU = het brugproces, in procent
van één processorkern. GPU = nvidia-smi, hele kaart (de diepte-engine van de SDK draait daar ook op).

## Voor en na

| | voor (`eb402d5`, kleur uit) | na, iemand speelt | na, niemand (RUST) |
|---|---|---|---|
| berichten naar de game | 28/s | 28-30/s | 5/s |
| tijd tussen berichten p50 / p95 / max | 32 / 40 / 56 ms | 33 / 36 / 54 ms | 200 ms |
| beeld oud bij versturen (p50 / p95) | niet meetbaar in oude brug | 22 / 23 ms | 65-80 ms |
| verwerking in de brug (na de tracker) | niet gemeten | 0,4-1 ms | 0,5 ms |
| CPU brug | 95% | 82-88% | 42-50% |
| GPU | 57% | 57% | 38% |

"Beeld oud bij versturen" = tijd tussen het moment dat het camerabeeld op de laptop binnenkwam en het moment dat
het bericht met dat skelet de deur uitging. Dat is vrijwel helemaal de rekentijd van de body tracker. De tijd
vóór het binnenkomen (belichting, USB, dieptebeeld berekenen) kan je niet meten zonder gedeelde klok met de camera.

In RUST is één beeld ouder (65-80 ms) omdat de GPU terugschakelt als hij weinig werk heeft. Dat telt alleen voor
het allereerste beeld van iemand die binnenstapt: vanaf dat beeld staat de brug meteen op volle snelheid.
Binnenstappen tot het eerste skelet in de game: maximaal 200 ms (wachten op het volgende rustbeeld) + ~80 ms.

De oude brug deed camera en tracker na elkaar: als één ronde langer dan 33 ms duurde (p95 40 ms, max 56 ms),
bleef er een ouder camerabeeld in de wachtrij liggen en kreeg de tracker dat oude beeld. De nieuwe brug gooit
zulke oude beelden weg ("oud weg" in de statusregel; in de metingen 0 tot 4, alleen bij het opstarten).

## Hoeveel keer per seconde tracken tijdens het spel? (de 15 fps-vraag)

Met `KRABBELS_FEMTO_RUST_NA=100000` (nooit rusten) en `KRABBELS_FEMTO_FPS`:

| tracker | berichten | tussen p50 / p95 | beeld oud p50 | CPU brug | GPU |
|---|---|---|---|---|---|
| elk beeld (30) | 28/s | 33 / 36 ms | 22 ms | 82% | 57% |
| 20 | 18,6/s | 55 / 74 ms | 23 ms | 61% | 39% |
| 15 | 14/s | 66 / 78 ms | 30 ms | 62% | 40% |

Conclusie: **standaard blijft elk camerabeeld (30/s)**.

- 15 spaart evenveel als 20, maar is trager: de GPU klokt terug, dus elk beeld duurt zelfs langer (30 ms i.p.v.
  22). Een beweging wordt gemiddeld ~17 ms later opgemerkt door het grotere gat, plus 8 ms rekentijd: samen
  ~25 ms extra, en een sprong van 300 ms heeft maar 4-5 metingen in plaats van 9.
- 20 is het beste compromis als het moet: ~20 procentpunt minder CPU en GPU, ~8 ms extra vertraging gemiddeld.
  Gebruik het als de game hapert omdat de GPU vol zit, of op batterij:
  in de omgeving van de launcher `KRABBELS_FEMTO_FPS=20` zetten.
- De winst zit vooral in de rust-stand: daar speelt niemand, dus vertraging maakt niet uit.

## Wat de rust-stand niet wegneemt

In RUST blijft de camera op 30 fps draaien: de SDK rekent dan nog altijd elk dieptebeeld uit (~40-50% van een
kern en ~38% GPU). Dat kan alleen weg door de camera te stoppen of op 5 fps te zetten, maar dan duurt het
herstarten ~1-2 s (gemeten bij het aan/uit zetten van de kleur), en precies die vertraging bij het binnenstappen
wilden we vermijden. Daarom niet gedaan.

## Nog te testen met iemand voor de camera

Vandaag liep er af en toe iemand door het beeld (zie "met speler" in de metingen), maar geen gerichte test:

- binnenstappen: tijd tot "Tracker op volle snelheid" in het log en tot het silhouet in de game verschijnt;
- armen wijd, armen omhoog/omlaag, springen, bukken (nu 250 ms), snel wisselen;
- even uit beeld en terug ("Tracking terug na ... ms" in het log);
- een spel van 15+ minuten: statusregels blijven 28-30/s, "beeld oud" blijft ~22 ms, geen groeiend geheugen.
