# Amber Key

A zero-dependency, browser-based **two-way Morse code mastery trainer** with a dedicated **Blinking Light** simulator inspired by *Keep Talking and Nobody Explodes* (KTANE).

## Features

- **Send Mode (Encode):** Practice tapping letters or short words into Morse code using either Hello Morse-style **2-button input** (`J`/`K`, `Z`/`X`, `←`/`→`, or `.`/`-`) or a **single telegraph key** (`Spacebar` short tap = dot, long hold = dash).
- **Receive Mode (Decode):** Hear Morse audio tones (with Web Audio API click-free CW synthesis) and/or watch a synchronized signal light, then type the decoded letter or word.
- **Blinking Light Mode (KTANE Simulator):** An incandescent amber visual lamp that loops words silently with realistic inter-letter and cycle-reset pauses. Includes:
  - Official **KTANE 16-word bank**, **Common Words**, and **Single Letters**
  - Adjustable speeds (*Slow*, *KTANE Speed*, *Fast*)
  - Toggleable training aids (*Loop Start Pulse*, *Live Signal Tape*, *Add Audio*, *Reveal Next Letter*)
  - Optional dot/dash scratchpad
- **Letters-Only by Default & Full Control:** Numbers (`0–9`) are off by default (opt-in anytime). Pick custom letter pools, use presets (*Core Basics*, *Tricky & Long*, *Confusable Pairs*), and **reset progress** anytime in one click.
- **Adaptive Spaced Repetition:** Tracks per-letter accuracy in both Send and Receive directions and resurfaces letters you hesitate on.

## Running Locally

No build tools required—just open `index.html` in any modern browser, or serve it locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Credits & Attribution

The A–Z visual mnemonic illustrations in `assets/mnemonics/` are adapted from [googlecreativelab/morse-learn](https://github.com/googlecreativelab/morse-learn) (created by Tania Finlayson, Use All Five, and Google Creative Lab), licensed under the **Apache License 2.0**, trimmed and recolored in alabaster & amber for Amber Key's dark theme.
