/**
 * Morsify — Hello Morse Visual Mnemonics (A–Z)
 * Each letter pairs its classic Hello Morse word with a custom inline SVG illustration
 * where the amber dots (·) and dashes (−) are embedded directly into the visual shape.
 */

(() => {
  const AMBER = "#f5a623";
  const LINE = "rgba(244, 238, 228, 0.45)";
  const SOFT = "rgba(244, 238, 228, 0.14)";

  function svgWrap(inner, label) {
    return `<svg class="mnemonic-svg" viewBox="0 0 160 64" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }

  const MNEMONICS = {
    A: {
      word: "Archery",
      cue: "Target dot, arrow dash",
      svg: svgWrap(`
        <circle cx="44" cy="32" r="20" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <circle cx="44" cy="32" r="12" fill="none" stroke="${LINE}" stroke-width="1.8"/>
        <circle cx="44" cy="32" r="5.5" fill="${AMBER}"/>
        <path d="M126 32 L134 25 M126 32 L134 39 M118 32 L126 25 M118 32 L126 39" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>
        <rect x="64" y="27.5" width="54" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Archery: dot target and dash arrow"),
    },
    B: {
      word: "Banjo",
      cue: "Long neck dash, 3 round pegs",
      svg: svgWrap(`
        <circle cx="106" cy="32" r="22" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <rect x="20" y="25" width="60" height="14" rx="4" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6"/>
        <rect x="24" y="27.5" width="46" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="92" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="106" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="120" cy="32" r="5" fill="${AMBER}"/>
      `, "Banjo: dash neck and three dots on body"),
    },
    C: {
      word: "Candy",
      cue: "Wrapper, sweet, wrapper, sweet",
      svg: svgWrap(`
        <path d="M18 22 L32 32 L18 42 Z M142 22 L128 32 L142 42 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="30" y="20" width="100" height="24" rx="12" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <rect x="38" y="27.5" width="26" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="75" cy="32" r="5" fill="${AMBER}"/>
        <rect x="86" y="27.5" width="26" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="121" cy="32" r="5" fill="${AMBER}"/>
      `, "Candy: dash dot dash dot pattern"),
    },
    D: {
      word: "Dog",
      cue: "Long body dash, two paws dots",
      svg: svgWrap(`
        <path d="M36 30 Q26 22 24 14 M118 28 Q128 16 134 24 Q138 30 128 36" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>
        <rect x="38" y="20" width="82" height="22" rx="11" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <rect x="44" y="26.5" width="38" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="96" cy="31" r="5" fill="${AMBER}"/>
        <circle cx="111" cy="31" r="5" fill="${AMBER}"/>
        <path d="M52 42 L52 52 M104 42 L104 52" stroke="${LINE}" stroke-width="2.2" stroke-linecap="round"/>
      `, "Dog: dash body and two dots"),
    },
    E: {
      word: "Eye",
      cue: "One single pupil dot",
      svg: svgWrap(`
        <path d="M26 32 Q80 6 134 32 Q80 58 26 32 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <circle cx="80" cy="32" r="14" fill="none" stroke="${LINE}" stroke-width="1.8"/>
        <circle cx="80" cy="32" r="7" fill="${AMBER}"/>
      `, "Eye: single center dot"),
    },
    F: {
      word: "Firetruck",
      cue: "Two dots, ladder dash, rear dot",
      svg: svgWrap(`
        <path d="M22 42 L22 26 Q22 18 32 18 L122 18 L136 28 L136 42 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="42" cy="46" r="6" fill="none" stroke="${LINE}" stroke-width="2"/>
        <circle cx="116" cy="46" r="6" fill="none" stroke="${LINE}" stroke-width="2"/>
        <circle cx="38" cy="31" r="5" fill="${AMBER}"/>
        <circle cx="54" cy="31" r="5" fill="${AMBER}"/>
        <rect x="66" y="26.5" width="38" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="118" cy="31" r="5" fill="${AMBER}"/>
      `, "Firetruck: dot dot dash dot"),
    },
    G: {
      word: "Giraffe",
      cue: "Long neck two dashes, head dot",
      svg: svgWrap(`
        <path d="M28 46 Q40 42 54 42 L104 42 Q114 42 118 30 L124 18 L134 22 L126 32" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M122 18 L120 11 M127 19 L129 12" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="26" y="27.5" width="36" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="68" y="27.5" width="36" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="118" cy="32" r="5.5" fill="${AMBER}"/>
      `, "Giraffe: two neck dashes and one head dot"),
    },
    H: {
      word: "Hippo",
      cue: "Four round eyes & nostrils",
      svg: svgWrap(`
        <rect x="26" y="16" width="108" height="34" rx="17" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <circle cx="42" cy="15" r="5" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <circle cx="118" cy="15" r="5" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <circle cx="48" cy="33" r="5.5" fill="${AMBER}"/>
        <circle cx="69" cy="33" r="5.5" fill="${AMBER}"/>
        <circle cx="91" cy="33" r="5.5" fill="${AMBER}"/>
        <circle cx="112" cy="33" r="5.5" fill="${AMBER}"/>
      `, "Hippo: four dots across snout"),
    },
    I: {
      word: "Insect",
      cue: "Two bright eyes / antennae",
      svg: svgWrap(`
        <ellipse cx="80" cy="36" rx="28" ry="16" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <path d="M68 22 Q62 12 54 12 M92 22 Q98 12 106 12" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M52 34 L38 28 M52 40 L38 46 M108 34 L122 28 M108 40 L122 46" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="69" cy="35" r="5.5" fill="${AMBER}"/>
        <circle cx="91" cy="35" r="5.5" fill="${AMBER}"/>
      `, "Insect: two dots"),
    },
    J: {
      word: "Jet",
      cue: "Nose dot, three jet-stream dashes",
      svg: svgWrap(`
        <path d="M22 32 L46 22 L66 12 L58 26 L74 28 L74 36 L58 38 L66 52 L46 42 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="36" cy="32" r="5" fill="${AMBER}"/>
        <rect x="52" y="27.5" width="24" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="82" y="27.5" width="24" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="112" y="27.5" width="24" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Jet: nose dot and three trail dashes"),
    },
    K: {
      word: "Kite",
      cue: "Dash spar, knot dot, dash tail",
      svg: svgWrap(`
        <polygon points="80,8 122,32 80,56 38,32" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <rect x="32" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="80" cy="32" r="5.5" fill="${AMBER}"/>
        <rect x="96" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Kite: dash dot dash"),
    },
    L: {
      word: "Laboratory",
      cue: "Drop dot, bench dash, two bubbles",
      svg: svgWrap(`
        <path d="M60 14 L60 28 L42 50 L118 50 L100 28 L100 14" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>
        <line x1="54" y1="14" x2="106" y2="14" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="38" cy="34" r="5" fill="${AMBER}"/>
        <rect x="52" y="29.5" width="34" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="99" cy="34" r="5" fill="${AMBER}"/>
        <circle cx="115" cy="34" r="5" fill="${AMBER}"/>
      `, "Laboratory: dot dash dot dot"),
    },
    M: {
      word: "Mustache",
      cue: "Two wide symmetrical dashes",
      svg: svgWrap(`
        <path d="M22 36 Q38 14 78 28 Q80 30 82 28 Q122 14 138 36 Q124 48 92 40 Q80 36 68 40 Q36 48 22 36 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="34" y="27.5" width="40" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="86" y="27.5" width="40" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Mustache: two bold dashes"),
    },
    N: {
      word: "Net",
      cue: "Long handle dash, hoop dot",
      svg: svgWrap(`
        <circle cx="114" cy="32" r="18" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <path d="M104 20 L124 44 M124 20 L104 44" stroke="${LINE}" stroke-width="1.2" opacity="0.7"/>
        <rect x="28" y="27.5" width="58" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="114" cy="32" r="6" fill="${AMBER}"/>
      `, "Net: dash handle and dot hoop"),
    },
    O: {
      word: "Orchestra",
      cue: "Three conductor baton dashes",
      svg: svgWrap(`
        <path d="M22 16 L138 16 M22 32 L138 32 M22 48 L138 48" stroke="${LINE}" stroke-width="1.2" opacity="0.6"/>
        <rect x="24" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="64" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="104" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Orchestra: three dashes"),
    },
    P: {
      word: "Paddles",
      cue: "Grip dot, two blades, grip dot",
      svg: svgWrap(`
        <ellipse cx="64" cy="32" rx="18" ry="12" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6"/>
        <ellipse cx="96" cy="32" rx="18" ry="12" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6"/>
        <circle cx="28" cy="32" r="5" fill="${AMBER}"/>
        <rect x="42" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="86" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="132" cy="32" r="5" fill="${AMBER}"/>
      `, "Paddles: dot dash dash dot"),
    },
    Q: {
      word: "Quarterback",
      cue: "Two yard lines, ball dot, pass dash",
      svg: svgWrap(`
        <ellipse cx="101" cy="32" rx="12" ry="8" fill="${SOFT}" stroke="${LINE}" stroke-width="1.6"/>
        <rect x="20" y="27.5" width="28" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="54" y="27.5" width="28" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="96" cy="32" r="5" fill="${AMBER}"/>
        <rect x="108" y="27.5" width="32" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Quarterback: dash dash dot dash"),
    },
    R: {
      word: "Robot",
      cue: "Eye dot, visor dash, eye dot",
      svg: svgWrap(`
        <rect x="34" y="14" width="92" height="38" rx="10" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <line x1="80" y1="6" x2="80" y2="14" stroke="${LINE}" stroke-width="2"/>
        <circle cx="80" cy="6" r="2.5" fill="${LINE}"/>
        <circle cx="48" cy="33" r="5.5" fill="${AMBER}"/>
        <rect x="62" y="28.5" width="36" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="112" cy="33" r="5.5" fill="${AMBER}"/>
      `, "Robot: dot dash dot"),
    },
    S: {
      word: "Submarine",
      cue: "Three glowing porthole dots",
      svg: svgWrap(`
        <path d="M68 18 L68 10 L82 10" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>
        <rect x="24" y="20" width="112" height="28" rx="14" fill="${SOFT}" stroke="${LINE}" stroke-width="2"/>
        <circle cx="54" cy="34" r="6" fill="${AMBER}"/>
        <circle cx="80" cy="34" r="6" fill="${AMBER}"/>
        <circle cx="106" cy="34" r="6" fill="${AMBER}"/>
      `, "Submarine: three porthole dots"),
    },
    T: {
      word: "Tape",
      cue: "One crisp strip of tape",
      svg: svgWrap(`
        <rect x="34" y="18" width="92" height="28" rx="4" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-dasharray="4 3"/>
        <rect x="46" y="27.5" width="68" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Tape: single long dash"),
    },
    U: {
      word: "Unicorn",
      cue: "Two dots and a horn dash",
      svg: svgWrap(`
        <path d="M36 46 Q36 22 64 22 L88 22 L134 32 L88 42 L64 42" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="48" cy="32" r="5.5" fill="${AMBER}"/>
        <circle cx="67" cy="32" r="5.5" fill="${AMBER}"/>
        <rect x="82" y="27.5" width="44" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Unicorn: dot dot dash horn"),
    },
    V: {
      word: "Vacuum",
      cue: "Three dust dots, nozzle dash",
      svg: svgWrap(`
        <path d="M96 22 L136 22 L136 42 L96 42 L86 36 L86 28 Z" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="30" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="48" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="66" cy="32" r="5" fill="${AMBER}"/>
        <rect x="86" y="27.5" width="44" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Vacuum: three dust dots and nozzle dash"),
    },
    W: {
      word: "Wand",
      cue: "Sparkle dot, two wand dashes",
      svg: svgWrap(`
        <path d="M34 16 L34 22 M34 42 L34 48 M18 32 L24 32" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="34" cy="32" r="5.5" fill="${AMBER}"/>
        <rect x="52" y="27.5" width="38" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="98" y="27.5" width="38" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Wand: sparkle dot and two dashes"),
    },
    X: {
      word: "X-ray",
      cue: "Outer ribs dashes, two spine dots",
      svg: svgWrap(`
        <rect x="20" y="14" width="120" height="36" rx="8" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <rect x="28" y="27.5" width="30" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="71" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="89" cy="32" r="5" fill="${AMBER}"/>
        <rect x="102" y="27.5" width="30" height="9" rx="4.5" fill="${AMBER}"/>
      `, "X-ray: dash dot dot dash"),
    },
    Y: {
      word: "Yard",
      cue: "Fence dash, flower dot, two rails",
      svg: svgWrap(`
        <line x1="20" y1="48" x2="140" y2="48" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="20" y="27.5" width="28" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="61" cy="32" r="5" fill="${AMBER}"/>
        <rect x="74" y="27.5" width="28" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="108" y="27.5" width="28" height="9" rx="4.5" fill="${AMBER}"/>
      `, "Yard: dash dot dash dash"),
    },
    Z: {
      word: "Zebra",
      cue: "Two bold stripes, two spots",
      svg: svgWrap(`
        <rect x="22" y="16" width="116" height="32" rx="14" fill="${SOFT}" stroke="${LINE}" stroke-width="1.8"/>
        <rect x="30" y="27.5" width="30" height="9" rx="4.5" fill="${AMBER}"/>
        <rect x="66" y="27.5" width="30" height="9" rx="4.5" fill="${AMBER}"/>
        <circle cx="109" cy="32" r="5" fill="${AMBER}"/>
        <circle cx="124" cy="32" r="5" fill="${AMBER}"/>
      `, "Zebra: dash dash dot dot"),
    },
  };

  window.MorseMnemonics = MNEMONICS;
})();
