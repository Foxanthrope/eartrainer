/**
 * A small pixel font for the child's first name. The bar's own fonts have no accented letters (é shows as an empty
 * box), and "Léa" or "Zoé" should not lose their accent. Each line is 11 pixels high:
 * rows 0-1 accents on capitals, rows 2-8 capitals and tall letters, rows 4-8 small letters, rows 9-10 below the line.
 * Small letters carry their accent on rows 1-2.
 */

// Letters, packed to keep the memory small (the bar has little): the width, then one character per row from the top of
// the capitals (row 2) down, each a row's pixels as a number in base 32 (left pixel = highest bit). Missing rows are empty.
const G: Record<string, string> = { "0": "5ehjlphe", "1": "32622227", "2": "5eh1248v", "3": "5u11e11u", "4": "526aiv22", "5": "5vgu11he", "6": "5egguhhe", "7": "5v124888", "8": "5ehhehhe", "9": "5ehhf11e", "A": "5ehhvhhh", "B": "5uhhuhhu", "C": "5ehggghe", "D": "5uhhhhhu", "E": "5vgguggv", "F": "5vgguggg", "G": "5ehgnhhf", "H": "5hhhvhhh", "I": "37222227", "J": "572222ic", "K": "5hikokih", "L": "5ggggggv", "M": "5hrllhhh", "N": "5hhpljhh", "O": "5ehhhhhe", "P": "5uhhuggg", "Q": "5ehhhlid", "R": "5uhhukih", "S": "5ehge1he", "T": "5v444444", "U": "5hhhhhhe", "V": "5hhhhha4", "W": "5hhhllrh", "X": "5hha4ahh", "Y": "5hha4444", "Z": "5v1248gv", "Ø": "5ejlllpe", "Ł": "5ggkoggv", "a": "40061797", "b": "488e999e", "c": "40078887", "d": "41179997", "e": "40069f87", "f": "33474444", "g": "4007999716", "h": "488e9999", "ı": "10011111", "ȷ": "3001111152", "k": "4889aca9", "l": "22222221", "m": "500qllll", "n": "400e9999", "o": "40069996", "p": "400e999e88", "q": "4007999711", "r": "400bc888", "s": "4007861e", "t": "30474443", "u": "40099997", "v": "500hhaa4", "w": "500hhlla", "x": "40099699", "y": "4009999716", "z": "400f168f", "ß": "4699a99a", "ø": "4007bdde", "ł": "32236221", " ": "2", "!": "11111101", "¡": "1001011111", "?": "5eh12404", "¿": "5004048ghe", "-": "300007", "'": "111", ".": "10000001", ",": "200000012", "\"": "355", "#": "50avava", "$": "54fke5u4", "%": "5op248j3", "&": "5cik8lid", "(": "21222221", ")": "22111112", "*": "504lel4", "+": "50044v44", "/": "5122488g", ":": "10001001", ";": "200010012", "<": "41248421", "=": "4000f0f", ">": "48421248", "@": "5ehnlmgf", "[": "23222223", "\\": "5g884221", "]": "23111113", "^": "325", "_": "40000000f", "`": "221", "{": "31224221", "|": "111111111", "}": "34221224", "~": "40005a", "€": "578u8u87", "«": "5005aka5", "»": "500ka5ak", "°": "3252" };
const B32 = "0123456789abcdefghijklmnopqrstuv";

// Accents: a small pattern above (rows 1-2 on small letters, 0-1 on capitals) or below the letter (rows 9-10).
const MARK: Record<string, string[]> = {
  acute: [".#", "#."],
  grave: ["#.", ".#"],
  circ: [".#.", "#.#"],
  caron: ["#.#", ".#."],
  diaer: ["", "#.#"],
  tilde: [".#.#", "#.#."],
  ring: ["##", "##"],
  dot: ["", "#"],
  breve: ["#..#", ".##."],
  dacute: [".#.#", "#.#."],
  macron: ["", "###"],
  cedil: [".#", "#."],
  ogonek: ["#.", ".#"],
  comma: ["#", "#"],
};
// The accent marks by letter, in the order of ACC's third characters.
const MARKS = ["acute", "grave", "circ", "caron", "diaer", "tilde", "ring", "dot", "breve", "dacute", "macron", "cedil", "ogonek", "comma"];
const BELOW: Record<string, boolean> = { cedil: true, ogonek: true, comma: true };
// The accented letters, three characters each: the letter, the letter underneath, its accent (A = MARKS[0]...).
const ACC = "áaAéeAíıAóoAúuAýyAćcAńnAśsAźzAĺlAŕrAÁAAÉEAÍIAÓOAÚUAÝYAĆCAŃNAŚSAŹZAĹLAŔRAàaBèeBìıBòoBùuBÀABÈEBÌIBÒOBÙUBâaCêeCîıCôoCûuCĉcCĝgCĥhCĵȷCŝsCŵwCŷyCÂACÊECÎICÔOCÛUCĈCCĜGCĤHCĴJCŜSCŴWCŶYCäaEëeEïıEöoEüuEÿyEÄAEËEEÏIEÖOEÜUEŸYEãaFñnFõoFÃAFÑNFÕOFåaGůuGÅAGŮUGčcDďdDěeDňnDřrDšsDťtDžzDČCDĎDDĚEDŇNDŘRDŠSDŤTDŽZDiıHżzHėeHġgHjȷHŻZHĖEHĠGHİIHăaIğgIŭuIĂAIĞGIŬUIőoJűuJŐOJŰUJāaKēeKīıKōoKūuKĀAKĒEKĪIKŌOKŪUKçcLşsLţtLÇCLŞSLŢTLąaMęeMįiMųuMĄAMĘEMĮIMŲUMșsNțtNȘSNȚTN";
/** The letter underneath and the accent of an accented letter, or null. */
function accOf(ch: string): [string, string] | null {
  for (let i = ACC.indexOf(ch); i >= 0; i = ACC.indexOf(ch, i + 1)) if (i % 3 === 0) return [ACC[i + 1], MARKS[ACC.charCodeAt(i + 2) - 65]];
  return null;
}

// Letters this font writes as two (or with a simpler shape).
const SUB: Record<string, string> = {
  "æ": "ae", "Æ": "AE", "œ": "oe", "Œ": "OE", "đ": "d", "Đ": "D", "ð": "d", "Ð": "D", "þ": "th", "Þ": "Th",
  "’": "'", "‘": "'", "ʼ": "'", "“": '"', "”": '"', "„": '"', "…": "...", "–": "-", "—": "-", "×": "x",
};
/** Every character the font writes, and the ones it writes as others: a web page can clean text the same way. */
export const PIX_CHARS = () => {
  let s = Object.keys(G).join("");
  for (let i = 0; i < ACC.length; i += 3) s += ACC[i];
  return s;
};
export const PIX_SUB = () => SUB;

const H = 11;

/** Can this font write the character? */
export function pixHas(ch: string): boolean {
  return !!(G[ch] || accOf(ch) || SUB[ch]);
}

/** Keeps the letters this font can write (others dropped), spaces tidied, at most max characters. */
export function pixClean(s: string, max: number): string {
  let src = String(s);
  // "e" + a separate accent (some phone keyboards) becomes one letter
  try {
    src = src.normalize("NFC");
  } catch {
    // no normalize on this engine: the separate accents are dropped below
  }
  let out = "";
  for (const ch of src) {
    if (G[ch] || accOf(ch)) out += ch;
    else if (SUB[ch]) out += SUB[ch];
    else if (/\s/.test(ch)) out += " ";
  }
  out = out.replace(/ +/g, " ").trim();
  const chars = Array.from(out);
  return chars.length > max ? chars.slice(0, max).join("").trim() : out;
}

type Cell = { rows: string[]; w: number };
function cell(ch: string): Cell | null {
  if (SUB[ch]) {
    const parts = Array.from(SUB[ch]).map(cell).filter((c): c is Cell => !!c);
    if (!parts.length) return null;
    const rows: string[] = [];
    for (let r = 0; r < H; r++) rows.push(parts.map((p) => p.rows[r]).join("."));
    return { rows, w: rows[0].length };
  }
  const acc = accOf(ch);
  const packed = G[acc ? acc[0] : ch];
  if (!packed) return null;
  let w = Number(packed[0]);
  const rows: string[] = [];
  for (let r = 0; r < H; r++) rows.push(".".repeat(w));
  for (let i = 1; i < packed.length; i++) {
    const v = B32.indexOf(packed[i]);
    let line = "";
    for (let b = w - 1; b >= 0; b--) line += v & (1 << b) ? "#" : ".";
    rows[i + 1] = line;
  }
  if (acc) {
    const m = MARK[acc[1]];
    const cap = acc[0] >= "A" && acc[0] <= "Z";
    const top = BELOW[acc[1]] ? 9 : cap ? 0 : 1;
    let mw = Math.max(...m.map((r) => r.length));
    let pat = m;
    // a narrow letter (í) widens to hold its accent
    if (mw > w) {
      const pad = mw - w, l = Math.floor(pad / 2);
      for (let r = 0; r < H; r++) rows[r] = ".".repeat(l) + rows[r] + ".".repeat(pad - l);
      w = mw;
    }
    // two dots sit on the stems of a 4-wide letter (ü), centred otherwise
    if (acc[1] === "diaer" && w === 4) { pat = ["", "#..#"]; mw = 4; }
    // the dot of j sits on its stem, the ogonek on the right
    const x0 = acc[1] === "ogonek" || acc[0] === "ȷ" ? Math.max(0, w - mw) : Math.max(0, Math.floor((w - mw + 1) / 2));
    pat.forEach((line, i) => {
      const r = top + i;
      const chars = rows[r].split("");
      for (let k = 0; k < line.length; k++) if (line[k] === "#" && x0 + k < w) chars[x0 + k] = "#";
      rows[r] = chars.join("");
    });
  }
  return { rows, w };
}

/** How wide a line is, in pixels (scale 1). */
export function pixWidth(s: string): number {
  let w = 0, n = 0;
  for (const ch of s) {
    const c = cell(ch);
    if (c) { w += c.w; n++; }
  }
  return n ? w + n - 1 : 0;
}

/** The line as rows of "#" and "." (11 rows), cut at maxW pixels, rows left empty above and below removed if asked. */
export function pixGrid(s: string, scale: number, maxW = 9999): string[] {
  const rows: string[] = [];
  for (let r = 0; r < H; r++) rows.push("");
  let first = true;
  for (const ch of s) {
    const c = cell(ch);
    if (!c) continue;
    if ((rows[0].length + (first ? 0 : 1) + c.w) * scale > maxW) break;
    for (let r = 0; r < H; r++) rows[r] += (first ? "" : ".") + c.rows[r];
    first = false;
  }
  if (!rows[0].length) return [];
  const out: string[] = [];
  for (const row of rows) {
    let line = "";
    for (const p of row) line += p.repeat(scale);
    for (let k = 0; k < scale; k++) out.push(line);
  }
  return out;
}

/** The same text without accents, for the bar's own fonts (which have none): "Łucja Ștefan" -> "Lucja Stefan". */
export function pixAscii(s: string): string {
  let out = "";
  for (const ch of pixClean(s, 100000)) {
    if (ch >= " " && ch <= "~") out += ch;
    else if (accOf(ch)) {
      const base = (accOf(ch) as [string, string])[0];
      out += base === "ı" ? "i" : base === "ȷ" ? "j" : base;
    }
    else if (ch === "ø") out += "o";
    else if (ch === "Ø") out += "O";
    else if (ch === "ł") out += "l";
    else if (ch === "Ł") out += "L";
    else if (ch === "ß") out += "ss";
    else if (ch === "«" || ch === "»") out += '"';
    else if (ch === "€") out += "EUR";
    else if (ch === "°") out += "o";
    else if (ch === "¡" || ch === "¿") out += "";
  }
  return out.replace(/ +/g, " ").trim();
}

