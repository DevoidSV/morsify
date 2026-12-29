/**
 * Morsify — Main Application Controller
 * Modes: Send (Encode), Receive (Decode), Blinking Light (KTANE-Style Simulator)
 */

(() => {
  const STORAGE_KEY = "morsify_state_v1";
  const {
    MORSE_MAP,
    ALL_LETTERS,
    ALL_NUMBERS,
    ALL_PUNCTUATION,
    PUNCTUATION_NAMES,
    POOL_PRESETS,
    CURRICULUM_STAGES,
    KTANE_WORDS,
    COMMON_WORDS,
    getTrackStages,
    getStagePool,
    getStageReadiness,
    getWeakLetters,
    formatMorseDisplay,
    pickAdaptiveChar,
    pickWord,
    getCharMastery,
  } = window.MorseData;

  const audio = window.morseAudio;

  // =========================================================================
  // Persistent & Runtime State
  // =========================================================================

  function createDefaultPersisted() {
    return {
      guidedMode: true, // Default to Learn (Guided) mode for beginners
      learnTrack: "alphabet", // "alphabet" | "numbers" | "punctuation" | "extras"
      alphabetGraduated: false, // Becomes true after finishing both Send & Receive for A-Z
      guidedPhase: "send", // "send" (Phase 1) | "receive" (Phase 2)
      guidedStage: 0, // 0-based index into current track's stages
      activePool: getStagePool(0),
      freePool: [...ALL_LETTERS], // Independent pool for Practice mode
      includeNumbers: false, // Opt-in: disabled by default
      includePunctuation: false, // Opt-in: disabled by default
      timedMode: false, // Optional 5-second countdown timer per target
      wpm: 15,
      pitch: 650,
      volume: 70,
      muted: false,
      theme: "dark", // "dark" | "light"
      keyerStyle: "dual", // "dual" | "single"
      hintMode: "auto", // "auto" | "always" | "off"
      stats: {}, // { [char]: { send: {hits, misses, streak}, receive: {hits, misses, streak} } }
      lampSolved: 0,
      devMode: false,
    };
  }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultPersisted();
      const parsed = JSON.parse(raw);
      const base = createDefaultPersisted();
      const guidedMode =
        typeof parsed.guidedMode === "boolean" ? parsed.guidedMode : true;
      const validTracks = ["alphabet", "numbers", "punctuation", "extras"];
      const learnTrack = validTracks.includes(parsed.learnTrack)
        ? parsed.learnTrack
        : "alphabet";
      const trackStages = getTrackStages(learnTrack);
      const alphabetGraduated = Boolean(parsed.alphabetGraduated);
      const guidedPhase = parsed.guidedPhase === "receive" ? "receive" : "send";
      const guidedStage =
        typeof parsed.guidedStage === "number"
          ? Math.max(0, Math.min(trackStages.length - 1, parsed.guidedStage))
          : 0;
      const includeNumbers = Boolean(parsed.includeNumbers);
      const includePunctuation = Boolean(parsed.includePunctuation);
      const timedMode = Boolean(parsed.timedMode);
      const freePool =
        Array.isArray(parsed.freePool) && parsed.freePool.length > 0
          ? parsed.freePool.filter((c) => MORSE_MAP[c])
          : [...ALL_LETTERS];
      const activePool = guidedMode
        ? getStagePool(guidedStage, trackStages)
        : Array.isArray(parsed.activePool) && parsed.activePool.length > 0
        ? parsed.activePool.filter((c) => MORSE_MAP[c])
        : freePool;
      return {
        ...base,
        ...parsed,
        guidedMode,
        learnTrack,
        alphabetGraduated,
        guidedPhase,
        guidedStage,
        includeNumbers,
        includePunctuation,
        timedMode,
        freePool,
        activePool,
        devMode: Boolean(parsed.devMode),
        stats: parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {},
      };
    } catch {
      return createDefaultPersisted();
    }
  }

  let persisted = loadPersisted();

  function savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors
    }
  }

  const PRACTICE_TIMER_MS = 5000;

  const runtime = {
    topMode: persisted.guidedMode ? "learn" : "practice", // "learn" | "practice"
    practiceMode: "send", // "send" | "receive" | "lamp"
    learnTurnCount: 0,
    mode: "send", // active panel: "send" | "receive" | "lamp"

    // 5-second practice countdown timer
    timerRaf: null,
    timerDeadline: 0,
    timerMode: null,
    timerGen: 0,

    // Send mode
    sendScope: "letters", // "letters" | "words"
    sendTarget: "E",
    sendWordIndex: 0,
    sendBuffer: "",
    sendLocked: false,
    sendMissedCurrent: false,
    sendStreak: 0,
    sendHits: 0,
    sendTotal: 0,

    // Single telegraph key state
    keyDownAt: 0,
    keyIsDown: false,
    holdRaf: null,
    dashThresholdMs: 185,

    // Receive mode
    recvScope: "letters", // "letters" | "words"
    recvTarget: "E",
    recvCueSound: true,
    recvCueLight: true,
    recvCueDots: false,
    recvStreak: 0,
    recvHits: 0,
    recvTotal: 0,
    recvAnswered: false,
    recvHintCount: 0,

    // Blinking Light (KTANE) mode
    lampBank: "ktane", // "ktane" | "common" | "letters"
    lampSpeed: "ktane", // "slow" | "ktane" | "fast"
    lampTarget: "SHELL",
    lampRunning: false,
    lampShowLoopInd: true,
    lampShowTape: false,
    lampAudio: false,
    lampHintCount: 0,
    lampTapeChunks: [],
    lampCountdownTimer: null,
    lampSolvedCurrent: false,

    // Reset button confirmation state
    resetArmed: false,
    resetTimer: null,
  };

  // =========================================================================
  // DOM References
  // =========================================================================

  const $ = (id) => document.getElementById(id);

  const dom = {
    topTabs: document.querySelectorAll("[data-top-mode]"),
    practiceSubbar: $("practice-subbar"),
    practiceTabs: document.querySelectorAll(".practice-pill[data-mode]"),
    learnStepBadge: $("learn-step-badge"),
    panels: {
      send: $("panel-send"),
      receive: $("panel-receive"),
      lamp: $("panel-lamp"),
    },

    btnVoice: $("btn-voice"),
    voiceBtnLabel: $("voice-btn-label"),
    voiceBar: $("voice-bar"),
    voicePulseDot: $("voice-pulse-dot"),
    voiceStatusText: $("voice-status-text"),
    voiceHeard: $("voice-heard"),
    btnVoiceStop: $("btn-voice-stop"),
    btnTheme: $("btn-theme"),
    iconSun: $("icon-sun"),
    iconMoon: $("icon-moon"),
    volumeControl: $("volume-control"),
    btnVolume: $("btn-volume"),
    volumePopover: $("volume-popover"),
    sliderVolumeQuick: $("slider-volume-quick"),
    valVolumeQuick: $("val-volume-quick"),
    volWave1: $("vol-wave-1"),
    volWave2: $("vol-wave-2"),
    volMuteX1: $("vol-mute-x1"),
    volMuteX2: $("vol-mute-x2"),
    btnMute: $("btn-mute"),
    muteLabel: $("mute-label"),
    btnReference: $("btn-reference"),
    btnSettings: $("btn-settings"),

    // Send
    sendStage: $("send-stage"),
    sendPromptLabel: $("send-prompt-label"),
    sendTarget: $("send-target"),
    sendHint: $("send-hint"),
    sendBuffer: $("send-buffer"),
    sendFeedback: $("send-feedback"),
    sendStreak: $("send-streak"),
    sendAccuracy: $("send-accuracy"),
    dualKeyer: $("dual-keyer"),
    singleKeyer: $("single-keyer"),
    btnDot: $("btn-dot"),
    btnDash: $("btn-dash"),
    btnTelegraph: $("btn-telegraph"),
    holdMeterFill: $("hold-meter-fill"),
    btnSendClear: $("btn-send-clear"),
    btnSendReveal: $("btn-send-reveal"),
    btnSendSkip: $("btn-send-skip"),

    // Receive
    recvStage: $("recv-stage"),
    recvPromptLabel: $("recv-prompt-label"),
    recvBeacon: $("recv-beacon"),
    recvTape: $("recv-tape"),
    recvImageHint: $("recv-image-hint"),
    recvInputRow: $("recv-input-row"),
    recvInput: $("recv-input"),
    recvFeedback: $("recv-feedback"),
    recvStreak: $("recv-streak"),
    recvAccuracy: $("recv-accuracy"),
    recvCueSound: $("recv-cue-sound"),
    recvCueLight: $("recv-cue-light"),
    recvCueDots: $("recv-cue-dots"),
    btnRecvCheck: $("btn-recv-check"),
    btnRecvReplay: $("btn-recv-replay"),
    btnRecvSlower: $("btn-recv-slower"),
    btnRecvHint: $("btn-recv-hint"),
    btnRecvReveal: $("btn-recv-reveal"),
    btnRecvNext: $("btn-recv-next"),
    recvAlphaGrid: $("recv-alpha-grid"),

    // Blinking Light (KTANE)
    lampStage: $("lamp-stage"),
    lampWorkspace: $("lamp-workspace"),
    lampSolved: $("lamp-solved"),
    ktaneBulb: $("ktane-bulb"),
    lampLoopLed: $("lamp-loop-led"),
    lampLoopText: $("lamp-loop-text"),
    lampTape: $("lamp-tape"),
    lampOptLoopInd: $("lamp-opt-loop-ind"),
    lampOptTape: $("lamp-opt-tape"),
    lampOptAudio: $("lamp-opt-audio"),
    lampAnswer: $("lamp-answer"),
    btnLampCheck: $("btn-lamp-check"),
    lampNotes: $("lamp-notes"),
    btnLampNotesClear: $("btn-lamp-notes-clear"),
    lampFeedback: $("lamp-feedback"),
    lampKeyboard: $("lamp-keyboard"),
    lampKtanePanel: $("lamp-ktane-panel"),
    lampKtaneList: $("lamp-ktane-list"),
    btnLampToggle: $("btn-lamp-toggle"),
    btnLampRestart: $("btn-lamp-restart"),
    btnLampHint: $("btn-lamp-hint"),
    btnLampReveal: $("btn-lamp-reveal"),
    btnLampNext: $("btn-lamp-next"),

    // Mastery strip & Guided Path
    masteryTitle: $("mastery-title"),
    masteryLegend: $("mastery-legend"),
    masteryGrid: $("mastery-grid"),
    guidedBar: $("guided-bar"),
    guidedStageLabel: $("guided-stage-label"),
    guidedStageLetters: $("guided-stage-letters"),
    guidedStageDesc: $("guided-stage-desc"),
    guidedReadiness: $("guided-readiness"),
    btnStagePrev: $("btn-stage-prev"),
    btnStageNext: $("btn-stage-next"),
    learnGraduationBar: $("learn-graduation-bar"),
    learnGradTitle: $("learn-grad-title"),
    learnGradDesc: $("learn-grad-desc"),
    stageUnlockToast: $("stage-unlock-toast"),

    // Modals
    modalSettings: $("modal-settings"),
    btnCloseSettings: $("btn-close-settings"),
    sliderVolume: $("slider-volume"),
    valVolume: $("val-volume"),
    sliderWpm: $("slider-wpm"),
    valWpm: $("val-wpm"),
    sliderPitch: $("slider-pitch"),
    valPitch: $("val-pitch"),
    chkNumbers: $("chk-numbers"),
    chkPunctuation: $("chk-punctuation"),
    poolPickerGrid: $("pool-picker-grid"),
    btnResetProgress: $("btn-reset-progress"),

    modalReference: $("modal-reference"),
    btnCloseReference: $("btn-close-reference"),
    refLettersGrid: $("ref-letters-grid"),
    refNumbersGrid: $("ref-numbers-grid"),
    refPunctuationGrid: $("ref-punctuation-grid"),

    modalKeyboardGuide: $("modal-keyboard-guide"),
    btnCloseGuide: $("btn-close-guide"),
    btnKeyboardGuideSend: $("btn-keyboard-guide-send"),
    btnKeyboardGuideSettings: $("btn-keyboard-guide-settings"),
    guideStepsAndroid: $("guide-steps-android"),
    guideStepsIos: $("guide-steps-ios"),

    // Hidden Dev Mode
    brandLogo: document.querySelector(".brand"),
    btnDevFab: $("btn-dev-fab"),
    modalDev: $("modal-dev"),
    btnCloseDev: $("btn-close-dev"),
    devStateSummary: $("dev-state-summary"),
    devForceInput: $("dev-force-input"),
    devForceBtn: $("dev-force-btn"),

    // 5-second practice countdown bars
    sendTimerBar: $("send-timer-bar"),
    sendTimerFill: $("send-timer-fill"),
    sendTimerText: $("send-timer-text"),
    recvTimerBar: $("recv-timer-bar"),
    recvTimerFill: $("recv-timer-fill"),
    recvTimerText: $("recv-timer-text"),
    lampTimerBar: $("lamp-timer-bar"),
    lampTimerFill: $("lamp-timer-fill"),
    lampTimerText: $("lamp-timer-text"),
  };

  // =========================================================================
  // Helpers
  // =========================================================================

  function getCurrentTrackStages() {
    return getTrackStages(persisted.learnTrack);
  }

  function getOptionalExtras() {
    const extras = [];
    if (persisted.includeNumbers) extras.push(...ALL_NUMBERS);
    if (persisted.includePunctuation) extras.push(...ALL_PUNCTUATION);
    return extras;
  }

  function getAllAvailableChars() {
    return [...ALL_LETTERS, ...getOptionalExtras()];
  }

  function isAlphabetGraduated() {
    if (persisted.alphabetGraduated) return true;
    const allDone = ALL_LETTERS.every(
      (ch) =>
        getCharMastery(persisted.stats, ch, "send") >= 0.55 &&
        getCharMastery(persisted.stats, ch, "receive") >= 0.55
    );
    if (allDone) {
      persisted.alphabetGraduated = true;
      savePersisted();
    }
    return allDone;
  }

  let unlockToastTimer = null;

  function showStageUnlockToast(message) {
    if (!dom.stageUnlockToast) return;
    clearTimeout(unlockToastTimer);
    dom.stageUnlockToast.textContent = message;
    dom.stageUnlockToast.hidden = false;
    unlockToastTimer = setTimeout(() => {
      dom.stageUnlockToast.hidden = true;
    }, 6000);
  }

  function renderGuidedBar() {
    const isLearn = runtime.topMode === "learn";
    dom.guidedBar.hidden = !isLearn;
    dom.practiceSubbar.hidden = isLearn;
    if (!isLearn) {
      if (dom.learnGraduationBar) dom.learnGraduationBar.hidden = true;
      return;
    }

    const stages = getCurrentTrackStages();
    const track = persisted.learnTrack || "alphabet";
    const phase = persisted.guidedPhase === "receive" ? "receive" : "send";
    const stageIdx = Math.max(0, Math.min(stages.length - 1, persisted.guidedStage));
    const stage = stages[stageIdx];
    const readiness = getStageReadiness(persisted.stats, stageIdx, phase, stages);

    updateSegmented("[data-learn-phase]", "learnPhase", phase);
    const phaseLabel = phase === "send" ? "Phase 1 (Send)" : "Phase 2 (Receive)";
    const trackPrefix =
      track === "numbers"
        ? "Numbers · "
        : track === "punctuation"
        ? "Punctuation · "
        : track === "extras"
        ? "Numbers & Punct · "
        : "";
    dom.guidedStageLabel.textContent = `${trackPrefix}${phaseLabel} · Stage ${stage.id}/${stages.length} · ${stage.name}`;
    dom.guidedStageLetters.textContent = stage.letters.join("  ");
    dom.guidedStageDesc.textContent = stage.desc;

    if (stageIdx >= stages.length - 1 && readiness.isReady) {
      dom.guidedReadiness.textContent =
        phase === "send"
          ? "Ready for Phase 2!"
          : track === "alphabet"
          ? "Alphabet graduated!"
          : "Track mastered!";
    } else {
      dom.guidedReadiness.textContent = `${readiness.readyCount}/${readiness.totalCount} ready`;
    }

    dom.btnStagePrev.disabled = stageIdx <= 0;
    dom.btnStageNext.disabled = stageIdx >= stages.length - 1;

    // Show optional Numbers & Punctuation graduation bar once A-Z Send + Receive are graduated (or while in a bonus track)
    if (dom.learnGraduationBar) {
      const showGradBar = isAlphabetGraduated() || track !== "alphabet";
      dom.learnGraduationBar.hidden = !showGradBar;
      if (showGradBar) {
        dom.learnGradTitle.textContent =
          track === "alphabet"
            ? "Alphabet Graduated (Send + Receive)!"
            : "Bonus Track Active";
        dom.learnGradDesc.textContent =
          track === "alphabet"
            ? "Optional next steps — learn numbers or punctuation (Send first, then Receive):"
            : "Switch tracks anytime, or return to A–Z Alphabet:";
        document.querySelectorAll("[data-learn-track]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.learnTrack === track);
        });
      }
    }
  }

  function applyGuidedStage(
    stageIndex,
    announce = false,
    phaseOverride = null,
    trackOverride = null
  ) {
    if (trackOverride && ["alphabet", "numbers", "punctuation", "extras"].includes(trackOverride)) {
      persisted.learnTrack = trackOverride;
    }
    if (phaseOverride === "send" || phaseOverride === "receive") {
      persisted.guidedPhase = phaseOverride;
    }
    const stages = getCurrentTrackStages();
    const clamped = Math.max(0, Math.min(stages.length - 1, stageIndex));
    persisted.guidedMode = true;
    persisted.guidedStage = clamped;
    const pool = getStagePool(clamped, stages);
    persisted.activePool =
      persisted.learnTrack === "alphabet" ? [...pool, ...getOptionalExtras()] : pool;
    savePersisted();

    renderGuidedBar();
    renderMasteryStrip();
    renderReceiveAlphaGrid();
    renderPoolPicker();

    if (announce) {
      const stage = stages[clamped];
      const phaseName = persisted.guidedPhase === "receive" ? "Receive" : "Send";
      const wordBonus =
        persisted.learnTrack === "alphabet" && clamped === 1
          ? " Easy real words are now unlocked!"
          : "";
      showStageUnlockToast(
        `${phaseName} Stage ${stage.id} Unlocked: ${stage.name} (${stage.letters.join(", ")})!${wordBonus}`
      );
      audio.playFeedback("ok");
    }
  }

  function recordResult(char, direction, isHit) {
    const ch = char.toUpperCase();
    if (!MORSE_MAP[ch]) return;
    if (!persisted.stats[ch]) {
      persisted.stats[ch] = {
        send: { hits: 0, misses: 0, streak: 0 },
        receive: { hits: 0, misses: 0, streak: 0 },
      };
    }
    const bucket = persisted.stats[ch][direction];
    if (isHit) {
      bucket.hits += 1;
      bucket.streak += 1;
    } else {
      bucket.misses += 1;
      bucket.streak = 0;
    }
    savePersisted();

    // Auto-advance Guided Path within the current track & phase
    if (isHit && runtime.topMode === "learn" && direction === persisted.guidedPhase) {
      const stages = getCurrentTrackStages();
      const readiness = getStageReadiness(
        persisted.stats,
        persisted.guidedStage,
        persisted.guidedPhase,
        stages
      );
      if (readiness.isReady) {
        if (persisted.guidedStage < stages.length - 1) {
          applyGuidedStage(persisted.guidedStage + 1, true);
          return;
        } else if (persisted.guidedPhase === "send") {
          const trackLabel =
            persisted.learnTrack === "alphabet"
              ? "All 26 Letters"
              : persisted.learnTrack === "numbers"
              ? "All 10 Numbers"
              : persisted.learnTrack === "punctuation"
              ? "All Punctuation Marks"
              : "All Numbers & Punctuation";
          applyGuidedStage(0, false, "receive");
          showStageUnlockToast(
            `${trackLabel} Learned in Send! Phase 2 Unlocked: Learn to Receive!`
          );
          audio.playFeedback("ok");
          return;
        } else if (persisted.learnTrack === "alphabet" && !persisted.alphabetGraduated) {
          persisted.alphabetGraduated = true;
          savePersisted();
          renderGuidedBar();
          renderMasteryStrip();
          showStageUnlockToast(
            "Alphabet Graduated in Send & Receive! Optional Numbers & Punctuation tracks are now unlocked above."
          );
          audio.playFeedback("ok");
          return;
        }
      }
    }

    renderGuidedBar();
    renderMasteryStrip();
  }

  // =========================================================================
  // 5-Second Practice Countdown Timer & Proficiency Penalty
  // =========================================================================

  function getTimerEls(mode) {
    if (mode === "send") {
      return { bar: dom.sendTimerBar, fill: dom.sendTimerFill, text: dom.sendTimerText };
    }
    if (mode === "receive") {
      return { bar: dom.recvTimerBar, fill: dom.recvTimerFill, text: dom.recvTimerText };
    }
    if (mode === "lamp") {
      return { bar: dom.lampTimerBar, fill: dom.lampTimerFill, text: dom.lampTimerText };
    }
    return null;
  }

  function resetTimerBarVisual(mode) {
    const els = getTimerEls(mode);
    if (!els || !els.bar) return;
    els.bar.hidden = !persisted.timedMode;
    els.bar.classList.remove("is-urgent");
    els.fill.style.width = "100%";
    els.text.textContent = `${(PRACTICE_TIMER_MS / 1000).toFixed(1)}s`;
  }

  function syncTimerToggles() {
    document.querySelectorAll("[data-timer-toggle]").forEach((btn) => {
      btn.classList.toggle("is-on", persisted.timedMode);
      btn.setAttribute("aria-pressed", String(persisted.timedMode));
    });
    ["send", "receive", "lamp"].forEach((m) => resetTimerBarVisual(m));
  }

  function stopPracticeTimer() {
    runtime.timerGen += 1;
    if (runtime.timerRaf) {
      cancelAnimationFrame(runtime.timerRaf);
      runtime.timerRaf = null;
    }
    runtime.timerMode = null;
  }

  /**
   * Reduce proficiency for each unique character in `chars` when the 5s timer expires.
   * Increments misses, decrements hits (down to 0), and resets streak so the mastery bar visibly drops.
   */
  function penalizeTimeout(chars, direction) {
    const unique = [...new Set(chars.map((c) => c.toUpperCase()))];
    for (const ch of unique) {
      if (!MORSE_MAP[ch]) continue;
      if (!persisted.stats[ch]) {
        persisted.stats[ch] = {
          send: { hits: 0, misses: 0, streak: 0 },
          receive: { hits: 0, misses: 0, streak: 0 },
        };
      }
      const bucket = persisted.stats[ch][direction];
      bucket.misses += 1;
      bucket.hits = Math.max(0, bucket.hits - 1);
      bucket.streak = 0;
    }
    savePersisted();
    renderGuidedBar();
    renderMasteryStrip();
  }

  function startPracticeTimer(mode) {
    stopPracticeTimer();
    const els = getTimerEls(mode);
    if (!els || !els.bar) return;
    els.bar.hidden = !persisted.timedMode;
    if (!persisted.timedMode || runtime.mode !== mode || isModalOpen()) return;

    const gen = runtime.timerGen;
    runtime.timerMode = mode;
    runtime.timerDeadline = performance.now() + PRACTICE_TIMER_MS;
    els.bar.classList.remove("is-urgent");

    const tick = (now) => {
      if (gen !== runtime.timerGen || !persisted.timedMode || runtime.mode !== mode) {
        return;
      }
      if (isModalOpen()) {
        stopPracticeTimer();
        resetTimerBarVisual(mode);
        return;
      }
      const remaining = Math.max(0, runtime.timerDeadline - now);
      const pct = (remaining / PRACTICE_TIMER_MS) * 100;
      els.fill.style.width = `${pct.toFixed(1)}%`;
      els.text.textContent = `${(remaining / 1000).toFixed(1)}s`;
      els.bar.classList.toggle("is-urgent", remaining <= 1500);

      if (remaining <= 0) {
        runtime.timerRaf = null;
        handlePracticeTimeout(mode, gen);
        return;
      }
      runtime.timerRaf = requestAnimationFrame(tick);
    };

    runtime.timerRaf = requestAnimationFrame(tick);
  }

  function handlePracticeTimeout(mode, gen) {
    if (gen !== runtime.timerGen || !persisted.timedMode || runtime.mode !== mode || isModalOpen()) {
      return;
    }

    if (mode === "send") {
      if (runtime.sendLocked) return;
      runtime.sendLocked = true;
      runtime.sendTotal += 1;
      runtime.sendStreak = 0;
      runtime.sendMissedCurrent = true;
      const ch = getCurrentSendChar();
      const expected = MORSE_MAP[ch] || "";
      penalizeTimeout([ch], "send");
      flashStage(dom.sendStage, "err");
      audio.playFeedback("err");
      dom.sendFeedback.textContent = `Time’s up! ${ch} is ${formatMorseDisplay(expected)} — proficiency reduced`;
      dom.sendFeedback.className = "feedback-banner is-err";
      dom.sendStreak.textContent = "0";
      dom.sendAccuracy.textContent = formatAccuracy(runtime.sendHits, runtime.sendTotal);
      if (persisted.hintMode !== "off") {
        populateSendHint(ch);
      }
      setTimeout(() => {
        if (runtime.mode !== "send") return;
        if (runtime.topMode === "learn") advanceLearnStep();
        else nextSendTarget();
      }, 950);
    } else if (mode === "receive") {
      if (runtime.recvAnswered) return;
      runtime.recvAnswered = true;
      runtime.recvTotal += 1;
      runtime.recvStreak = 0;
      const target = runtime.recvTarget.toUpperCase();
      penalizeTimeout(target.split(""), "receive");
      flashStage(dom.recvStage, "err");
      audio.playFeedback("err");
      const breakdown = target
        .split("")
        .map((c) => `${c}(${formatMorseDisplay(MORSE_MAP[c])})`)
        .join(" ");
      dom.recvFeedback.textContent = `Time’s up! Answer was ${target} (${breakdown}) — proficiency reduced`;
      dom.recvFeedback.className = "feedback-banner is-err";
      dom.recvStreak.textContent = "0";
      dom.recvAccuracy.textContent = formatAccuracy(runtime.recvHits, runtime.recvTotal);
      setTimeout(() => {
        if (runtime.mode !== "receive") return;
        if (runtime.topMode === "learn") advanceLearnStep();
        else nextReceiveTarget();
      }, 1150);
    } else if (mode === "lamp") {
      if (runtime.lampSolvedCurrent || !runtime.lampRunning) return;
      stopLampLoop();
      const target = runtime.lampTarget.toUpperCase();
      penalizeTimeout(target.split(""), "receive");
      flashStage(dom.lampStage, "err");
      audio.playFeedback("err");
      dom.lampFeedback.textContent = `Time’s up! Word was ${target} — proficiency reduced`;
      dom.lampFeedback.className = "feedback-banner is-err";
      setTimeout(() => {
        if (runtime.mode !== "lamp") return;
        nextLampSignal();
      }, 1300);
    }
  }

  function flashStage(el, kind) {
    el.classList.remove("flash-ok", "flash-err");
    void el.offsetWidth; // trigger reflow for animation replay
    el.classList.add(kind === "ok" ? "flash-ok" : "flash-err");
    setTimeout(() => {
      el.classList.remove("flash-ok", "flash-err");
    }, 360);
  }

  function formatAccuracy(hits, total) {
    if (total === 0) return "—";
    return `${Math.round((hits / total) * 100)}%`;
  }

  function syncAudioSettings() {
    const vol = Math.max(0, Math.min(100, Number(persisted.volume ?? 70)));
    const effectivelyMuted = persisted.muted || vol === 0;

    audio.setFrequency(persisted.pitch);
    audio.setVolume(vol);
    audio.setMuted(effectivelyMuted);

    const displayVal = effectivelyMuted ? 0 : vol;
    dom.muteLabel.textContent = effectivelyMuted ? "Muted" : `${vol}%`;
    dom.btnVolume.classList.toggle("is-active", !effectivelyMuted);

    dom.sliderVolumeQuick.value = String(displayVal);
    dom.valVolumeQuick.textContent = `${displayVal}%`;
    dom.sliderVolume.value = String(displayVal);
    dom.valVolume.textContent = `${displayVal}%`;
    dom.btnMute.textContent = effectivelyMuted ? "Unmute Audio" : "Mute Audio";

    // Update speaker icon waves vs muted X
    dom.volWave1.hidden = effectivelyMuted;
    dom.volWave2.hidden = effectivelyMuted || vol < 50;
    dom.volMuteX1.hidden = !effectivelyMuted;
    dom.volMuteX2.hidden = !effectivelyMuted;
  }

  function setVolumePopoverOpen(open) {
    dom.volumePopover.hidden = !open;
    dom.btnVolume.setAttribute("aria-expanded", String(open));
  }

  function applyVolumeChange(newVal, playPreview = false) {
    const v = Math.max(0, Math.min(100, Number(newVal) || 0));
    persisted.volume = v;
    persisted.muted = v === 0;
    savePersisted();
    syncAudioSettings();
    if (playPreview && v > 0) {
      audio.playToneBurst(75);
    }
  }

  function applyTheme(theme) {
    const resolved = theme === "light" ? "light" : "dark";
    persisted.theme = resolved;
    document.documentElement.dataset.theme = resolved;
    const isLight = resolved === "light";
    dom.iconSun.hidden = isLight;
    dom.iconMoon.hidden = !isLight;
    dom.btnTheme.setAttribute(
      "aria-label",
      isLight ? "Switch to dark mode" : "Switch to light mode"
    );
    dom.btnTheme.title = isLight ? "Switch to dark mode" : "Switch to light mode";
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", isLight ? "#f5f1ea" : "#131210");
  }

  function updateVoicePrompt() {
    const voice = window.MorseVoice?.engine;
    if (!voice || !voice.active) return;
    dom.voiceBar.classList.remove("is-error");
    dom.voicePulseDot.hidden = false;

    if (runtime.mode === "send") {
      dom.voiceStatusText.textContent = 'Listening — say "dot / dash" or "dit / dah"';
    } else if (runtime.mode === "receive") {
      dom.voiceStatusText.textContent =
        runtime.recvScope === "letters"
          ? 'Listening — say the letter (e.g. "A", "Alpha")'
          : "Listening — say the decoded word";
    } else if (runtime.mode === "lamp") {
      dom.voiceStatusText.textContent =
        runtime.lampBank === "letters"
          ? 'Listening — say the letter (e.g. "S", "Sierra")'
          : 'Listening — say the decoded word (e.g. "shell")';
    }
  }

  function handleVoiceTranscript(primary, alternatives) {
    if (isModalOpen()) return;
    const { parseMorseSpeech, parseLetterSpeech, parseWordSpeech } = window.MorseVoice;
    dom.voiceHeard.textContent = `Heard: "${primary}"`;

    if (runtime.mode === "send") {
      if (runtime.sendLocked) return;
      let symbols = [];
      for (const alt of alternatives) {
        symbols = parseMorseSpeech(alt);
        if (symbols.length > 0) break;
      }
      if (symbols.length === 0) return;
      for (const sym of symbols) {
        if (runtime.sendLocked) break;
        inputSendSymbol(sym, true);
      }
      return;
    }

    if (runtime.mode === "receive") {
      if (runtime.recvAnswered) return;
      if (runtime.recvScope === "letters") {
        let letter = null;
        for (const alt of alternatives) {
          const parsed = parseLetterSpeech(alt);
          if (parsed && MORSE_MAP[parsed]) {
            letter = parsed;
            if (letter === runtime.recvTarget.toUpperCase()) break;
          }
        }
        if (letter) checkReceiveAnswer(letter);
      } else {
        const target = runtime.recvTarget.toUpperCase();
        let word = "";
        for (const alt of alternatives) {
          const parsed = parseWordSpeech(alt);
          if (!parsed) continue;
          if (!word) word = parsed;
          if (parsed === target) {
            word = parsed;
            break;
          }
        }
        if (word) {
          dom.recvInput.value = word;
          checkReceiveAnswer(word);
        }
      }
      return;
    }

    if (runtime.mode === "lamp") {
      if (runtime.lampSolvedCurrent) return;
      if (runtime.lampBank === "letters") {
        for (const alt of alternatives) {
          const parsed = parseLetterSpeech(alt);
          if (parsed && MORSE_MAP[parsed]) {
            dom.lampAnswer.value = parsed;
            checkLampAnswer();
            return;
          }
        }
      } else {
        const target = runtime.lampTarget.toUpperCase();
        const ktaneSet = runtime.lampBank === "ktane" ? new Set(KTANE_WORDS) : null;
        let chosen = "";
        for (const alt of alternatives) {
          const parsed = parseWordSpeech(alt);
          if (!parsed) continue;
          if (parsed === target) {
            chosen = parsed;
            break;
          }
          if (ktaneSet && ktaneSet.has(parsed)) {
            chosen = parsed;
          } else if (!chosen) {
            chosen = parsed;
          }
        }
        if (chosen) {
          dom.lampAnswer.value = chosen;
          updateLampKtaneFilter();
          checkLampAnswer();
        }
      }
    }
  }

  function isModalOpen() {
    return (
      dom.modalSettings.classList.contains("is-open") ||
      dom.modalReference.classList.contains("is-open") ||
      dom.modalKeyboardGuide.classList.contains("is-open") ||
      Boolean(dom.modalDev && dom.modalDev.classList.contains("is-open"))
    );
  }

  function setGuideOs(os) {
    const isIos = os === "ios";
    dom.guideStepsAndroid.hidden = isIos;
    dom.guideStepsIos.hidden = !isIos;
    document.querySelectorAll("[data-guide-os]").forEach((btn) => {
      const active = btn.dataset.guideOs === os;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function openKeyboardGuide() {
    setVolumePopoverOpen(false);
    dom.modalSettings.classList.remove("is-open");
    const isIosDevice = /iPad|iPhone|iPod/i.test(navigator.userAgent || "");
    setGuideOs(isIosDevice ? "ios" : "android");
    dom.modalKeyboardGuide.classList.add("is-open");
  }

  // =========================================================================
  // Mode Switching (Learn vs. Practice)
  // =========================================================================

  function switchTopMode(newTopMode) {
    runtime.topMode = newTopMode === "practice" ? "practice" : "learn";
    persisted.guidedMode = runtime.topMode === "learn";

    if (runtime.topMode === "learn") {
      const stages = getCurrentTrackStages();
      const pool = getStagePool(persisted.guidedStage, stages);
      persisted.activePool =
        persisted.learnTrack === "alphabet" ? [...pool, ...getOptionalExtras()] : pool;
    } else {
      let free =
        persisted.freePool && persisted.freePool.length > 0
          ? [...persisted.freePool]
          : [...ALL_LETTERS];
      if (persisted.includeNumbers) {
        free = [...new Set([...free, ...ALL_NUMBERS])];
      } else {
        free = free.filter((c) => !ALL_NUMBERS.includes(c));
      }
      if (persisted.includePunctuation) {
        free = [...new Set([...free, ...ALL_PUNCTUATION])];
      } else {
        free = free.filter((c) => !ALL_PUNCTUATION.includes(c));
      }
      persisted.activePool = free.length > 0 ? free : [...ALL_LETTERS];
    }
    savePersisted();

    dom.topTabs.forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.topMode === runtime.topMode));
    });

    renderGuidedBar();
    renderMasteryStrip();
    renderReceiveAlphaGrid();
    renderPoolPicker();

    if (runtime.topMode === "learn") {
      runtime.learnTurnCount = 0;
      advanceLearnStep(true);
    } else {
      switchMode(runtime.practiceMode || "send");
    }
  }

  /**
   * Unified Learn lesson step:
   *  - Phase 1 (Send): goes through all stages purely in Send mode
   *    (letters + Stage 2+ easy words on the Alphabet track; pure symbols on Numbers/Punctuation tracks).
   *  - Phase 2 (Receive): goes through all stages in Receive mode.
   */
  function advanceLearnStep(initial = false) {
    const phase = persisted.guidedPhase === "receive" ? "receive" : "send";
    const track = persisted.learnTrack || "alphabet";
    const stageIdx = persisted.guidedStage;
    const turn = runtime.learnTurnCount;
    runtime.learnTurnCount += 1;

    const nextKind = phase;
    let nextScope = "letters";

    if (!initial && track === "alphabet" && stageIdx >= 1) {
      // Alphabet Stages 2-7: 3 letters, then 1 easy word made only of unlocked letters
      nextScope = turn % 4 === 3 ? "words" : "letters";
    }

    if (dom.learnStepBadge) {
      const unit =
        track === "numbers"
          ? "Number"
          : track === "punctuation"
          ? "Punctuation"
          : track === "extras"
          ? "Symbol"
          : "Letter";
      const labelMap = {
        "send:letters": `Send · ${unit}`,
        "receive:letters": `Receive · ${unit}`,
        "send:words": "Send · Easy Word",
        "receive:words": "Receive · Easy Word",
      };
      dom.learnStepBadge.textContent = labelMap[`${nextKind}:${nextScope}`] || "Lesson";
    }

    if (nextKind === "send") {
      runtime.sendScope = nextScope;
      updateSegmented("[data-send-scope]", "sendScope", nextScope);
      switchMode("send", true);
      nextSendTarget();
    } else {
      runtime.recvScope = nextScope;
      updateSegmented("[data-recv-scope]", "recvScope", nextScope);
      switchMode("receive", true);
      nextReceiveTarget();
    }
  }

  function switchMode(newMode, fromLearn = false) {
    stopPracticeTimer();
    clearLampCountdown();
    audio.stopAll();
    dom.recvBeacon.classList.remove("is-lit");
    dom.ktaneBulb.classList.remove("is-lit");
    runtime.lampRunning = false;

    runtime.mode = newMode;
    if (!fromLearn && runtime.topMode === "practice") {
      runtime.practiceMode = newMode;
    }

    dom.practiceTabs.forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.mode === newMode));
    });
    Object.entries(dom.panels).forEach(([key, panel]) => {
      panel.classList.toggle("is-active", key === newMode);
    });
    updateVoicePrompt();

    if (fromLearn) return;

    if (newMode === "send") {
      renderSendPrompt();
      startPracticeTimer("send");
    } else if (newMode === "receive") {
      dom.recvInputRow.hidden = runtime.recvScope === "letters";
      renderReceiveAlphaGrid();
      resetTimerBarVisual("receive");
      playReceiveCurrent();
    } else if (newMode === "lamp") {
      startLampLoop();
    }
  }

  // =========================================================================
  // MODE 1: SEND (Encode)
  // =========================================================================

  function getCurrentSendChar() {
    return runtime.sendScope === "words"
      ? runtime.sendTarget[runtime.sendWordIndex]
      : runtime.sendTarget;
  }

  function nextSendTarget(forcedChar = null) {
    stopPracticeTimer();
    runtime.sendBuffer = "";
    runtime.sendWordIndex = 0;
    runtime.sendMissedCurrent = false;
    runtime.sendLocked = false;

    if (forcedChar && MORSE_MAP[forcedChar]) {
      runtime.sendScope = "letters";
      updateSegmented("[data-send-scope]", "sendScope", "letters");
      runtime.sendTarget = forcedChar;
    } else if (runtime.sendScope === "letters") {
      runtime.sendTarget = pickAdaptiveChar(
        persisted.activePool,
        persisted.stats,
        "send",
        runtime.sendTarget
      );
    } else {
      runtime.sendTarget = pickWord(
        COMMON_WORDS,
        persisted.activePool,
        runtime.sendTarget,
        persisted.stats,
        "send"
      );
    }

    dom.sendFeedback.textContent = "";
    dom.sendFeedback.className = "feedback-banner";
    renderSendPrompt();
    if (runtime.mode === "send") {
      startPracticeTimer("send");
    }
  }

  function renderSendPrompt() {
    const ch = getCurrentSendChar();
    const expectedCode = MORSE_MAP[ch] || "";

    if (runtime.sendScope === "letters") {
      const punctName = PUNCTUATION_NAMES[ch];
      dom.sendPromptLabel.textContent = punctName
        ? `Tap this symbol in Morse (${punctName})`
        : ALL_NUMBERS.includes(ch)
        ? "Tap this number in Morse"
        : "Tap this letter in Morse";
      dom.sendTarget.className = "target-char";
      dom.sendTarget.textContent = ch;
    } else {
      dom.sendPromptLabel.textContent = "Tap each letter of the word";
      dom.sendTarget.className = "target-word";
      dom.sendTarget.innerHTML = runtime.sendTarget
        .split("")
        .map((letter, idx) => {
          const cls =
            idx < runtime.sendWordIndex
              ? "word-letter is-done"
              : idx === runtime.sendWordIndex
              ? "word-letter is-current"
              : "word-letter";
          return `<span class="${cls}">${letter}</span>`;
        })
        .join("");
    }

    // Hint visibility (with Hello Morse visual mnemonic)
    const mastery = getCharMastery(persisted.stats, ch, "send");
    const showHint =
      persisted.hintMode === "always" ||
      (persisted.hintMode === "auto" && (runtime.sendMissedCurrent || mastery < 0.22));

    if (showHint) {
      populateSendHint(ch);
    } else {
      dom.sendHint.classList.remove("is-visible");
      dom.sendHint.innerHTML = "";
    }

    renderSendBuffer();
    dom.sendStreak.textContent = String(runtime.sendStreak);
    dom.sendAccuracy.textContent = formatAccuracy(runtime.sendHits, runtime.sendTotal);
  }

  function populateSendHint(ch) {
    const expectedCode = MORSE_MAP[ch] || "";
    const mnemonic = window.MorseMnemonics?.[ch];
    if (mnemonic) {
      dom.sendHint.innerHTML = `
        <img class="mnemonic-img" src="${mnemonic.img}" alt="${mnemonic.word} Morse mnemonic" />
        <div class="mnemonic-meta">
          <span class="mnemonic-word">${mnemonic.word}</span>
          <span class="mnemonic-code">${formatMorseDisplay(expectedCode)}</span>
          <span class="mnemonic-cue">${mnemonic.cue}</span>
        </div>
      `;
    } else {
      const punctName = PUNCTUATION_NAMES[ch];
      dom.sendHint.innerHTML = `
        <div class="mnemonic-meta" style="align-items:center; text-align:center;">
          ${punctName ? `<span class="mnemonic-word">${punctName}</span>` : ""}
          <span class="mnemonic-code">${ch}  ${formatMorseDisplay(expectedCode)}</span>
        </div>
      `;
    }
    dom.sendHint.classList.add("is-visible");
  }

  function renderSendBuffer() {
    if (!runtime.sendBuffer) {
      dom.sendBuffer.innerHTML =
        '<span class="morse-buffer-placeholder">Tap dot or dash…</span>';
      return;
    }
    dom.sendBuffer.innerHTML = runtime.sendBuffer
      .split("")
      .map((sym) =>
        sym === "."
          ? '<span class="morse-sym is-dot" aria-label="dot"></span>'
          : '<span class="morse-sym is-dash" aria-label="dash"></span>'
      )
      .join("");
  }

  function inputSendSymbol(sym, playTone = true) {
    if (runtime.mode !== "send" || runtime.sendLocked || isModalOpen()) return;

    const unit = audio.unitMs(persisted.wpm);
    if (playTone) {
      audio.playToneBurst(sym === "." ? unit : unit * 2.6);
    }

    runtime.sendBuffer += sym;
    renderSendBuffer();

    const ch = getCurrentSendChar();
    const expected = MORSE_MAP[ch];

    if (runtime.sendBuffer === expected) {
      // Exact match!
      stopPracticeTimer();
      runtime.sendLocked = true;
      runtime.sendHits += 1;
      runtime.sendTotal += 1;
      runtime.sendStreak += 1;
      recordResult(ch, "send", true);
      flashStage(dom.sendStage, "ok");
      audio.playFeedback("ok");

      if (
        runtime.sendScope === "words" &&
        runtime.sendWordIndex < runtime.sendTarget.length - 1
      ) {
        dom.sendFeedback.textContent = `${ch} (${formatMorseDisplay(expected)}) — nice!`;
        dom.sendFeedback.className = "feedback-banner is-ok";
        setTimeout(() => {
          runtime.sendWordIndex += 1;
          runtime.sendBuffer = "";
          runtime.sendMissedCurrent = false;
          runtime.sendLocked = false;
          renderSendPrompt();
          if (runtime.mode === "send") startPracticeTimer("send");
        }, 240);
      } else {
        dom.sendFeedback.textContent =
          runtime.sendScope === "words"
            ? `Word "${runtime.sendTarget}" sent!`
            : `Correct — ${ch} is ${formatMorseDisplay(expected)}`;
        dom.sendFeedback.className = "feedback-banner is-ok";
        setTimeout(() => {
          if (runtime.topMode === "learn") advanceLearnStep();
          else nextSendTarget();
        }, 360);
      }
    } else if (!expected.startsWith(runtime.sendBuffer)) {
      // Wrong prefix — immediate feedback so user can retry cleanly
      runtime.sendLocked = true;
      runtime.sendTotal += 1;
      runtime.sendStreak = 0;
      runtime.sendMissedCurrent = true;
      recordResult(ch, "send", false);
      flashStage(dom.sendStage, "err");
      audio.playFeedback("err");

      const hintText =
        persisted.hintMode === "off"
          ? "Not quite — try again"
          : `Not quite — ${ch} is ${formatMorseDisplay(expected)}`;
      dom.sendFeedback.textContent = hintText;
      dom.sendFeedback.className = "feedback-banner is-err";

      if (persisted.hintMode !== "off") {
        populateSendHint(ch);
      }

      setTimeout(() => {
        runtime.sendBuffer = "";
        runtime.sendLocked = false;
        renderSendPrompt();
      }, 480);
    }
  }

  function applyKeyerStyle(style) {
    persisted.keyerStyle = style;
    savePersisted();
    dom.dualKeyer.hidden = style !== "dual";
    dom.singleKeyer.hidden = style !== "single";
    updateSegmented("[data-keyer]", "keyer", style);
  }

  // Single telegraph key press/release mechanics
  function startTelegraphPress() {
    if (runtime.keyIsDown || runtime.sendLocked || runtime.mode !== "send" || isModalOpen()) {
      return;
    }
    runtime.keyIsDown = true;
    runtime.keyDownAt = performance.now();
    dom.btnTelegraph.classList.add("is-pressed");
    audio.startLiveTone();

    const animateMeter = () => {
      if (!runtime.keyIsDown) return;
      const elapsed = performance.now() - runtime.keyDownAt;
      const pct = Math.min(100, (elapsed / (runtime.dashThresholdMs * 2.4)) * 100);
      dom.holdMeterFill.style.width = `${pct}%`;
      dom.holdMeterFill.style.backgroundColor =
        elapsed >= runtime.dashThresholdMs ? "var(--amber-bright)" : "var(--amber)";
      runtime.holdRaf = requestAnimationFrame(animateMeter);
    };
    runtime.holdRaf = requestAnimationFrame(animateMeter);
  }

  function endTelegraphPress() {
    if (!runtime.keyIsDown) return;
    runtime.keyIsDown = false;
    dom.btnTelegraph.classList.remove("is-pressed");
    audio.stopLiveTone();
    if (runtime.holdRaf) cancelAnimationFrame(runtime.holdRaf);
    dom.holdMeterFill.style.width = "0%";

    const elapsed = performance.now() - runtime.keyDownAt;
    const sym = elapsed >= runtime.dashThresholdMs ? "-" : ".";
    inputSendSymbol(sym, false); // tone was already played live
  }

  // =========================================================================
  // MODE 2: RECEIVE (Decode)
  // =========================================================================

  function nextReceiveTarget(forcedChar = null) {
    runtime.recvAnswered = false;
    runtime.recvHintCount = 0;
    dom.recvInput.value = "";
    dom.recvTape.textContent = "";
    dom.recvImageHint.innerHTML = "";
    dom.recvImageHint.hidden = true;
    dom.recvFeedback.textContent = "";
    dom.recvFeedback.className = "feedback-banner";

    if (forcedChar && MORSE_MAP[forcedChar]) {
      runtime.recvScope = "letters";
      updateSegmented("[data-recv-scope]", "recvScope", "letters");
      runtime.recvTarget = forcedChar;
    } else if (runtime.recvScope === "letters") {
      runtime.recvTarget = pickAdaptiveChar(
        persisted.activePool,
        persisted.stats,
        "receive",
        runtime.recvTarget
      );
    } else {
      runtime.recvTarget = pickWord(
        COMMON_WORDS,
        persisted.activePool,
        runtime.recvTarget,
        persisted.stats,
        "receive"
      );
    }

    dom.recvInputRow.hidden = runtime.recvScope === "letters";
    dom.recvPromptLabel.textContent =
      runtime.recvScope === "letters"
        ? "Press a key or tap the letter below"
        : "Listen or watch & type the word";
    dom.recvInput.placeholder = "Type word & press Enter…";

    dom.recvStreak.textContent = String(runtime.recvStreak);
    dom.recvAccuracy.textContent = formatAccuracy(runtime.recvHits, runtime.recvTotal);

    if (runtime.mode === "receive") {
      stopPracticeTimer();
      resetTimerBarVisual("receive");
      playReceiveCurrent();
    }
  }

  function playReceiveCurrent(speedOffset = 0) {
    const wpm = Math.max(7, persisted.wpm + speedOffset);
    dom.recvTape.textContent = "";
    let tapeChunks = [];
    let currentChunk = "";

    audio.playSequence(runtime.recvTarget, {
      wpm,
      farnsworthMultiplier: runtime.recvScope === "words" ? 1.85 : 1.3,
      sound: runtime.recvCueSound,
      loop: false,
      onLetterStart: (_ch, idx) => {
        if (idx > 0 && currentChunk) {
          tapeChunks.push(currentChunk);
          currentChunk = "";
        }
      },
      onSignal: (isOn, sym) => {
        if (runtime.recvCueLight) {
          dom.recvBeacon.classList.toggle("is-lit", isOn);
        } else {
          dom.recvBeacon.classList.remove("is-lit");
        }
        if (isOn && sym && runtime.recvCueDots) {
          currentChunk += sym === "." ? "·" : "−";
          dom.recvTape.textContent = [...tapeChunks, currentChunk].join("  ");
        }
      },
      onComplete: () => {
        if (runtime.mode === "receive" && !runtime.recvAnswered) {
          startPracticeTimer("receive");
        }
      },
    });
  }

  function checkReceiveAnswer(directGuess = null) {
    if (runtime.recvAnswered) {
      nextReceiveTarget();
      return;
    }
    const guess = (directGuess !== null ? directGuess : dom.recvInput.value)
      .trim()
      .toUpperCase();
    if (!guess) return;

    const target = runtime.recvTarget.toUpperCase();
    const mnemonicWord =
      target.length === 1 && window.MorseMnemonics?.[target]
        ? ` · ${window.MorseMnemonics[target].word}`
        : "";
    const breakdown = target
      .split("")
      .map((c) => `${c}(${formatMorseDisplay(MORSE_MAP[c])})`)
      .join(" ") + mnemonicWord;

    runtime.recvTotal += 1;

    if (guess === target) {
      stopPracticeTimer();
      runtime.recvAnswered = true;
      runtime.recvHits += 1;
      runtime.recvStreak += 1;
      target.split("").forEach((c) => recordResult(c, "receive", true));
      flashStage(dom.recvStage, "ok");
      audio.playFeedback("ok");
      dom.recvFeedback.textContent = `Correct! ${breakdown}`;
      dom.recvFeedback.className = "feedback-banner is-ok";
      dom.recvStreak.textContent = String(runtime.recvStreak);
      dom.recvAccuracy.textContent = formatAccuracy(runtime.recvHits, runtime.recvTotal);
      setTimeout(() => {
        if (runtime.topMode === "learn") advanceLearnStep();
        else nextReceiveTarget();
      }, 620);
    } else {
      runtime.recvStreak = 0;
      target.split("").forEach((c) => recordResult(c, "receive", false));
      flashStage(dom.recvStage, "err");
      audio.playFeedback("err");
      dom.recvFeedback.textContent = `Not "${guess}" — listen again or tap Reveal`;
      dom.recvFeedback.className = "feedback-banner is-err";
      dom.recvStreak.textContent = "0";
      dom.recvAccuracy.textContent = formatAccuracy(runtime.recvHits, runtime.recvTotal);
      if (runtime.recvScope === "words") {
        dom.recvInput.select();
      }
    }
  }

  function renderReceiveAlphaGrid() {
    const chars = persisted.activePool;
    dom.recvAlphaGrid.innerHTML = chars
      .map((ch) => {
        const label = PUNCTUATION_NAMES[ch] ? `${ch} (${PUNCTUATION_NAMES[ch]})` : ch;
        return `<button class="alpha-key" type="button" data-alpha="${ch}" title="${label}">${ch}</button>`;
      })
      .join("");
  }

  // =========================================================================
  // MODE 3: BLINKING LIGHT (KTANE-Style Visual Lamp Simulator)
  // =========================================================================

  function pickLampTarget() {
    if (runtime.lampBank === "ktane") {
      return pickWord(KTANE_WORDS, ALL_LETTERS, runtime.lampTarget);
    }
    if (runtime.lampBank === "common") {
      return pickWord(
        COMMON_WORDS,
        persisted.activePool,
        runtime.lampTarget,
        persisted.stats,
        "receive"
      );
    }
    return pickAdaptiveChar(persisted.activePool, persisted.stats, "receive", runtime.lampTarget);
  }

  function renderLampKeyboard() {
    const rows = [
      ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
      ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
      ["CLEAR", "Z", "X", "C", "V", "B", "N", "M", "BKSP"],
    ];
    dom.lampKeyboard.innerHTML = rows
      .map(
        (row) =>
          `<div class="lamp-key-row">${row
            .map((k) => {
              if (k === "BKSP") {
                return `<button class="lamp-key is-wide" type="button" data-lamp-key="BKSP" aria-label="Backspace">⌫</button>`;
              }
              if (k === "CLEAR") {
                return `<button class="lamp-key is-wide" type="button" data-lamp-key="CLEAR" aria-label="Clear">CLR</button>`;
              }
              return `<button class="lamp-key" type="button" data-lamp-key="${k}">${k}</button>`;
            })
            .join("")}</div>`
      )
      .join("");
  }

  function renderLampKtaneWords() {
    const sorted = [...KTANE_WORDS].sort((a, b) => a.localeCompare(b));
    dom.lampKtaneList.innerHTML = sorted
      .map(
        (word) =>
          `<button class="ktane-word-btn" type="button" data-ktane-word="${word}">${word}</button>`
      )
      .join("");
  }

  function clearLampCountdown() {
    if (runtime.lampCountdownTimer) {
      clearInterval(runtime.lampCountdownTimer);
      runtime.lampCountdownTimer = null;
    }
  }

  function syncLampKtaneVisibility() {
    const isKtane = runtime.lampBank === "ktane";
    dom.lampKtanePanel.hidden = !isKtane;
    dom.lampWorkspace.classList.toggle("has-ktane-list", isKtane);
  }

  function updateLampKtaneFilter() {
    if (runtime.lampBank !== "ktane") return;
    const query = dom.lampAnswer.value.trim().toUpperCase();
    dom.lampKtaneList.querySelectorAll("[data-ktane-word]").forEach((btn) => {
      const word = btn.dataset.ktaneWord;
      if (!query) {
        btn.classList.remove("is-match", "is-dimmed");
      } else if (word.includes(query)) {
        btn.classList.add("is-match");
        btn.classList.remove("is-dimmed");
      } else {
        btn.classList.remove("is-match");
        btn.classList.add("is-dimmed");
      }
    });
  }

  function nextLampSignal() {
    clearLampCountdown();
    runtime.lampSolvedCurrent = false;
    runtime.lampTarget = pickLampTarget();
    runtime.lampHintCount = 0;
    runtime.lampTapeChunks = [];
    dom.lampAnswer.value = "";
    dom.lampNotes.value = "";
    dom.lampFeedback.textContent = "";
    dom.lampFeedback.className = "feedback-banner";
    updateLampTapeDisplay();
    syncLampKtaneVisibility();
    updateLampKtaneFilter();

    dom.lampAnswer.placeholder =
      runtime.lampBank === "letters" ? "Type decoded letter…" : "Type decoded word…";

    if (runtime.mode === "lamp") {
      startLampLoop();
    }
  }

  function updateLampTapeDisplay(text = "") {
    if (!runtime.lampShowTape) {
      dom.lampTape.textContent = "Live tape hidden (authentic KTANE mode)";
      dom.lampTape.classList.add("is-hidden");
      return;
    }
    dom.lampTape.classList.remove("is-hidden");
    dom.lampTape.textContent = text || "Watching signal…";
  }

  // Exact vanilla KTANE Morse Code timings: 0.25s dot, 0.75s dash, 0.25s symbol gap, 1.0s letter gap, 2.5s loop pause
  const LAMP_SPEED_PRESETS = {
    slow: { ditMs: 340, dahMs: 1020, intraSymbolGap: 340, letterGap: 1360, loopGap: 3200 },
    ktane: { ditMs: 250, dahMs: 750, intraSymbolGap: 250, letterGap: 1000, loopGap: 2500 },
    fast: { ditMs: 140, dahMs: 420, intraSymbolGap: 140, letterGap: 560, loopGap: 1400 },
  };

  function startLampLoop() {
    clearLampCountdown();
    runtime.lampRunning = true;
    dom.btnLampToggle.textContent = "Pause Lamp";

    let currentLetterBuf = "";
    runtime.lampTapeChunks = [];

    const timing = LAMP_SPEED_PRESETS[runtime.lampSpeed] || LAMP_SPEED_PRESETS.ktane;

    audio.playSequence(runtime.lampTarget, {
      timing,
      sound: runtime.lampAudio,
      loop: true,
      onLoopRestart: () => {
        currentLetterBuf = "";
        runtime.lampTapeChunks = [];
        if (runtime.lampShowTape) {
          updateLampTapeDisplay("· · ·");
        }
        if (runtime.lampShowLoopInd) {
          dom.lampLoopLed.classList.add("is-pulse");
          dom.lampLoopText.textContent = "New Cycle";
          setTimeout(() => {
            dom.lampLoopLed.classList.remove("is-pulse");
            dom.lampLoopText.textContent = "Transmitting";
          }, 420);
        } else {
          dom.lampLoopLed.classList.remove("is-pulse");
          dom.lampLoopText.textContent = "Loop Hidden";
        }
      },
      onLetterStart: (_ch, idx) => {
        if (idx > 0 && currentLetterBuf) {
          runtime.lampTapeChunks.push(currentLetterBuf);
          currentLetterBuf = "";
        }
      },
      onSignal: (isOn, sym) => {
        dom.ktaneBulb.classList.toggle("is-lit", isOn);
        if (isOn && sym && runtime.lampShowTape) {
          currentLetterBuf += sym === "." ? "·" : "−";
          updateLampTapeDisplay([...runtime.lampTapeChunks, currentLetterBuf].join("  /  "));
        }
      },
    });
    if (runtime.mode === "lamp") {
      startPracticeTimer("lamp");
    }
  }

  function stopLampLoop() {
    stopPracticeTimer();
    runtime.lampRunning = false;
    audio.stopAll();
    dom.ktaneBulb.classList.remove("is-lit");
    dom.lampLoopLed.classList.remove("is-pulse");
    dom.lampLoopText.textContent = "Paused";
    dom.btnLampToggle.textContent = "Resume Lamp";
  }

  function checkLampAnswer() {
    if (runtime.lampSolvedCurrent) return;
    const guess = dom.lampAnswer.value.trim().toUpperCase();
    if (!guess) return;

    const target = runtime.lampTarget.toUpperCase();
    const breakdown = target
      .split("")
      .map((c) => `${c} ${formatMorseDisplay(MORSE_MAP[c])}`)
      .join("  ·  ");

    if (guess === target) {
      runtime.lampSolvedCurrent = true;
      persisted.lampSolved += 1;
      savePersisted();
      dom.lampSolved.textContent = String(persisted.lampSolved);
      target.split("").forEach((c) => recordResult(c, "receive", true));
      flashStage(dom.lampStage, "ok");
      audio.playFeedback("ok");
      stopLampLoop();

      let remaining = 3;
      const updateCountdownUi = () => {
        dom.lampFeedback.textContent = `Decoded "${target}"! (${breakdown}) — Next in ${remaining}s…`;
        dom.lampFeedback.className = "feedback-banner is-ok";
        dom.lampLoopText.textContent = `Next in ${remaining}s`;
      };
      updateCountdownUi();

      clearLampCountdown();
      runtime.lampCountdownTimer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearLampCountdown();
          nextLampSignal();
        } else {
          updateCountdownUi();
        }
      }, 1000);
    } else {
      flashStage(dom.lampStage, "err");
      audio.playFeedback("err");
      dom.lampFeedback.textContent = `"${guess}" isn't it — keep watching the cycle or reveal a letter.`;
      dom.lampFeedback.className = "feedback-banner is-err";
    }
  }

  // =========================================================================
  // Mastery Strip, Settings Modal & Reference Chart
  // =========================================================================

  function renderMasteryStrip() {
    let chars;
    if (runtime.topMode === "learn" && persisted.learnTrack === "numbers") {
      chars = [...ALL_NUMBERS];
    } else if (runtime.topMode === "learn" && persisted.learnTrack === "punctuation") {
      chars = [...ALL_PUNCTUATION];
    } else if (runtime.topMode === "learn" && persisted.learnTrack === "extras") {
      chars = [...ALL_NUMBERS, ...ALL_PUNCTUATION];
    } else {
      chars = getAllAvailableChars();
    }
    const poolSet = new Set(persisted.activePool);
    const hasExtras =
      persisted.includeNumbers ||
      persisted.includePunctuation ||
      (runtime.topMode === "learn" && persisted.learnTrack !== "alphabet");

    dom.masteryTitle.textContent = `Active Pool Mastery (${persisted.activePool.length} ${
      hasExtras ? "Characters" : "Letters"
    })`;

    const weak = getWeakLetters(persisted.activePool, persisted.stats, 4);
    if (dom.masteryLegend) {
      dom.masteryLegend.textContent =
        weak.length > 0
          ? `Focusing extra drills & words on: ${weak.join(", ")}`
          : "Click any active character to practice it now";
    }

    dom.masteryGrid.innerHTML = chars
      .map((ch) => {
        const active = poolSet.has(ch);
        const score = Math.round(getCharMastery(persisted.stats, ch, "both") * 100);
        const masteredCls = score >= 95 ? "is-mastered" : "";
        const label = PUNCTUATION_NAMES[ch] ? `${ch} ${PUNCTUATION_NAMES[ch]}` : ch;
        return `
          <button
            class="mastery-cell ${active ? "" : "is-inactive"} ${masteredCls}"
            type="button"
            data-drill-char="${ch}"
            title="${label} (${formatMorseDisplay(MORSE_MAP[ch])}) · Mastery ${score}%"
          >
            <span>${ch}</span>
            <span class="mastery-bar"><span class="mastery-bar-fill" style="width:${score}%"></span></span>
          </button>
        `;
      })
      .join("");
  }

  function renderPoolPicker() {
    const chars = getAllAvailableChars();
    const poolSet = new Set(persisted.activePool);

    dom.poolPickerGrid.innerHTML = chars
      .map((ch) => {
        const title = PUNCTUATION_NAMES[ch] ? `${ch} (${PUNCTUATION_NAMES[ch]})` : ch;
        return `
          <button
            class="pool-char-btn ${poolSet.has(ch) ? "is-selected" : ""}"
            type="button"
            data-pool-char="${ch}"
            title="${title}"
          >${ch}</button>
        `;
      })
      .join("");
  }

  function renderReferenceChart() {
    const buildItems = (list) =>
      list
        .map((ch) => {
          const mnemonic = window.MorseMnemonics?.[ch];
          if (mnemonic) {
            return `
              <button class="ref-item" type="button" data-ref-char="${ch}" title="${ch} — ${mnemonic.word}: ${mnemonic.cue}">
                <div class="ref-item-top">
                  <span class="ref-char">${ch}</span>
                  <span class="ref-code">${formatMorseDisplay(MORSE_MAP[ch])}</span>
                </div>
                <img class="mnemonic-img" src="${mnemonic.img}" alt="${mnemonic.word} Morse mnemonic" loading="lazy" />
                <span class="ref-mnemonic-word">${mnemonic.word}</span>
              </button>
            `;
          }
          const punctName = PUNCTUATION_NAMES[ch];
          return `
            <button class="ref-item" type="button" data-ref-char="${ch}" title="${punctName ? `${ch} — ${punctName}` : ch}">
              <div class="ref-item-top">
                <span class="ref-char">${ch}</span>
                <span class="ref-code">${formatMorseDisplay(MORSE_MAP[ch])}</span>
              </div>
              ${punctName ? `<span class="ref-mnemonic-word">${punctName}</span>` : ""}
            </button>
          `;
        })
        .join("");

    dom.refLettersGrid.innerHTML = buildItems(ALL_LETTERS);
    dom.refNumbersGrid.innerHTML = buildItems(ALL_NUMBERS);
    if (dom.refPunctuationGrid) {
      dom.refPunctuationGrid.innerHTML = buildItems(ALL_PUNCTUATION);
    }
  }

  function updateSegmented(selector, dataKey, activeVal) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset[dataKey] === String(activeVal));
    });
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================

  function wireEvents() {
    // Top-level Learn | Practice tabs
    dom.topTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchTopMode(tab.dataset.topMode));
    });

    // Practice sub-bar tabs (Send | Receive | Blinking Light)
    dom.practiceTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchMode(tab.dataset.mode));
    });

    // Voice input toggle (Web Speech API)
    if (window.MorseVoice?.engine) {
      const voice = window.MorseVoice.engine;
      voice.onStateChange = (isListening) => {
        dom.btnVoice.classList.toggle("is-listening", isListening);
        dom.btnVoice.setAttribute("aria-pressed", String(isListening));
        if (dom.voiceBtnLabel) {
          dom.voiceBtnLabel.textContent = isListening ? "Listening" : "Voice";
        }
        if (isListening) {
          dom.voiceBar.hidden = false;
          dom.voiceBar.classList.remove("is-error");
          dom.voicePulseDot.hidden = false;
          dom.btnVoiceStop.textContent = "Stop Mic";
          dom.voiceHeard.textContent = "";
          updateVoicePrompt();
        } else if (!dom.voiceBar.classList.contains("is-error")) {
          dom.voiceBar.hidden = true;
        }
      };

      voice.onError = (msg) => {
        dom.voiceBar.hidden = false;
        dom.voiceBar.classList.add("is-error");
        dom.voicePulseDot.hidden = true;
        dom.btnVoiceStop.textContent = "Dismiss";
        dom.voiceStatusText.textContent = msg;
        dom.voiceHeard.textContent = "";
      };

      voice.onResult = (primary, alts) => handleVoiceTranscript(primary, alts);

      dom.btnVoice.addEventListener("click", () => voice.toggle());
      dom.btnVoiceStop.addEventListener("click", () => {
        voice.stop();
        dom.voiceBar.classList.remove("is-error");
        dom.voiceBar.hidden = true;
      });
    }

    // Theme toggle (Sun / Moon)
    dom.btnTheme.addEventListener("click", () => {
      applyTheme(persisted.theme === "light" ? "dark" : "light");
      savePersisted();
    });

    // Header quick-access volume popover
    dom.btnVolume.addEventListener("click", (e) => {
      e.stopPropagation();
      setVolumePopoverOpen(dom.volumePopover.hidden);
    });

    document.addEventListener("click", (e) => {
      if (!dom.volumePopover.hidden && !dom.volumeControl.contains(e.target)) {
        setVolumePopoverOpen(false);
      }
    });

    dom.sliderVolumeQuick.addEventListener("input", () => {
      applyVolumeChange(dom.sliderVolumeQuick.value, false);
    });
    dom.sliderVolumeQuick.addEventListener("change", () => {
      applyVolumeChange(dom.sliderVolumeQuick.value, true);
    });

    dom.btnMute.addEventListener("click", () => {
      if (persisted.muted || persisted.volume === 0) {
        persisted.muted = false;
        if (!persisted.volume) persisted.volume = 70;
      } else {
        persisted.muted = true;
      }
      savePersisted();
      syncAudioSettings();
    });

    dom.btnSettings.addEventListener("click", () => {
      setVolumePopoverOpen(false);
      audio.stopAll();
      syncAudioSettings();
      dom.sliderWpm.value = String(persisted.wpm);
      dom.valWpm.textContent = `${persisted.wpm} WPM`;
      dom.sliderPitch.value = String(persisted.pitch);
      dom.valPitch.textContent = `${persisted.pitch} Hz`;
      dom.chkNumbers.checked = persisted.includeNumbers;
      if (dom.chkPunctuation) dom.chkPunctuation.checked = persisted.includePunctuation;
      renderPoolPicker();
      dom.modalSettings.classList.add("is-open");
    });

    dom.btnCloseSettings.addEventListener("click", () => {
      dom.modalSettings.classList.remove("is-open");
      if (runtime.mode === "lamp" && runtime.lampRunning) startLampLoop();
    });

    dom.btnReference.addEventListener("click", () => {
      setVolumePopoverOpen(false);
      dom.modalReference.classList.add("is-open");
    });

    dom.btnCloseReference.addEventListener("click", () => {
      dom.modalReference.classList.remove("is-open");
    });

    dom.btnKeyboardGuideSend.addEventListener("click", () => openKeyboardGuide());
    dom.btnKeyboardGuideSettings.addEventListener("click", () => openKeyboardGuide());
    dom.btnCloseGuide.addEventListener("click", () => {
      dom.modalKeyboardGuide.classList.remove("is-open");
    });

    document.querySelectorAll("[data-guide-os]").forEach((btn) => {
      btn.addEventListener("click", () => setGuideOs(btn.dataset.guideOs));
    });

    [dom.modalSettings, dom.modalReference, dom.modalKeyboardGuide].forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("is-open");
      });
    });

    // Reference chart click-to-play
    dom.modalReference.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ref-char]");
      if (!btn) return;
      audio.playSequence(btn.dataset.refChar, { wpm: persisted.wpm, sound: true });
    });

    // Settings controls
    dom.sliderVolume.addEventListener("input", () => {
      applyVolumeChange(dom.sliderVolume.value, false);
    });
    dom.sliderVolume.addEventListener("change", () => {
      applyVolumeChange(dom.sliderVolume.value, true);
    });

    dom.sliderWpm.addEventListener("input", () => {
      persisted.wpm = Number(dom.sliderWpm.value);
      dom.valWpm.textContent = `${persisted.wpm} WPM`;
      savePersisted();
    });

    dom.sliderPitch.addEventListener("input", () => {
      persisted.pitch = Number(dom.sliderPitch.value);
      dom.valPitch.textContent = `${persisted.pitch} Hz`;
      savePersisted();
      syncAudioSettings();
      audio.playToneBurst(90);
    });

    dom.chkNumbers.addEventListener("change", () => {
      persisted.includeNumbers = dom.chkNumbers.checked;
      if (persisted.includeNumbers) {
        persisted.activePool = [...new Set([...persisted.activePool, ...ALL_NUMBERS])];
        persisted.freePool = [...new Set([...persisted.freePool, ...ALL_NUMBERS])];
      } else {
        persisted.activePool = persisted.activePool.filter((c) => !ALL_NUMBERS.includes(c));
        persisted.freePool = persisted.freePool.filter((c) => !ALL_NUMBERS.includes(c));
        if (persisted.activePool.length === 0) persisted.activePool = [...ALL_LETTERS];
        if (persisted.freePool.length === 0) persisted.freePool = [...ALL_LETTERS];
      }
      savePersisted();
      renderPoolPicker();
      renderMasteryStrip();
      renderReceiveAlphaGrid();
    });

    if (dom.chkPunctuation) {
      dom.chkPunctuation.addEventListener("change", () => {
        persisted.includePunctuation = dom.chkPunctuation.checked;
        if (persisted.includePunctuation) {
          persisted.activePool = [...new Set([...persisted.activePool, ...ALL_PUNCTUATION])];
          persisted.freePool = [...new Set([...persisted.freePool, ...ALL_PUNCTUATION])];
        } else {
          persisted.activePool = persisted.activePool.filter((c) => !ALL_PUNCTUATION.includes(c));
          persisted.freePool = persisted.freePool.filter((c) => !ALL_PUNCTUATION.includes(c));
          if (persisted.activePool.length === 0) persisted.activePool = [...ALL_LETTERS];
          if (persisted.freePool.length === 0) persisted.freePool = [...ALL_LETTERS];
        }
        savePersisted();
        renderPoolPicker();
        renderMasteryStrip();
        renderReceiveAlphaGrid();
      });
    }

    // Pool presets (updates Practice pool and switches to Practice mode)
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = POOL_PRESETS[btn.dataset.preset];
        if (!preset) return;
        persisted.freePool = [...preset.chars];
        if (btn.dataset.preset === "all_letters") {
          persisted.freePool = getAllAvailableChars();
        }
        persisted.activePool = [...persisted.freePool];
        savePersisted();
        switchTopMode("practice");
      });
    });

    // Individual character pool toggle (updates Practice pool and switches to Practice mode)
    dom.poolPickerGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pool-char]");
      if (!btn) return;
      const ch = btn.dataset.poolChar;
      const pool = [...persisted.activePool];
      const idx = pool.indexOf(ch);
      if (idx >= 0) {
        if (pool.length <= 1) return; // keep at least 1 active
        pool.splice(idx, 1);
      } else {
        pool.push(ch);
      }
      persisted.freePool = pool;
      persisted.activePool = pool;
      persisted.guidedMode = false;
      runtime.topMode = "practice";
      savePersisted();
      dom.topTabs.forEach((tab) => {
        tab.setAttribute("aria-selected", String(tab.dataset.topMode === "practice"));
      });
      renderGuidedBar();
      renderPoolPicker();
      renderMasteryStrip();
      renderReceiveAlphaGrid();
    });

    document.querySelectorAll("[data-learn-phase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const phase = btn.dataset.learnPhase;
        if (phase === persisted.guidedPhase) return;
        applyGuidedStage(persisted.guidedStage, false, phase);
        runtime.learnTurnCount = 0;
        advanceLearnStep(true);
      });
    });

    document.querySelectorAll("[data-learn-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const track = btn.dataset.learnTrack;
        if (!track || track === persisted.learnTrack) return;
        // Start bonus tracks at Stage 0 in Phase 1 (Send) so new symbols are taught visually first
        const startStage = track === "alphabet" ? CURRICULUM_STAGES.length - 1 : 0;
        const startPhase = track === "alphabet" ? "receive" : "send";
        applyGuidedStage(startStage, false, startPhase, track);
        runtime.learnTurnCount = 0;
        advanceLearnStep(true);
      });
    });

    dom.btnStagePrev.addEventListener("click", () => {
      if (persisted.guidedStage > 0) {
        applyGuidedStage(persisted.guidedStage - 1, false);
        advanceLearnStep(true);
      }
    });

    dom.btnStageNext.addEventListener("click", () => {
      const stages = getCurrentTrackStages();
      if (persisted.guidedStage < stages.length - 1) {
        applyGuidedStage(persisted.guidedStage + 1, false);
        advanceLearnStep(true);
      }
    });

    // Safe two-click Reset Progress
    dom.btnResetProgress.addEventListener("click", () => {
      if (!runtime.resetArmed) {
        runtime.resetArmed = true;
        dom.btnResetProgress.textContent = "Click Again to Confirm Reset";
        runtime.resetTimer = setTimeout(() => {
          runtime.resetArmed = false;
          dom.btnResetProgress.textContent = "Reset Progress";
        }, 4000);
        return;
      }

      clearTimeout(runtime.resetTimer);
      runtime.resetArmed = false;
      dom.btnResetProgress.textContent = "Reset Progress";

      persisted = createDefaultPersisted();
      savePersisted();
      syncAudioSettings();

      runtime.sendStreak = 0;
      runtime.sendHits = 0;
      runtime.sendTotal = 0;
      runtime.recvStreak = 0;
      runtime.recvHits = 0;
      runtime.recvTotal = 0;
      dom.lampSolved.textContent = "0";

      dom.sliderWpm.value = String(persisted.wpm);
      dom.valWpm.textContent = `${persisted.wpm} WPM`;
      dom.sliderPitch.value = String(persisted.pitch);
      dom.valPitch.textContent = `${persisted.pitch} Hz`;
      dom.chkNumbers.checked = false;
      if (dom.chkPunctuation) dom.chkPunctuation.checked = false;

      switchTopMode("learn");
      dom.modalSettings.classList.remove("is-open");
    });

    // Mastery strip click-to-practice
    dom.masteryGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-drill-char]");
      if (!btn) return;
      const ch = btn.dataset.drillChar;
      if (runtime.mode === "receive") {
        nextReceiveTarget(ch);
      } else {
        if (runtime.mode !== "send") switchMode("send");
        nextSendTarget(ch);
      }
    });

    // ---- SEND MODE EVENTS ----
    document.querySelectorAll("[data-send-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        runtime.sendScope = btn.dataset.sendScope;
        updateSegmented("[data-send-scope]", "sendScope", runtime.sendScope);
        nextSendTarget();
      });
    });

    document.querySelectorAll("[data-hint-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        persisted.hintMode = btn.dataset.hintMode;
        savePersisted();
        updateSegmented("[data-hint-mode]", "hintMode", persisted.hintMode);
        renderSendPrompt();
      });
    });

    document.querySelectorAll("[data-keyer]").forEach((btn) => {
      btn.addEventListener("click", () => applyKeyerStyle(btn.dataset.keyer));
    });

    dom.btnDot.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      inputSendSymbol(".");
    });
    dom.btnDot.addEventListener("contextmenu", (e) => e.preventDefault());

    dom.btnDash.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      inputSendSymbol("-");
    });
    dom.btnDash.addEventListener("contextmenu", (e) => e.preventDefault());

    dom.btnTelegraph.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      startTelegraphPress();
    });
    dom.btnTelegraph.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("pointerup", () => {
      if (runtime.keyIsDown) endTelegraphPress();
    });
    window.addEventListener("pointercancel", () => {
      if (runtime.keyIsDown) endTelegraphPress();
    });

    dom.btnSendClear.addEventListener("click", () => {
      runtime.sendBuffer = "";
      renderSendBuffer();
    });

    dom.btnSendReveal.addEventListener("click", () => {
      const ch = getCurrentSendChar();
      populateSendHint(ch);
      audio.playSequence(ch, { wpm: persisted.wpm, sound: true });
    });

    dom.btnSendSkip.addEventListener("click", () => {
      if (runtime.topMode === "learn") advanceLearnStep();
      else nextSendTarget();
    });

    // ---- RECEIVE MODE EVENTS ----
    document.querySelectorAll("[data-recv-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        runtime.recvScope = btn.dataset.recvScope;
        updateSegmented("[data-recv-scope]", "recvScope", runtime.recvScope);
        nextReceiveTarget();
      });
    });

    dom.recvCueSound.addEventListener("click", () => {
      runtime.recvCueSound = !runtime.recvCueSound;
      dom.recvCueSound.classList.toggle("is-on", runtime.recvCueSound);
    });

    dom.recvCueLight.addEventListener("click", () => {
      runtime.recvCueLight = !runtime.recvCueLight;
      dom.recvCueLight.classList.toggle("is-on", runtime.recvCueLight);
    });

    dom.recvCueDots.addEventListener("click", () => {
      runtime.recvCueDots = !runtime.recvCueDots;
      dom.recvCueDots.classList.toggle("is-on", runtime.recvCueDots);
      if (runtime.recvCueDots) playReceiveCurrent();
      else dom.recvTape.textContent = "";
    });

    dom.btnRecvCheck.addEventListener("click", () => checkReceiveAnswer());
    dom.btnRecvReplay.addEventListener("click", () => playReceiveCurrent(0));
    dom.btnRecvSlower.addEventListener("click", () => playReceiveCurrent(-5));
    dom.btnRecvNext.addEventListener("click", () => {
      if (runtime.topMode === "learn") advanceLearnStep();
      else nextReceiveTarget();
    });

    dom.btnRecvHint.addEventListener("click", () => {
      const target = runtime.recvTarget.toUpperCase();
      runtime.recvHintCount = Math.min(target.length, runtime.recvHintCount + 1);
      const charsToShow = target.slice(0, runtime.recvHintCount).split("");
      const items = charsToShow.map((ch) => {
        const mnemonic = window.MorseMnemonics?.[ch];
        if (mnemonic) {
          return `<img class="recv-hint-img" src="${mnemonic.img}" alt="Visual mnemonic hint" />`;
        }
        return `<span class="recv-hint-empty">No picture for this symbol</span>`;
      });
      dom.recvImageHint.innerHTML = items.join("");
      dom.recvImageHint.hidden = false;
    });

    dom.btnRecvReveal.addEventListener("click", () => {
      const target = runtime.recvTarget;
      const mnemonicWord =
        target.length === 1 && window.MorseMnemonics?.[target]
          ? ` · ${window.MorseMnemonics[target].word}`
          : "";
      const breakdown =
        target
          .split("")
          .map((c) => `${c}(${formatMorseDisplay(MORSE_MAP[c])})`)
          .join(" ") + mnemonicWord;
      dom.recvFeedback.textContent = `Answer: ${breakdown}`;
      dom.recvFeedback.className = "feedback-banner";
      if (runtime.recvScope === "words") {
        dom.recvInput.value = target;
      }
      runtime.recvAnswered = true;
    });

    dom.recvInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        checkReceiveAnswer();
      } else if (e.key === " ") {
        e.preventDefault();
        playReceiveCurrent(0);
      }
    });

    dom.recvAlphaGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-alpha]");
      if (!btn) return;
      const ch = btn.dataset.alpha;
      if (runtime.recvScope === "letters") {
        checkReceiveAnswer(ch);
      } else {
        dom.recvInput.value += ch;
      }
    });

    // ---- BLINKING LIGHT (KTANE) MODE EVENTS ----
    document.querySelectorAll("[data-lamp-bank]").forEach((btn) => {
      btn.addEventListener("click", () => {
        runtime.lampBank = btn.dataset.lampBank;
        updateSegmented("[data-lamp-bank]", "lampBank", runtime.lampBank);
        nextLampSignal();
      });
    });

    document.querySelectorAll("[data-lamp-speed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        runtime.lampSpeed = btn.dataset.lampSpeed;
        updateSegmented("[data-lamp-speed]", "lampSpeed", runtime.lampSpeed);
        if (runtime.lampRunning) startLampLoop();
      });
    });

    dom.lampOptLoopInd.addEventListener("click", () => {
      runtime.lampShowLoopInd = !runtime.lampShowLoopInd;
      dom.lampOptLoopInd.classList.toggle("is-on", runtime.lampShowLoopInd);
      if (!runtime.lampShowLoopInd) {
        dom.lampLoopLed.classList.remove("is-pulse");
        dom.lampLoopText.textContent = "Loop Hidden";
      }
    });

    dom.lampOptTape.addEventListener("click", () => {
      runtime.lampShowTape = !runtime.lampShowTape;
      dom.lampOptTape.classList.toggle("is-on", runtime.lampShowTape);
      updateLampTapeDisplay();
    });

    dom.lampOptAudio.addEventListener("click", () => {
      runtime.lampAudio = !runtime.lampAudio;
      dom.lampOptAudio.classList.toggle("is-on", runtime.lampAudio);
      if (runtime.lampRunning) startLampLoop();
    });

    dom.btnLampCheck.addEventListener("click", () => checkLampAnswer());

    dom.lampAnswer.addEventListener("input", () => updateLampKtaneFilter());

    dom.lampAnswer.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        checkLampAnswer();
      }
    });

    dom.lampKeyboard.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lamp-key]");
      if (!btn) return;
      const key = btn.dataset.lampKey;
      if (key === "BKSP") {
        dom.lampAnswer.value = dom.lampAnswer.value.slice(0, -1);
      } else if (key === "CLEAR") {
        dom.lampAnswer.value = "";
      } else {
        dom.lampAnswer.value += key;
      }
      updateLampKtaneFilter();
    });

    dom.lampKtaneList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ktane-word]");
      if (!btn) return;
      dom.lampAnswer.value = btn.dataset.ktaneWord;
      updateLampKtaneFilter();
      checkLampAnswer();
    });

    dom.btnLampNotesClear.addEventListener("click", () => {
      dom.lampNotes.value = "";
      dom.lampNotes.focus();
    });

    dom.btnLampToggle.addEventListener("click", () => {
      if (runtime.lampRunning) stopLampLoop();
      else startLampLoop();
    });

    dom.btnLampRestart.addEventListener("click", () => startLampLoop());

    dom.btnLampHint.addEventListener("click", () => {
      runtime.lampHintCount = Math.min(runtime.lampTarget.length, runtime.lampHintCount + 1);
      const masked = runtime.lampTarget
        .split("")
        .map((ch, idx) => (idx < runtime.lampHintCount ? ch : "_"))
        .join(" ");
      dom.lampFeedback.textContent = `Hint: ${masked}`;
      dom.lampFeedback.className = "feedback-banner";
    });

    dom.btnLampReveal.addEventListener("click", () => {
      const target = runtime.lampTarget;
      const breakdown = target
        .split("")
        .map((c) => `${c}(${formatMorseDisplay(MORSE_MAP[c])})`)
        .join("  ");
      dom.lampFeedback.textContent = `Word: ${target} — ${breakdown}`;
      dom.lampFeedback.className = "feedback-banner";
    });

    dom.btnLampNext.addEventListener("click", () => nextLampSignal());

    // ---- GLOBAL KEYBOARD SHORTCUTS ----
    window.addEventListener("keydown", (e) => {
      // Hidden Dev Mode shortcut: Ctrl+Shift+D (or Cmd+Shift+D)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        unlockDevMode(true);
        return;
      }

      if (e.key === "Escape") {
        if (!dom.volumePopover.hidden) {
          setVolumePopoverOpen(false);
          return;
        }
        if (isModalOpen()) {
          dom.modalSettings.classList.remove("is-open");
          dom.modalReference.classList.remove("is-open");
          dom.modalKeyboardGuide.classList.remove("is-open");
          if (dom.modalDev) dom.modalDev.classList.remove("is-open");
          return;
        }
      }

      if (isModalOpen()) return;
      const tag = document.activeElement?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA";

      if (runtime.mode === "send" && !inInput) {
        if (persisted.keyerStyle === "single" && e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) startTelegraphPress();
          return;
        }
        if (persisted.keyerStyle === "dual") {
          const k = e.key.toLowerCase();
          if (k === "j" || k === "z" || e.key === "ArrowLeft" || e.key === ".") {
            e.preventDefault();
            dom.btnDot.classList.add("is-pressed");
            inputSendSymbol(".");
            setTimeout(() => dom.btnDot.classList.remove("is-pressed"), 110);
          } else if (k === "k" || k === "x" || e.key === "ArrowRight" || e.key === "-") {
            e.preventDefault();
            dom.btnDash.classList.add("is-pressed");
            inputSendSymbol("-");
            setTimeout(() => dom.btnDash.classList.remove("is-pressed"), 110);
          }
        }
        if (e.key === "Backspace") {
          e.preventDefault();
          runtime.sendBuffer = runtime.sendBuffer.slice(0, -1);
          renderSendBuffer();
        }
      } else if (runtime.mode === "receive" && !inInput) {
        if (e.code === "Space") {
          e.preventDefault();
          playReceiveCurrent(0);
          return;
        }
        if (e.key === "Enter" && runtime.recvAnswered) {
          e.preventDefault();
          nextReceiveTarget();
          return;
        }
        if (
          runtime.recvScope === "letters" &&
          e.key.length === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey
        ) {
          const ch = e.key.toUpperCase();
          if (MORSE_MAP[ch]) {
            e.preventDefault();
            checkReceiveAnswer(ch);
          }
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      if (
        runtime.mode === "send" &&
        persisted.keyerStyle === "single" &&
        e.code === "Space"
      ) {
        e.preventDefault();
        endTelegraphPress();
      }
    });
  }

  // =========================================================================
  // Hidden Dev Mode (QA & Fast Testing Tools)
  // Unlock: tap Morsify logo 5x quickly, press Ctrl+Shift+D, or visit ?dev=1
  // =========================================================================

  function setCharStats(chars, directions, hits, misses = 0) {
    for (const ch of chars) {
      if (!MORSE_MAP[ch]) continue;
      if (!persisted.stats[ch]) {
        persisted.stats[ch] = {
          send: { hits: 0, misses: 0, streak: 0 },
          receive: { hits: 0, misses: 0, streak: 0 },
        };
      }
      for (const dir of directions) {
        persisted.stats[ch][dir] = { hits, misses, streak: misses === 0 ? hits : 0 };
      }
    }
  }

  function renderDevSummary() {
    if (!dom.devStateSummary) return;
    const stages = getCurrentTrackStages();
    const sendMastered = ALL_LETTERS.filter(
      (c) => getCharMastery(persisted.stats, c, "send") >= 0.55
    ).length;
    const recvMastered = ALL_LETTERS.filter(
      (c) => getCharMastery(persisted.stats, c, "receive") >= 0.55
    ).length;
    dom.devStateSummary.textContent =
      `mode=${runtime.topMode}/${runtime.mode} | track=${persisted.learnTrack} | ` +
      `phase=${persisted.guidedPhase} | stage=${persisted.guidedStage + 1}/${stages.length} | ` +
      `A-Z send=${sendMastered}/26 recv=${recvMastered}/26 | graduated=${persisted.alphabetGraduated} | ` +
      `pool=${persisted.activePool.length}`;
  }

  function syncDevFab() {
    if (!dom.btnDevFab) return;
    dom.btnDevFab.hidden = !persisted.devMode;
  }

  function unlockDevMode(openModal = false) {
    if (!persisted.devMode) {
      persisted.devMode = true;
      savePersisted();
      syncDevFab();
      showStageUnlockToast("Dev Mode unlocked! Tap the DEV badge (bottom-right) anytime.");
    }
    if (openModal && dom.modalDev) {
      renderDevSummary();
      dom.modalDev.classList.add("is-open");
    }
  }

  function wireDevMode() {
    if (!dom.modalDev) return;

    // URL query param ?dev=1 auto-unlocks Dev Mode
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("dev") === "1") {
        persisted.devMode = true;
        savePersisted();
      }
    } catch {
      // Ignore URL parse errors
    }
    syncDevFab();

    // Secret trigger: tap/click Morsify brand logo 5 times within 2.5s
    if (dom.brandLogo) {
      let tapCount = 0;
      let tapTimer = null;
      dom.brandLogo.addEventListener("click", () => {
        tapCount += 1;
        clearTimeout(tapTimer);
        if (tapCount >= 5) {
          tapCount = 0;
          unlockDevMode(true);
          return;
        }
        tapTimer = setTimeout(() => {
          tapCount = 0;
        }, 2500);
      });
    }

    dom.btnDevFab.addEventListener("click", () => {
      renderDevSummary();
      dom.modalDev.classList.add("is-open");
    });

    dom.btnCloseDev.addEventListener("click", () => {
      dom.modalDev.classList.remove("is-open");
    });

    dom.modalDev.addEventListener("click", (e) => {
      if (e.target === dom.modalDev) dom.modalDev.classList.remove("is-open");
    });

    const closeAndRefresh = (toastMsg) => {
      savePersisted();
      renderGuidedBar();
      renderMasteryStrip();
      renderReceiveAlphaGrid();
      renderPoolPicker();
      renderDevSummary();
      if (toastMsg) showStageUnlockToast(toastMsg);
    };

    // 1. Master Current Stage (and advance)
    $("dev-master-stage").addEventListener("click", () => {
      const stages = getCurrentTrackStages();
      const stage = stages[persisted.guidedStage];
      setCharStats(stage.letters, [persisted.guidedPhase], 5, 0);
      if (persisted.guidedStage < stages.length - 1) {
        applyGuidedStage(persisted.guidedStage + 1, true);
      } else if (persisted.guidedPhase === "send") {
        applyGuidedStage(0, false, "receive");
        showStageUnlockToast("DEV: Stage mastered → moved to Phase 2 (Receive)!");
      } else if (persisted.learnTrack === "alphabet") {
        persisted.alphabetGraduated = true;
        closeAndRefresh("DEV: Alphabet graduated!");
      } else {
        closeAndRefresh("DEV: Current stage mastered!");
      }
      if (runtime.topMode === "learn") advanceLearnStep(true);
      renderDevSummary();
    });

    // 2. Auto-Solve Current target
    $("dev-auto-solve").addEventListener("click", () => {
      dom.modalDev.classList.remove("is-open");
      if (runtime.mode === "send") {
        const ch = getCurrentSendChar();
        const code = MORSE_MAP[ch];
        if (!code) return;
        runtime.sendBuffer = "";
        for (const sym of code) {
          inputSendSymbol(sym);
        }
      } else if (runtime.mode === "receive") {
        checkReceiveAnswer(runtime.recvTarget);
      } else if (runtime.mode === "lamp") {
        dom.lampAnswer.value = runtime.lampTarget;
        checkLampAnswer();
      }
    });

    // 3. Master All A-Z (Send) -> ready for Phase 2 (Receive)
    $("dev-master-send-az").addEventListener("click", () => {
      setCharStats(ALL_LETTERS, ["send"], 5, 0);
      runtime.topMode = "learn";
      applyGuidedStage(0, false, "receive", "alphabet");
      runtime.learnTurnCount = 0;
      advanceLearnStep(true);
      closeAndRefresh("DEV: All 26 letters mastered in Send → now on Phase 2 (Receive Stage 1)!");
    });

    // 4. Graduate A-Z (Send + Receive) -> unlocks Numbers & Punctuation banner
    $("dev-master-all-az").addEventListener("click", () => {
      setCharStats(ALL_LETTERS, ["send", "receive"], 5, 0);
      persisted.alphabetGraduated = true;
      runtime.topMode = "learn";
      applyGuidedStage(CURRICULUM_STAGES.length - 1, false, "receive", "alphabet");
      runtime.learnTurnCount = 0;
      advanceLearnStep(true);
      closeAndRefresh("DEV: Alphabet graduated in Send & Receive! Bonus tracks unlocked.");
    });

    // 5. 1 Hit Before Phase 2 (Send Stage 7, Z at 2/3 hits)
    $("dev-near-phase2").addEventListener("click", () => {
      setCharStats(ALL_LETTERS.filter((c) => c !== "Z"), ["send"], 5, 0);
      setCharStats(["Z"], ["send"], 2, 0);
      runtime.topMode = "learn";
      applyGuidedStage(CURRICULUM_STAGES.length - 1, false, "send", "alphabet");
      runtime.sendScope = "letters";
      switchMode("send", true);
      nextSendTarget("Z");
      dom.modalDev.classList.remove("is-open");
      closeAndRefresh("DEV: Tap Z (--..) once to trigger Phase 1 → Phase 2 transition!");
    });

    // 6. 1 Hit Before Alphabet Graduation (Receive Stage 7, Z at 2/3 hits)
    $("dev-near-grad").addEventListener("click", () => {
      persisted.alphabetGraduated = false;
      setCharStats(ALL_LETTERS, ["send"], 5, 0);
      setCharStats(ALL_LETTERS.filter((c) => c !== "Z"), ["receive"], 5, 0);
      setCharStats(["Z"], ["receive"], 2, 0);
      runtime.topMode = "learn";
      applyGuidedStage(CURRICULUM_STAGES.length - 1, false, "receive", "alphabet");
      runtime.recvScope = "letters";
      switchMode("receive", true);
      nextReceiveTarget("Z");
      dom.modalDev.classList.remove("is-open");
      closeAndRefresh("DEV: Answer Z once in Receive to trigger Alphabet Graduation!");
    });

    // 7. Master Numbers (0-9)
    $("dev-master-numbers").addEventListener("click", () => {
      setCharStats(ALL_NUMBERS, ["send", "receive"], 5, 0);
      closeAndRefresh("DEV: Numbers 0–9 mastered in Send & Receive!");
    });

    // 8. Master Punctuation
    $("dev-master-punct").addEventListener("click", () => {
      setCharStats(ALL_PUNCTUATION, ["send", "receive"], 5, 0);
      closeAndRefresh("DEV: All 10 punctuation marks mastered in Send & Receive!");
    });

    // 9. Simulate Weak Letters
    $("dev-sim-mistakes").addEventListener("click", () => {
      const sample = persisted.activePool.slice(0, Math.min(3, persisted.activePool.length));
      setCharStats(sample, ["send", "receive"], 1, 4);
      closeAndRefresh(`DEV: Simulated mistakes on ${sample.join(", ")}!`);
    });

    // 10. Simulate Random Partial Mastery across A-Z
    $("dev-sim-partial").addEventListener("click", () => {
      for (const ch of ALL_LETTERS) {
        const sHits = Math.floor(Math.random() * 6);
        const sMiss = Math.floor(Math.random() * 3);
        const rHits = Math.floor(Math.random() * 6);
        const rMiss = Math.floor(Math.random() * 3);
        persisted.stats[ch] = {
          send: { hits: sHits, misses: sMiss, streak: sMiss === 0 ? sHits : 0 },
          receive: { hits: rHits, misses: rMiss, streak: rMiss === 0 ? rHits : 0 },
        };
      }
      closeAndRefresh("DEV: Populated random partial mastery across A–Z!");
    });

    // 11. Force Target (letter, digit, punctuation, or word)
    const applyForceTarget = () => {
      const raw = (dom.devForceInput.value || "").trim().toUpperCase();
      if (!raw) return;
      const valid = raw.split("").every((c) => Boolean(MORSE_MAP[c]));
      if (!valid) {
        showStageUnlockToast(`DEV: "${raw}" contains unsupported Morse characters.`);
        return;
      }
      dom.modalDev.classList.remove("is-open");
      if (runtime.mode === "send") {
        runtime.sendScope = raw.length > 1 ? "words" : "letters";
        updateSegmented("[data-send-scope]", "sendScope", runtime.sendScope);
        nextSendTarget(raw);
      } else if (runtime.mode === "receive") {
        runtime.recvScope = raw.length > 1 ? "words" : "letters";
        updateSegmented("[data-recv-scope]", "recvScope", runtime.recvScope);
        nextReceiveTarget(raw);
      } else if (runtime.mode === "lamp") {
        runtime.lampTarget = raw;
        runtime.lampHintCount = 0;
        dom.lampAnswer.value = "";
        dom.lampFeedback.textContent = "";
        startLampLoop();
      }
      showStageUnlockToast(`DEV: Forced target to "${raw}"`);
    };

    dom.devForceBtn.addEventListener("click", applyForceTarget);
    dom.devForceInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyForceTarget();
      }
    });

    // 12. Instant Reset Progress (keeps Dev Mode unlocked)
    $("dev-instant-reset").addEventListener("click", () => {
      const keepDev = persisted.devMode;
      persisted = createDefaultPersisted();
      persisted.devMode = keepDev;
      savePersisted();
      syncAudioSettings();
      runtime.sendStreak = 0;
      runtime.sendHits = 0;
      runtime.sendTotal = 0;
      runtime.recvStreak = 0;
      runtime.recvHits = 0;
      runtime.recvTotal = 0;
      dom.lampSolved.textContent = "0";
      dom.chkNumbers.checked = false;
      if (dom.chkPunctuation) dom.chkPunctuation.checked = false;
      switchTopMode("learn");
      renderDevSummary();
      showStageUnlockToast("DEV: Progress instantly reset (Dev Mode kept active).");
    });

    // 13. Hide / Lock Dev Mode
    $("dev-lock").addEventListener("click", () => {
      persisted.devMode = false;
      savePersisted();
      syncDevFab();
      dom.modalDev.classList.remove("is-open");
    });
  }

  // =========================================================================
  // Initialize
  // =========================================================================

  function init() {
    applyTheme(persisted.theme);
    syncAudioSettings();
    applyKeyerStyle(persisted.keyerStyle);
    updateSegmented("[data-hint-mode]", "hintMode", persisted.hintMode);
    syncTimerToggles();
    dom.lampSolved.textContent = String(persisted.lampSolved);

    document.querySelectorAll("[data-timer-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        persisted.timedMode = !persisted.timedMode;
        savePersisted();
        syncTimerToggles();
        if (persisted.timedMode) {
          startPracticeTimer(runtime.mode);
        } else {
          stopPracticeTimer();
        }
      });
    });

    renderReferenceChart();
    renderLampKeyboard();
    renderLampKtaneWords();
    syncLampKtaneVisibility();
    wireEvents();
    wireDevMode();

    // Pick initial targets & enter default top mode (Learn by default)
    runtime.recvTarget = pickAdaptiveChar(persisted.activePool, persisted.stats, "receive", null);
    runtime.lampTarget = pickLampTarget();
    switchTopMode(runtime.topMode);
  }

  init();
})();
