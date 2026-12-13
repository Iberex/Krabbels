# iPad: geluid, samen aftellen, papier en tutorialrand

Goedgekeurd in de chat op 2026-12-13.

## Waarom

Met twee iPads valt de tweede iPad stil (zinnen overgeslagen), wacht de Krabbel op Puntjes beurt, vertrekken de
twee Krabbels niet samen, lijkt het papier niet uitgeknipt, en is op brede schermen de volgende wereld als blauwe
strook te zien tijdens de tutorial.

## Keuzes

| Onderwerp | Keuze |
| --- | --- |
| Overslaan | Alleen de begroeting (i1 tot i3) als de andere iPad die net (< 20 s) helemaal zei. i4 en alles daarna komt in de wachtrij van de server. Een zin van een stap die het kind al voorbij is, valt weg. |
| Pijlen | Knipperen na 4 s na Start, los van het geluid. Hint volgt wat het kind al koos. |
| Versturen | Tik → server zegt "tel nu" of "wacht op je vriend". Aftellen 3-2-1 met Puntjes stem (l3, l2, l1) zonder beurt, dan "Hop!" en sterretjes, na 1,5 s vliegt de Krabbel weg. "Dit is een Krabbel..." speelt ernaast zonder beurt. |
| Wie is een vriend | Een andere iPad die verbonden is, op Start tikte en nog tekent (pingt). |
| Synchroon | De server stuurt beide iPads op hetzelfde moment één bericht met een korte voorsprong (400 ms). Elke verstuurronde heeft een id; oude berichten worden genegeerd. |
| Wegvallen | Gaat de vriend weg (sluit, stopt, 20 s geen ping), dan krijgt wie wacht meteen de start. Wie zelf even de verbinding verliest, vraagt na het herverbinden opnieuw. Geen antwoord van de server binnen 1,5 s: zelf aftellen. |
| Papier | Vorm = sjablooncirkel ∪ verbrede tekening (zonder armen), losse stukken met een papieren brug aan het geheel, afgerond (closing) voor een natuurlijke overgang, gaten gevuld. Rand: contour met lichte facetten als een schaarknip, dunne papierdikte, zachte schaduw, fijne korrel. Geen papier rond armen en benen. Eerst vijf voorbeelden, pas na akkoord commit. |
| Tutorialrand | Oorzaak: het tutorialpapier stopt op x = 0 en y = 0..450, de camera ziet op andere schermverhoudingen meer. Het papier loopt nu door tot buiten beeld en vervaagt pas als de Krabbel naar de wereld springt. |

## Niet

Geen klokken gelijkzetten tussen iPads, geen nieuwe opnames, geen wijzigingen aan de levels zelf.
