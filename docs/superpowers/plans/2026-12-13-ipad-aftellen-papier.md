# iPad geluid, aftellen, papier en tutorialrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Twee iPads die elkaar niet stilzetten, samen aftellen, een echt uitgeknipte Krabbel en een tutorial zonder blauwe strook.

**Architecture:** De server (game/server.js) blijft de scheidsrechter: beurten voor Puntje en nu ook het aftelmoment. De iPad
(game/Ipad/src) toont het aftellen en het wachtscherm. Het papier wordt één keer gebakken bij het versturen (papier.js).
De tutorialrand zit in achtergrond.js en GameScene.js.

**Tech Stack:** Node + ws, vanilla JS op de iPad, Phaser 4, node:test, headless Chrome via CDP voor de browsertests.

**Spec:** docs/superpowers/specs/2026-12-13-ipad-aftellen-papier-design.md

## Global Constraints

- Geen codecommentaar. Nederlandse namen zoals de rest van de code.
- Commits lokaal, nooit pushen. Papier pas committen na akkoord op de voorbeelden.
- Geluid blokkeert nooit tekenen, tikken, animaties of het vertrek.

## Review Focus

- Vriend die op Start tikte maar de iPad laat liggen: na 60 s stil gaat die iPad naar start ("gestopt"), wie wacht begint dan te tellen.
- Dubbel tikken op Versturen: één aftelronde, één tekening.
- Herverbinden tijdens het wachten: opnieuw vragen met dezelfde ronde, geen tweede aftellen.
- Bijna lege tekening: er komt altijd een volle papieren cirkel.
- Heel brede (21:9) en hoge (4:3) schermen op elke tutorialpagina en tijdens de sprong.

---

### Task 1: Zinnen niet meer overslaan (puntje.js, ipad.js)

- [ ] `zeg(groep, bijZin, geldig)`: geldig() wordt na het wachten op de beurt gecontroleerd; false → niet zeggen.
- [ ] Alleen i1-i3 van ipadStart vallen weg als de andere iPad "ipadGroet" af meldde < 20 s geleden. OVERSLAAN en GEDEELD weg.
- [ ] Pijlen: 4 s na Start de volgende hint (benen → armen → volgende), los van het geluid.
- [ ] Browsertest met twee iPads tegen een echte server: begroeting één keer, i4 en i5 op beide iPads.
- [ ] Commit `fix(audio): only skip the greeting the other iPad just said`.

### Task 2: Aftellen via de server (server.js, test/aftellen.test.js)

- [ ] Berichten: iPad → `{type:"klaar", ronde}`; server → `{type:"aftelwacht", ronde}` of `{type:"aftellen", ronde, over:400, samen}`.
- [ ] Tests: alleen → meteen; twee actief → wacht tot beide; vriend sluit/gestopt → start; dubbel klaar → één start; ronde komt terug.
- [ ] Commit `feat(countdown): let the server start the send countdown`.

### Task 3: Aftellen en wachtscherm op de iPad (ipad.js, puntje.js, style.css, index.html)

- [ ] Versturen → klaar → wachtscherm (eigen Krabbel links, vriend die getekend wordt rechts) of 3-2-1 met l3/l2/l1 zonder beurt, dan Hop, na 1,5 s weg.
- [ ] Geen antwoord binnen 1,5 s → zelf tellen. Herverbinden → klaar opnieuw sturen.
- [ ] Browsertest: alleen, samen, wachten + vriend weg, dubbel tikken.
- [ ] Commit `feat(countdown): count down together before the Krabbel leaves`.

### Task 4: Tutorial zonder blauwe strook (achtergrond.js, GameScene.js)

- [ ] Tutorialpapier niet afknippen op x = 0 zolang de wereld verborgen is, papier ook boven/onder; bij de sprong vervaagt het.
- [ ] Screenshots 16:9, 21:9, 4:3 op de drie pagina's en tijdens de sprong.
- [ ] Commit `fix(tutorial): keep the next world hidden until the jump`.

### Task 5: Papier (papier.js, ipad.js, benen.js, krabbel.js, Waitscreen.js)

- [ ] Vorm: cirkel ∪ verbrede inkt zonder armen, losse stukken verbonden, closing, gaten dicht, contour met facetten.
- [ ] Benen zonder papier.
- [ ] Vijf voorbeelden tonen, wachten op akkoord, dan pas commit.
