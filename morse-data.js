/**
 * Amber Key — International Morse Code definitions, word banks, and adaptive selection helpers.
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

const MORSE_PUNCTUATION = {
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "!": "-.-.--",
  "/": "-..-.",
  "-": "-....-",
  "'": ".----.",
  ":": "---...",
  "@": ".--.-.",
  "=": "-...-",
};

const PUNCTUATION_NAMES = {
  ".": "Period",
  ",": "Comma",
  "?": "Question Mark",
  "!": "Exclamation Mark",
  "/": "Slash",
  "-": "Hyphen",
  "'": "Apostrophe",
  ":": "Colon",
  "@": "At Sign",
  "=": "Equals",
};

const MORSE_MAP = { ...MORSE_LETTERS, ...MORSE_NUMBERS, ...MORSE_PUNCTUATION };

const REVERSE_MORSE_MAP = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([char, code]) => [code, char])
);

const ALL_LETTERS = Object.keys(MORSE_LETTERS);
const ALL_NUMBERS = Object.keys(MORSE_NUMBERS);
const ALL_PUNCTUATION = Object.keys(MORSE_PUNCTUATION);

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

// Broad set of crisp 2–5 letter words, including easy beginner words for early stages
const COMMON_WORDS = [
  // Stage 1 fallback combos (E, T)
  "TEE", "ET", "TE",
  // Stage 2 easy words (E, T, A, N, I, M)
  "AT", "AN", "IN", "IT", "AM", "ME", "MEN", "TEN", "EAT", "TEA",
  "MAN", "NET", "MAT", "TAN", "ANT", "AIM", "MET", "MINT", "NAME",
  "TEAM", "TIME", "MEAN", "MAIN", "MITE", "NEAT", "MATE", "TAME",
  // Stage 3 easy words (+ S, O, R, D)
  "SOS", "RED", "END", "ONE", "ORE", "DOT", "NOD", "ROD", "SET", "SIT",
  "SAT", "SEND", "READ", "ROAD", "STAR", "SORT", "ROSE", "TONE", "MORE",
  "MIND", "SAND", "DART", "RAIN", "STONE", "RADIO", "TRAIN", "EAST",
  // Stage 4+ words (+ K, U, G, W, H, L, C, B, F, P, V, Y, J, Q, X, Z)
  "THE", "AND", "FOR", "ARE", "NOT", "YOU", "ALL", "CAN", "HAD", "HER",
  "WAS", "OUR", "OUT", "DAY", "GET", "HAS", "HIM", "HIS", "HOW",
  "KEY", "WIN", "RUN", "DOG", "NOW", "NEW", "WORK", "WORD", "WIND",
  "WARM", "DARK", "RING", "KING", "SONG", "GROW", "CODE", "CALL", "BELL",
  "HALL", "BALL", "DASH", "ECHO", "CLUE", "BOLD", "COLD", "HOLD", "GOLD",
  "BACK", "BOOK", "LOOK", "WAVE", "COPY", "OVER", "TEST", "FAST", "SLOW",
  "LAMP", "GLOW", "GRID", "WIRE", "KEYS", "SPARK", "SIGNAL", "FLASH",
  "BLINK", "PULSE", "SHIFT", "TRACK", "LIGHT", "SOUND", "CLEAR", "WATCH",
  "LEARN", "SHORT", "NORTH", "SOUTH", "WEST", "CRAFT", "FOCUS", "SHARP",
  "CHAR", "TAPE", "LOCK", "DIAL", "TUNE", "BAND", "PORT", "NODE",
  "FIRE", "MOON", "SHIP", "JAZZ", "QUIZ", "ZERO", "NEXT", "EXIT",
];

// Classic Morse structural twins for focused discrimination drills
const CONFUSABLE_PAIRS = [
  ["S", "H"], // ... vs ....
  ["B", "V"], // -... vs ...-
  ["F", "L"], // ..-. vs .-..
  ["U", "D"], // ..- vs -..
  ["G", "W"], // --. vs .--
  ["A", "N"], // .- vs -.
  ["I", "M"], // .. vs --
  ["K", "R"], // -.- vs .-.
  ["P", "X"], // .--. vs -..-
  ["Q", "Y"], // --.- vs -.--
  ["C", "Y"], // -.-. vs -.--
  ["J", "W"], // .--- vs .--
  ["Z", "G"], // --.. vs --.
];

// Real-world short radio transmission phrases (numbers/punctuation filtered automatically if disabled)
const TRANSMISSION_PHRASES = [
  "SOS SHIP",
  "COPY THAT",
  "STAND BY",
  "ALL CLEAR",
  "SEND HELP",
  "OVER AND OUT",
  "GOOD COPY",
  "ROGER THAT",
  "NORTH WIND",
  "CHECK WIRE",
  "HOLD FAST",
  "SIGNAL CLEAR",
  "GO AHEAD",
  "SAY AGAIN",
  "LOW POWER",
  "PORT SIDE",
  "CALL AT 5",
  "GATE 3 OPEN",
  "CODE 42",
  "BAND 70",
  "TIME 1200",
  "TEST 123",
  "OK?",
  "READY?",
  "COPY, OVER.",
  "SOS! HELP!",
];

// Progressive beginner curriculum: starts with E & T, gradually introduces harder letters
const CURRICULUM_STAGES = [
  {
    id: 1,
    name: "First Signals",
    letters: ["E", "T"],
    desc: "Start simple: single dot (E) and single dash (T).",
  },
  {
    id: 2,
    name: "Core Pairs",
    letters: ["A", "N", "I", "M"],
    desc: "Two-symbol essentials + your first real words (EAT, TEA, MAN, TIME).",
  },
  {
    id: 3,
    name: "Everyday Rhythm",
    letters: ["S", "O", "R", "D"],
    desc: "High-frequency letters that unlock dozens of everyday words (SOS, STAR, SEND).",
  },
  {
    id: 4,
    name: "Flowing Words",
    letters: ["K", "U", "G", "W"],
    desc: "Three-symbol rhythms for smooth word flow (WORD, WIND, KING, WORK).",
  },
  {
    id: 5,
    name: "Expanding Speed",
    letters: ["H", "L", "C", "B"],
    desc: "Four-symbol letters including key KTANE words (CODE, BELL, HALL, DASH).",
  },
  {
    id: 6,
    name: "Precision Letters",
    letters: ["F", "P", "V", "Y"],
    desc: "Trickier four-symbol patterns (FAST, WAVE, COPY, FIRE, SHIP).",
  },
  {
    id: 7,
    name: "Full Alphabet",
    letters: ["J", "Q", "X", "Z"],
    desc: "Final rare letters — all 26 A–Z characters unlocked!",
  },
];

const BONUS_NUMBER_STAGES = [
  {
    id: 1,
    name: "Numbers 1–5",
    track: "numbers",
    letters: ["1", "2", "3", "4", "5"],
    desc: "Pattern: leading dots count up from 1 to 5, followed by dashes.",
  },
  {
    id: 2,
    name: "Numbers 6–0",
    track: "numbers",
    letters: ["6", "7", "8", "9", "0"],
    desc: "Pattern: leading dashes count up from 6 to 9, and five dashes for 0.",
  },
];

const BONUS_PUNCTUATION_STAGES = [
  {
    id: 1,
    name: "Core Punctuation",
    track: "punctuation",
    letters: [".", ",", "?", "!", "/"],
    desc: "Everyday punctuation marks: period, comma, question, exclamation, and slash.",
  },
  {
    id: 2,
    name: "Extended Punctuation",
    track: "punctuation",
    letters: ["-", "'", ":", "@", "="],
    desc: "Extra symbols: hyphen, apostrophe, colon, at sign, and equals.",
  },
];

/**
 * Return the stage array for the given Learn track ("alphabet", "numbers", "punctuation", "extras").
 */
function getTrackStages(track = "alphabet") {
  if (track === "numbers") return BONUS_NUMBER_STAGES;
  if (track === "punctuation") return BONUS_PUNCTUATION_STAGES;
  if (track === "extras") {
    return [...BONUS_NUMBER_STAGES, ...BONUS_PUNCTUATION_STAGES].map((s, idx) => ({
      ...s,
      id: idx + 1,
    }));
  }
  return CURRICULUM_STAGES;
}

/**
 * Cumulative characters unlocked at a given 0-based stage index for a stage list.
 */
function getStagePool(stageIndex, stages = CURRICULUM_STAGES) {
  const clamped = Math.max(0, Math.min(stages.length - 1, stageIndex));
  const pool = [];
  for (let i = 0; i <= clamped; i++) {
    pool.push(...stages[i].letters);
  }
  return pool;
}

/**
 * Check how many characters in the current stage have reached readiness (>= 55% mastery, ~3 hits)
 * for the given direction ("send", "receive", or "both").
 */
function getStageReadiness(statsMap, stageIndex, direction = "send", stages = CURRICULUM_STAGES) {
  const stage = stages[Math.max(0, Math.min(stages.length - 1, stageIndex))];
  const letters = stage.letters;
  let readyCount = 0;
  for (const ch of letters) {
    if (getCharMastery(statsMap, ch, direction) >= 0.55) {
      readyCount += 1;
    }
  }
  return {
    readyCount,
    totalCount: letters.length,
    isReady: readyCount >= letters.length,
  };
}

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
 * Weighted adaptive picker: favors unseen/low-mastery letters so beginners repeat
 * newly introduced letters heavily, while avoiding immediate back-to-back repeats
 * (unless the active pool only has 2 letters like Stage 1 E/T).
 */
function pickAdaptiveChar(activePool, statsMap, direction, lastChar) {
  const pool = activePool.length > 0 ? activePool : ALL_LETTERS;
  if (pool.length === 1) return pool[0];

  const now = Date.now();
  const weights = pool.map((ch) => {
    if (ch === lastChar) return pool.length === 2 ? 0.35 : 0.05;
    const entry = statsMap[ch]?.[direction] || { hits: 0, misses: 0, streak: 0 };
    const total = entry.hits + entry.misses;
    if (total === 0) return 4.2; // brand-new letters appear frequently
    if (entry.hits < 3) return 3.4; // keep repeating newly introduced letters
    const accuracy = entry.hits / total;
    const missPenalty = (1 - accuracy) * 5.0;
    const streakDecay = Math.max(0.3, 2.0 - entry.streak * 0.35);

    // Spaced-repetition forgetting curve: gently resurface letters not practiced in 1+ days
    let forgettingBoost = 0;
    if (entry.lastSeenAt && now > entry.lastSeenAt) {
      const daysSince = (now - entry.lastSeenAt) / 86400000;
      if (daysSince >= 1) {
        forgettingBoost = Math.min(3.5, Math.log2(1 + daysSince) * 1.1);
      }
    }

    // Speed fluency: favor letters with slower rolling recall time (> 2s)
    const speedBoost =
      entry.avgMs && entry.avgMs > 2000
        ? Math.min(2.5, (entry.avgMs - 2000) / 3500)
        : 0;

    return Math.max(0.35, 0.7 + missPenalty + streakDecay + forgettingBoost + speedBoost);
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
 * Return up to maxCount letters in activePool where the user has made mistakes,
 * ordered weakest-first, so the UI can show which letters the trainer is focusing on.
 */
function getWeakLetters(activePool, statsMap, maxCount = 3) {
  if (!statsMap) return [];
  const scored = [];
  for (const ch of activePool) {
    const rec = statsMap[ch];
    if (!rec) continue;
    const hits = (rec.send?.hits || 0) + (rec.receive?.hits || 0);
    const misses = (rec.send?.misses || 0) + (rec.receive?.misses || 0);
    if (misses < 0.5) continue;
    const acc = hits / (hits + misses);
    const streakBroken =
      (rec.send?.streak === 0 && (rec.send?.misses || 0) >= 0.5) ||
      (rec.receive?.streak === 0 && (rec.receive?.misses || 0) >= 0.5);
    // Only flag as weak if accuracy < 85% or streak was just broken
    if (acc < 0.85 || streakBroken) {
      const score = (1 - acc) * 5 + Math.min(3, misses * 0.6) + (streakBroken ? 1.2 : 0);
      scored.push({ ch, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxCount).map((s) => s.ch);
}

/**
 * Pick a word from a bank whose letters are all in the active pool.
 * When statsMap is provided, strongly prioritizes words containing letters
 * the user has made mistakes on (and newly unlocked letters).
 */
function pickWord(bank, activePool, lastWord, statsMap = null, direction = "both") {
  const poolSet = new Set(activePool);
  let eligible = bank.filter(
    (w) => w !== lastWord && w.split("").every((ch) => poolSet.has(ch))
  );
  if (eligible.length === 0) {
    eligible = bank.filter((w) => w.split("").every((ch) => poolSet.has(ch)));
  }
  if (eligible.length === 0) {
    eligible = bank.filter((w) => w !== lastWord);
  }
  if (eligible.length === 0) return bank[0];

  if (!statsMap || eligible.length === 1) {
    return eligible[Math.floor(Math.random() * eligible.length)];
  }

  const charNeed = (ch) => {
    const rec = statsMap[ch];
    if (!rec) return 1.8; // unseen letter
    let hits = 0;
    let misses = 0;
    let streak = 0;
    if (direction === "both") {
      hits = (rec.send?.hits || 0) + (rec.receive?.hits || 0);
      misses = (rec.send?.misses || 0) + (rec.receive?.misses || 0);
      streak = Math.min(rec.send?.streak || 0, rec.receive?.streak || 0);
    } else {
      hits = rec[direction]?.hits || 0;
      misses = rec[direction]?.misses || 0;
      streak = rec[direction]?.streak || 0;
    }
    const total = hits + misses;
    if (total === 0) return 1.8;
    const acc = hits / total;
    const mistakeBoost = misses > 0 ? (1 - acc) * 8.0 + Math.min(4.0, misses * 0.9) : 0;
    const brokenStreakBoost = misses > 0 && streak === 0 ? 2.5 : 0;
    const newLetterBoost = hits < 3 ? 1.6 : 0;
    return 0.4 + mistakeBoost + brokenStreakBoost + newLetterBoost;
  };

  const weights = eligible.map((word) => {
    const uniqueChars = [...new Set(word.split(""))];
    // Average + max letter need so words containing a weak letter get strongly favored
    let sum = 0;
    let maxNeed = 0;
    for (const ch of uniqueChars) {
      const n = charNeed(ch);
      sum += n;
      if (n > maxNeed) maxNeed = n;
    }
    return Math.max(0.4, (sum / uniqueChars.length) * 0.45 + maxNeed * 0.85);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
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

/**
 * Pick a real-world radio transmission phrase compatible with enabled numbers/punctuation.
 */
function pickPhrase(includeNumbers, includePunctuation, lastPhrase) {
  const numSet = new Set(ALL_NUMBERS);
  const punctSet = new Set(ALL_PUNCTUATION);
  const eligible = TRANSMISSION_PHRASES.filter((phrase) => {
    if (phrase === lastPhrase) return false;
    for (const ch of phrase) {
      if (ch === " ") continue;
      if (numSet.has(ch) && !includeNumbers) return false;
      if (punctSet.has(ch) && !includePunctuation) return false;
    }
    return true;
  });
  const pool = eligible.length > 0 ? eligible : TRANSMISSION_PHRASES.slice(0, 12);
  return pool[Math.floor(Math.random() * pool.length)];
}

window.MorseData = {
  MORSE_LETTERS,
  MORSE_NUMBERS,
  MORSE_PUNCTUATION,
  PUNCTUATION_NAMES,
  MORSE_MAP,
  REVERSE_MORSE_MAP,
  ALL_LETTERS,
  ALL_NUMBERS,
  ALL_PUNCTUATION,
  POOL_PRESETS,
  CURRICULUM_STAGES,
  BONUS_NUMBER_STAGES,
  BONUS_PUNCTUATION_STAGES,
  KTANE_WORDS,
  COMMON_WORDS,
  CONFUSABLE_PAIRS,
  TRANSMISSION_PHRASES,
  getTrackStages,
  getStagePool,
  getStageReadiness,
  getWeakLetters,
  formatMorseDisplay,
  encodeWord,
  pickAdaptiveChar,
  pickWord,
  pickPhrase,
  getCharMastery,
};
