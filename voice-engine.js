/**
 * Morsify — Web Speech API Voice Engine
 * Supports:
 *  - Send mode: speaking "dot / dash", "dit / dah", "short / long", and common STT variants
 *  - Receive mode: speaking letters ("A", "Bee", "Alpha", "Archery"), digits, or words
 *  - Blinking Light (KTANE) mode: speaking decoded words or letters
 */

(() => {
  const DOT_WORDS = new Set([
    "dot", "dots", "dit", "dits", "di", "did", "dish", "dip",
    "short", "beep", "bip", "period", "point", "pit", "bit",
  ]);

  const DASH_WORDS = new Set([
    "dash", "dashes", "dah", "dahs", "da", "dar", "dark", "dog",
    "dock", "long", "boop", "bar", "line", "minus", "hyphen", "bash",
  ]);

  const LETTER_ALIASES = {
    // Homophones & spoken names
    ay: "A", aye: "I", eh: "A",
    bee: "B", be: "B", bea: "B",
    see: "C", sea: "C", cee: "C",
    dee: "D",
    ee: "E",
    ef: "F", eff: "F",
    gee: "G", jee: "G",
    aitch: "H", hache: "H",
    eye: "I",
    jay: "J",
    kay: "K", okay: "K",
    el: "L", ell: "L",
    em: "M",
    en: "N",
    oh: "O", owe: "O",
    pee: "P", pea: "P",
    cue: "Q", queue: "Q", kew: "Q",
    are: "R", ar: "R", our: "R",
    ess: "S",
    tea: "T", tee: "T",
    you: "U", ewe: "U", yew: "U",
    vee: "V",
    "double u": "W", "double you": "W", doubleu: "W", dubya: "W",
    ex: "X",
    why: "Y", wye: "Y",
    zee: "Z", zed: "Z",

    // NATO phonetic alphabet
    alpha: "A", alfa: "A",
    bravo: "B",
    charlie: "C",
    delta: "D",
    echo: "E",
    foxtrot: "F",
    golf: "G",
    hotel: "H",
    india: "I",
    juliet: "J", juliett: "J",
    kilo: "K",
    lima: "L",
    mike: "M",
    november: "N",
    oscar: "O",
    papa: "P",
    quebec: "Q",
    romeo: "R",
    sierra: "S",
    tango: "T",
    uniform: "U",
    victor: "V",
    whiskey: "W", whisky: "W",
    "x-ray": "X", xray: "X",
    yankee: "Y",
    zulu: "Z",

    // Hello Morse mnemonic words
    archery: "A",
    banjo: "B",
    candy: "C",
    dog: "D",
    firetruck: "F",
    giraffe: "G",
    hippo: "H",
    insect: "I",
    jet: "J",
    kite: "K",
    laboratory: "L",
    mustache: "M",
    net: "N",
    orchestra: "O",
    paddle: "P", paddles: "P",
    quarterback: "Q",
    robot: "R",
    submarine: "S",
    tape: "T",
    unicorn: "U",
    vacuum: "V",
    wand: "W",
    yard: "Y",
    zebra: "Z",

    // Spoken digits
    zero: "0", one: "1", two: "2", three: "3", four: "4",
    five: "5", six: "6", seven: "7", eight: "8", nine: "9",

    // Spoken punctuation
    period: ".", "full stop": ".", dot: ".",
    comma: ",",
    "question mark": "?", question: "?",
    "exclamation mark": "!", "exclamation point": "!", exclamation: "!", bang: "!",
    slash: "/", "forward slash": "/",
    hyphen: "-", dash: "-", minus: "-",
    apostrophe: "'", "single quote": "'",
    colon: ":",
    at: "@", "at sign": "@",
    equals: "=", equal: "=", "equals sign": "=",
  };

  /**
   * Parse spoken Morse transcript into an array of '.' and '-' symbols.
   * Examples:
   *  - "dot dash" -> ['.', '-']
   *  - "dit-dah-dit" -> ['.', '-', '.']
   *  - "dish dash dash" -> ['.', '-', '-']
   */
  function parseMorseSpeech(transcript) {
    if (!transcript) return [];
    const cleaned = transcript
      .toLowerCase()
      .replace(/ditdah/g, "dit dah")
      .replace(/dahdit/g, "dah dit")
      .replace(/dotdash/g, "dot dash")
      .replace(/dashdot/g, "dash dot")
      .replace(/[^a-z0-9.\-\s]/g, " ");

    const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
    const symbols = [];

    for (const tok of tokens) {
      if (tok === ".") {
        symbols.push(".");
      } else if (DOT_WORDS.has(tok)) {
        symbols.push(".");
      } else if (DASH_WORDS.has(tok)) {
        symbols.push("-");
      }
    }
    return symbols;
  }

  /**
   * Parse spoken letter/digit/punctuation transcript into a single uppercase character or null.
   */
  function parseLetterSpeech(transcript) {
    if (!transcript) return null;
    const trimmed = transcript.trim();
    if (trimmed.length === 1 && /^[.,?!/'\-:@=]$/.test(trimmed)) {
      return trimmed;
    }
    const raw = trimmed.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim();
    if (!raw) return null;

    // Exact multi-word alias (e.g. "double u", "x-ray", "question mark")
    if (LETTER_ALIASES[raw]) return LETTER_ALIASES[raw];

    // Check individual words (take the last meaningful token so "letter B" -> "B")
    const parts = raw.split(/\s+/).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.length === 1 && /^[a-z0-9]$/.test(p)) {
        return p.toUpperCase();
      }
      if (LETTER_ALIASES[p]) {
        return LETTER_ALIASES[p];
      }
    }
    return null;
  }

  /**
   * Parse spoken word transcript for word-decoding drills (Receive Short Words / Blinking Light).
   */
  function parseWordSpeech(transcript) {
    if (!transcript) return "";
    const parts = transcript
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "";
    // If user spelled out single letters ("S H E L L"), join them; otherwise take the spoken word
    if (parts.length > 1 && parts.every((p) => p.length === 1)) {
      return parts.join("");
    }
    return parts[parts.length - 1];
  }

  class MorseVoiceEngine {
    constructor() {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.supported = Boolean(SpeechRec);
      this.SpeechRec = SpeechRec || null;
      this.recognition = null;
      this.active = false;
      this.onResult = () => {};
      this.onStateChange = () => {};
      this.onError = () => {};
    }

    start() {
      if (!this.supported) {
        this.onError("Voice input requires Chrome, Edge, or Safari.");
        return false;
      }
      if (this.active) return true;

      try {
        const rec = new this.SpeechRec();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = "en-US";
        rec.maxAlternatives = 3;

        rec.onstart = () => {
          this.onStateChange(true);
        };

        rec.onresult = (event) => {
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (!res.isFinal) continue;
            const alternatives = [];
            for (let a = 0; a < res.length; a++) {
              alternatives.push(res[a].transcript.trim());
            }
            if (alternatives.length > 0) {
              this.onResult(alternatives[0], alternatives);
            }
          }
        };

        rec.onerror = (event) => {
          if (event.error === "no-speech" || event.error === "aborted") {
            // Normal silence timeout — onend will gently restart if still active
            return;
          }

          // Stop immediately on fatal errors so onend never loops/flashes between Listening and Error
          this.active = false;
          this.recognition = null;

          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            this.onError(
              "Microphone permission denied. Allow mic access in your browser to use Voice mode."
            );
          } else if (event.error === "network") {
            const isBrave = Boolean(navigator.brave);
            this.onError(
              isBrave
                ? "Voice input isn’t supported in Brave — Brave blocks Chromium’s cloud speech-to-text service for privacy. Use Chrome, Edge, or Safari for Voice mode."
                : "Voice recognition couldn’t reach your browser’s speech service (network error). If you’re using Brave or a privacy-hardened browser, try Chrome, Edge, or Safari."
            );
          } else if (event.error === "audio-capture") {
            this.onError(
              "No microphone detected. Check your mic connection and browser permissions."
            );
          } else {
            this.onError(`Voice error: ${event.error}`);
          }

          this.onStateChange(false);
        };

        rec.onend = () => {
          if (this.active && this.recognition === rec) {
            setTimeout(() => {
              if (!this.active || this.recognition !== rec) return;
              try {
                rec.start();
              } catch {
                this.active = false;
                this.onStateChange(false);
              }
            }, 220);
          } else {
            this.onStateChange(false);
          }
        };

        this.recognition = rec;
        this.active = true;
        rec.start();
        return true;
      } catch (err) {
        this.active = false;
        this.onStateChange(false);
        this.onError("Could not start microphone.");
        return false;
      }
    }

    stop() {
      this.active = false;
      if (this.recognition) {
        try {
          this.recognition.stop();
        } catch {
          // Already stopped
        }
        this.recognition = null;
      }
      this.onStateChange(false);
    }

    toggle() {
      if (this.active) {
        this.stop();
        return false;
      }
      return this.start();
    }
  }

  window.MorseVoice = {
    engine: new MorseVoiceEngine(),
    parseMorseSpeech,
    parseLetterSpeech,
    parseWordSpeech,
  };
})();
