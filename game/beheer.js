// Beheer vanuit de launcher: de Krabbels van vandaag tonen en er één verwijderen.

// De Krabbels van vandaag (het id begint met het tijdstip waarop ze in de wereld kwamen).
export function vanVandaag(lijst, nu = new Date()) {
  return lijst
    .map((krabbel) => ({ krabbel, tijd: Number.parseInt(krabbel.id, 10) }))
    .filter(({ tijd }) => Number.isFinite(tijd) && new Date(tijd).toDateString() === nu.toDateString())
    .map(({ krabbel, tijd }) => ({ id: krabbel.id, png: krabbel.png, tijd }));
}

// Eén Krabbel weg: uit de wereld en uit de scores. Een score zonder Krabbels meer verdwijnt mee
// (een score zonder Krabbels door het snoeien buiten de top 10 blijft gewoon staan).
export function verwijderKrabbel(id, { bewoners, scores }) {
  return {
    bewoners: bewoners.filter((krabbel) => krabbel.id !== id),
    scores: scores.flatMap((score) => {
      if (score.id !== id && !score.krabbels?.some((krabbel) => krabbel.id === id)) return [score];
      const krabbels = (score.krabbels ?? []).filter((krabbel) => krabbel.id !== id);
      return krabbels.length ? [{ ...score, krabbels }] : [];
    }),
  };
}
