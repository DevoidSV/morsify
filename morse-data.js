/**
 * Morsify — International Morse Code definitions, word banks, and adaptive selection helpers.
 */

const MORSE_LETTERS = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
};

const MORSE_NUMBERS = {
  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",
};

const MORSE_MAP = { ...MORSE_LETTERS, ...MORSE_NUMBERS };

const REVERSE_MORSE_MAP = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([char, code]) => [code, char])
);

const ALL_LETTERS = Object.keys(MORSE_LETTERS);
const ALL_NUMBERS = Object.keys(MORSE_NUMBERS);

const POOL_PRESETS = {
  all_letters: {
    label: "All Letters (A–Z)",
    chars: ALL_LETTERS,
  },
  basics: {
    label: "Core Basics",
    chars: ["E", "T", "A", "I", "N", "M", "S", "O", "R", "K"],
  },
  tricky: {
    label: "Tricky & Long",
    chars: ["B", "C", "F", "H", "J", "L", "P", "Q", "V", "X", "Y", "Z"],
  },
  confusables: {
    label: "Confusable Pairs",
    chars: ["B", "V", "H", "S", "F", "L", "G", "W", "P", "X", "Q", "Y"],
  },
};

// Official 16 words from Keep Talking and Nobody Explodes (Morse Code module)
const KTANE_WORDS = [
  "SHELL",
  "HALLS",
  "SLICK",
  "TRICK",
  "BOXES",
  "LEAKS",
  "STROBE",
  "BISTRO",
  "FLICK",
  "BOMBS",
  "BREAK",
  "BRICK",
  "STEAK",
  "STING",
  "VECTOR",
  "BEATS",
];

// Broad set of crisp 3–5 letter words for general Send, Receive, and Blinking Light drills
const COMMON_WORDS = [
  "THE", "AND", "FOR", "ARE", "NOT", "YOU", "ALL", "CAN", "HAD", "HER",
  "WAS", "ONE", "OUR", "OUT", "DAY", "GET", "HAS", "HIM", "HIS", "HOW",
  "SOS", "CODE", "WAVE", "SEND", "COPY", "OVER", "TEST", "FAST", "SLOW",
  "LAMP", "GLOW", "DASH", "TONE", "ECHO", "GRID", "TIME", "WIRE", "KEYS",
  "SPARK", "RADIO", "SIGNAL", "FLASH", "BLINK", "PULSE", "SHIFT", "TRACK",
  "LIGHT", "SOUND", "CLEAR", "WATCH", "LEARN", "TRAIN", "SHORT", "NORTH",
  "SOUTH", "EAST", "WEST", "CRAFT", "FOCUS", "SHARP", "RHYTHM", "BEAM",
  "CHAR", "WORD", "TAPE", "LOCK", "DIAL", "TUNE", "BAND", "PORT", "NODE",
  "FIRE", "WIND", "RAIN", "STAR", "MOON", "SHIP", "PORT", "RING", "BELL",
];

/**
 * Format raw '.' and '-' into typographic Morse symbols for display.
 */
function formatMorseDisplay(code) {
  return code.replace(/\./g, "·").replace(/-/g, "−");
}

/**
 * Convert a word to an array of { char, code } entries.
 */
function encodeWord(word) {
  return word
    .toUpperCase()
    .split("")
    .filter((ch) => MORSE_MAP[ch])
    .map((char) => ({ char, code: MORSE_MAP[char] }));
}

/**
 * Weighted adaptive picker: favors characters with lower mastery or recent misses,
 * while avoiding repeating the exact same character twice in a row.
 */
function pickAdaptiveChar(activePool, statsMap, direction, lastChar) {
  const pool = activePool.length > 0 ? activePool : ALL_LETTERS;
  if (pool.length === 1) return pool[0];

  const weights = pool.map((ch) => {
    if (ch === lastChar) return 0.05; // strongly avoid immediate repeat
    const entry = statsMap[ch]?.[direction] || { hits: 0, misses: 0, streak: 0 };
    const total = entry.hits + entry.misses;
    if (total === 0) return 3.2; // unseen characters get strong priority
    const accuracy = entry.hits / total;
    // Lower accuracy or broken streak => higher weight
    const missPenalty = (1 - accuracy) * 5.0;
    const streakDecay = Math.max(0.35, 2.2 - entry.streak * 0.35);
    return Math.max(0.4, 0.8 + missPenalty + streakDecay);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Pick a word from a bank whose letters are (mostly or entirely) in the active pool.
 */
function pickWord(bank, activePool, lastWord) {
  const poolSet = new Set(activePool);
  let eligible = bank.filter(
    (w) => w !== lastWord && w.split("").every((ch) => poolSet.has(ch))
  );
  if (eligible.length === 0) {
    // Fallback to full bank if user has a very small custom letter pool
    eligible = bank.filter((w) => w !== lastWord);
  }
  if (eligible.length === 0) return bank[0];
  return eligible[Math.floor(Math.random() * eligible.length)];
}

/**
 * Calculate 0..1 mastery score for a character (combining Send + Receive or single direction).
 */
function getCharMastery(statsMap, ch, direction = "both") {
  const rec = statsMap[ch];
  if (!rec) return 0;

  let hits = 0;
  let misses = 0;

  if (direction === "both") {
    hits = (rec.send?.hits || 0) + (rec.receive?.hits || 0);
    misses = (rec.send?.misses || 0) + (rec.receive?.misses || 0);
  } else {
    hits = rec[direction]?.hits || 0;
    misses = rec[direction]?.misses || 0;
  }

  if (hits === 0) return 0;
  const accuracy = hits / (hits + misses);
  const volume = Math.min(1, hits / 5);
  return Math.max(0, Math.min(1, volume * (0.4 + 0.6 * accuracy)));
}

window.MorseData = {
  MORSE_LETTERS,
  MORSE_NUMBERS,
  MORSE_MAP,
  REVERSE_MORSE_MAP,
  ALL_LETTERS,
  ALL_NUMBERS,
  POOL_PRESETS,
  KTANE_WORDS,
  COMMON_WORDS,
  formatMorseDisplay,
  encodeWord,
  pickAdaptiveChar,
  pickWord,
  getCharMastery,
};
