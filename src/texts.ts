// Ear Trainer's words in five languages. The bar's own fonts have no accents: these texts are plain ASCII, except the
// names of intervals and chords, which the app draws with its pixel font (src/pixfont.ts) and which keep theirs.

export const LANGS = ["en", "fr", "es", "de", "it"] as const;
export type Lang = (typeof LANGS)[number];

const T: Record<string, [string, string, string, string, string]> = {
  intervals: ["Intervals", "Intervalles", "Intervalos", "Intervalle", "Intervalli"],
  chords: ["Chords", "Accords", "Acordes", "Akkorde", "Accordi"],
  level: ["Level", "Niveau", "Nivel", "Stufe", "Livello"],
  today: ["Today", "Auj.", "Hoy", "Heute", "Oggi"],
  streak: ["days in a row", "jours de suite", "dias seguidos", "Tage am Stueck", "giorni di fila"],
  streak1: ["day in a row", "jour de suite", "dia seguido", "Tag am Stueck", "giorno di fila"],
  menu_hint: ["START: train  Wheel: mode", "START: jouer  Molette: mode", "START: jugar  Rueda: modo", "START: los  Rad: Modus", "START: gioca  Rotella: modo"],
  ask_hint: ["START: again  OK: answer", "START: reecouter  OK: valider", "START: repetir  OK: responder", "START: nochmal  OK: antworten", "START: riascolta  OK: rispondi"],
  wrong_hint: ["Wheel: compare  OK: next", "Molette: comparer  OK: suite", "Rueda: comparar  OK: seguir", "Rad: vergleichen  OK: weiter", "Rotella: confronta  OK: avanti"],
  listen: ["Listen...", "Ecoute...", "Escucha...", "Hoer zu...", "Ascolta..."],
  right: ["Yes!", "Oui !", "Si!", "Ja!", "Si!"],
  wrong: ["It was", "C'etait", "Era", "Es war", "Era"],
  yours: ["Your answer", "Ta reponse", "Tu respuesta", "Deine Antwort", "La tua risposta"],
  playing_right: ["Right answer", "Bonne reponse", "Respuesta correcta", "Richtig waere", "Risposta giusta"],
  new_item: ["New!", "Nouveau !", "Nuevo!", "Neu!", "Nuovo!"],
  all_open: ["All unlocked", "Tout est ouvert", "Todo abierto", "Alles offen", "Tutto aperto"],
  in_row: ["in a row", "de suite", "seguidas", "in Folge", "di fila"],
  goal_done: ["Goal reached!", "Objectif atteint !", "Meta cumplida!", "Ziel erreicht!", "Obiettivo!"],
  up: ["rising", "montant", "subiendo", "steigend", "ascendente"],
  down: ["falling", "descendant", "bajando", "fallend", "discendente"],
  together: ["together", "ensemble", "juntas", "zusammen", "insieme"],
  no_sound: ["No sound: check the volume", "Pas de son : volume ?", "Sin sonido: volumen?", "Kein Ton: Lautstaerke?", "Nessun suono: volume?"],
};

export function tr(key: string, lang: Lang): string {
  const row = T[key];
  if (!row) return key;
  return row[LANGS.indexOf(lang)] || row[0];
}

/** Intervals by semitones (1 to 12): a short label for the grid, and the full name (with accents). */
const INTERVAL_SHORT: Record<Lang, string[]> = {
  en: ["m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7", "P8"],
  fr: ["2m", "2M", "3m", "3M", "4J", "Tri", "5J", "6m", "6M", "7m", "7M", "8ve"],
  es: ["2m", "2M", "3m", "3M", "4J", "Tri", "5J", "6m", "6M", "7m", "7M", "8va"],
  de: ["k2", "g2", "k3", "g3", "r4", "TT", "r5", "k6", "g6", "k7", "g7", "8"],
  it: ["2m", "2M", "3m", "3M", "4G", "Tri", "5G", "6m", "6M", "7m", "7M", "8va"],
};
const INTERVAL_NAME: Record<Lang, string[]> = {
  en: ["Minor 2nd", "Major 2nd", "Minor 3rd", "Major 3rd", "Perfect 4th", "Tritone", "Perfect 5th", "Minor 6th", "Major 6th", "Minor 7th", "Major 7th", "Octave"],
  fr: ["Seconde mineure", "Seconde majeure", "Tierce mineure", "Tierce majeure", "Quarte juste", "Triton", "Quinte juste", "Sixte mineure", "Sixte majeure", "Septième mineure", "Septième majeure", "Octave"],
  es: ["Segunda menor", "Segunda mayor", "Tercera menor", "Tercera mayor", "Cuarta justa", "Tritono", "Quinta justa", "Sexta menor", "Sexta mayor", "Séptima menor", "Séptima mayor", "Octava"],
  de: ["Kleine Sekunde", "Große Sekunde", "Kleine Terz", "Große Terz", "Reine Quarte", "Tritonus", "Reine Quinte", "Kleine Sexte", "Große Sexte", "Kleine Septime", "Große Septime", "Oktave"],
  it: ["Seconda minore", "Seconda maggiore", "Terza minore", "Terza maggiore", "Quarta giusta", "Tritono", "Quinta giusta", "Sesta minore", "Sesta maggiore", "Settima minore", "Settima maggiore", "Ottava"],
};
/** Chords, in the order of CHORD_IDS. */
export const CHORD_IDS = ["maj", "min", "dim", "aug", "dom7", "maj7", "min7"] as const;
const CHORD_SHORT = ["Maj", "min", "dim", "aug", "7", "maj7", "m7"];
const CHORD_NAME: Record<Lang, string[]> = {
  en: ["Major", "Minor", "Diminished", "Augmented", "Dominant 7th", "Major 7th", "Minor 7th"],
  fr: ["Majeur", "Mineur", "Diminué", "Augmenté", "Septième de dominante", "Septième majeure", "Mineur septième"],
  es: ["Mayor", "Menor", "Disminuido", "Aumentado", "Séptima de dominante", "Séptima mayor", "Menor séptima"],
  de: ["Dur", "Moll", "Vermindert", "Übermäßig", "Dominantseptakkord", "Großer Septakkord", "Moll-Septakkord"],
  it: ["Maggiore", "Minore", "Diminuito", "Aumentato", "Settima di dominante", "Settima maggiore", "Minore settima"],
};

/** An item: an interval ("1" to "12" semitones) or a chord ("maj"...). */
export function shortName(item: string, lang: Lang): string {
  const st = Number(item);
  if (st >= 1 && st <= 12) return INTERVAL_SHORT[lang][st - 1];
  const i = (CHORD_IDS as readonly string[]).indexOf(item);
  return i >= 0 ? CHORD_SHORT[i] : item;
}
export function longName(item: string, lang: Lang): string {
  const st = Number(item);
  if (st >= 1 && st <= 12) return INTERVAL_NAME[lang][st - 1];
  const i = (CHORD_IDS as readonly string[]).indexOf(item);
  return i >= 0 ? CHORD_NAME[lang][i] : item;
}
