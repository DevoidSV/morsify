/**
 * Amber Key — Official Hello Morse Visual Mnemonics (A–Z)
 * Illustrations adapted from Google Creative Lab's open-source morse-learn (Apache-2.0),
 * restyled in warm alabaster & amber for Amber Key's dark studio theme.
 */

(() => {
  const MNEMONICS = {
    A: { word: "Archery", img: "assets/mnemonics/Archery.png", cue: "Arrow tip dot, long shaft dash" },
    B: { word: "Banjo", img: "assets/mnemonics/Banjo.png", cue: "Neck dash, three dots across body" },
    C: { word: "Candy", img: "assets/mnemonics/Candy.png", cue: "Dash, dot, dash, dot across wrapper" },
    D: { word: "Dog", img: "assets/mnemonics/Dog.png", cue: "Dash back, two dots" },
    E: { word: "Eye", img: "assets/mnemonics/Eye.png", cue: "Single center pupil dot" },
    F: { word: "Firetruck", img: "assets/mnemonics/Firetruck.png", cue: "Two rear wheels, dash frame, front wheel" },
    G: { word: "Giraffe", img: "assets/mnemonics/Giraffe.png", cue: "Two neck dashes, head eye dot" },
    H: { word: "Hippo", img: "assets/mnemonics/Hippo.png", cue: "Eye dot, two nostrils, eye dot" },
    I: { word: "Insect", img: "assets/mnemonics/Insect.png", cue: "Two bright dots by antennae" },
    J: { word: "Jet", img: "assets/mnemonics/Jet.png", cue: "Nose dot, three jet-stream dashes" },
    K: { word: "Kite", img: "assets/mnemonics/Kite.png", cue: "Dash, center dot, dash" },
    L: { word: "Laboratory", img: "assets/mnemonics/Laboratory.png", cue: "Dot, dash, two dots" },
    M: { word: "Mustache", img: "assets/mnemonics/Mustache.png", cue: "Two wide mustache dashes" },
    N: { word: "Net", img: "assets/mnemonics/Net.png", cue: "Handle dash, round net dot" },
    O: { word: "Orchestra", img: "assets/mnemonics/Orchestra.png", cue: "Three conductor dashes" },
    P: { word: "Paddle", img: "assets/mnemonics/Paddle.png", cue: "Oar dot, two shaft dashes, oar dot" },
    Q: { word: "Quarterback", img: "assets/mnemonics/Quarterback.png", cue: "Two dashes, dot, dash" },
    R: { word: "Robot", img: "assets/mnemonics/Robot.png", cue: "Dot, visor dash, dot" },
    S: { word: "Submarine", img: "assets/mnemonics/Submarine.png", cue: "Three porthole dots" },
    T: { word: "Tape", img: "assets/mnemonics/Tape.png", cue: "Single strip of tape dash" },
    U: { word: "Unicorn", img: "assets/mnemonics/Unicorn.png", cue: "Two dots, long horn dash" },
    V: { word: "Vacuum", img: "assets/mnemonics/Vacuum.png", cue: "Three dust dots, nozzle dash" },
    W: { word: "Wand", img: "assets/mnemonics/Wand.png", cue: "Sparkle dot, two wand dashes" },
    X: { word: "X-ray", img: "assets/mnemonics/X-ray.png", cue: "Dash, two dots, dash" },
    Y: { word: "Yard", img: "assets/mnemonics/Yard.png", cue: "Dash, dot, two dashes" },
    Z: { word: "Zebra", img: "assets/mnemonics/Zebra.png", cue: "Two stripe dashes, two dots" },
  };

  // Backward-compatible .svg property so even cached scripts render the image instead of "undefined"
  Object.values(MNEMONICS).forEach((entry) => {
    entry.svg = `<img class="mnemonic-img" src="${entry.img}" alt="${entry.word} Morse mnemonic" loading="lazy" />`;
  });

  window.MorseMnemonics = MNEMONICS;
})();
