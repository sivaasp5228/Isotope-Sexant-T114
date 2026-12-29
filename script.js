(() => {
  "use strict";

  // =========================================================================
  // GAME STATES & TRANSITION RULES
  // =========================================================================
  const GAME_STATES = Object.freeze({
    MAIN_MENU: "MAIN_MENU",
    LEVEL_SELECT: "LEVEL_SELECT",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETED: "LEVEL_COMPLETED",
    GAME_OVER: "GAME_OVER",
    LEVEL_END_GREETINGS: "LEVEL_END_GREETINGS",
  });

  const ALLOWED_TRANSITIONS = Object.freeze({
    [GAME_STATES.MAIN_MENU]: [GAME_STATES.LEVEL_SELECT, GAME_STATES.PLAYING],
    [GAME_STATES.LEVEL_SELECT]: [GAME_STATES.MAIN_MENU, GAME_STATES.PLAYING],
    [GAME_STATES.PLAYING]: [
      GAME_STATES.PAUSED,
      GAME_STATES.LEVEL_COMPLETED,
      GAME_STATES.GAME_OVER,
      GAME_STATES.MAIN_MENU,
    ],
    [GAME_STATES.PAUSED]: [
      GAME_STATES.PLAYING,
      GAME_STATES.LEVEL_SELECT,
      GAME_STATES.MAIN_MENU,
    ],
    [GAME_STATES.LEVEL_COMPLETED]: [
      GAME_STATES.LEVEL_END_GREETINGS,
      GAME_STATES.PLAYING,
      GAME_STATES.LEVEL_SELECT,
      GAME_STATES.MAIN_MENU,
    ],
    [GAME_STATES.GAME_OVER]: [
      GAME_STATES.PLAYING,
      GAME_STATES.LEVEL_SELECT,
      GAME_STATES.MAIN_MENU,
    ],
    [GAME_STATES.LEVEL_END_GREETINGS]: [
      GAME_STATES.PLAYING,
      GAME_STATES.LEVEL_SELECT,
      GAME_STATES.MAIN_MENU,
    ],
  });

  // =========================================================================
  // GAME CONFIGURATION
  // Centralized reusable constants for display, gameplay, and atmosphere.
  // =========================================================================
  const CONFIG = Object.freeze({
    TITLE: "G0743: ISOTOPE SEXTANT",
    SUBTITLE: "SECTOR 07 // DEEP DRIFT CALIBRATION",
    VERSION: "v0.2.0-state-machine",

    LOOP: {
      MAX_DELTA_SEC: 0.05,
      FIXED_DPR_CAP: 2,
    },

    // Core reusable gameplay variables
    GAMEPLAY: {
      PLAYER_MOVE_SPEED: 240,
      SEXTANT_ROTATION_SPEED: 0.45,
      BATTERY_CAPACITY: 100,
      AUX_BATTERY_CAPACITY: 100,
      DASH_SPEED: 560,
      DASH: {
        DURATION_SEC: 0.24,
        COOLDOWN_SEC: 0.85,
        ENERGY_COST: 16,
      },
      BATTERY_CONSUMPTION: {
        IDLE_DRAIN: 1.2,
        MOVE_DRAIN: 2.6,
        DASH_DRAIN: 22.0,
        PING_COST: 4.0,
        SHOAL_IMPACT: 18.0,
      },
      SHOAL_MOVEMENT: {
        BASE_SPEED: 78,
        SPEED_VARIANCE: 34,
        RADIUS: 18,
        WAVE_AMP: 24,
        WAVE_FREQ: 1.6,
      },
      PARTICLE_TRAIL_LIFETIME: 0.55,
      BEACON_RADIUS: 16,
      PLAYER_RADIUS: 18,
      HIT_INVULN_SEC: 0.75,
    },

    PALETTE: {
      voidOuter: "#020305",
      voidInner: "#0a141c",
      nebulaCool: "rgba(22, 62, 68, 0.14)",
      nebulaWarm: "rgba(88, 38, 22, 0.08)",
      gridLine: "rgba(78, 225, 184, 0.045)",
      gridAccent: "rgba(78, 225, 184, 0.11)",
      isotope: "#4ee1b8",
      isotopeSoft: "rgba(78, 225, 184, 0.32)",
      isotopeFaint: "rgba(78, 225, 184, 0.1)",
      amber: "#d97745",
      amberSoft: "rgba(217, 119, 69, 0.28)",
      danger: "#e05a5a",
      dangerSoft: "rgba(224, 90, 90, 0.25)",
      panelBg: "rgba(5, 10, 15, 0.86)",
      panelBorder: "rgba(78, 225, 184, 0.28)",
      buttonHover: "rgba(78, 225, 184, 0.18)",
      textPrimary: "#d2e2dc",
      textMuted: "rgba(155, 182, 174, 0.62)",
      scanline: "rgba(0, 0, 0, 0.2)",
      vignetteEdge: "rgba(0, 0, 0, 0.82)",
    },

    ATMOSPHERE: {
      STAR_COUNT: 95,
      DUST_COUNT: 48,
      SCANLINE_STEP: 4,
      FLICKER_STRENGTH: 0.025,
      BREATH_SPEED: 0.45,
      RING_ROTATION_BASE: 0.045,
    },

    SEXTANT: {
      RETICLE_RADIUS: 24,
      PING_DURATION: 1.35,
      PING_MAX_RADIUS: 210,
      MAX_PINGS: 8,
    },
  });

  const LEVELS = Object.freeze([
    {
      id: 1,
      code: "G0743-A",
      name: "Drift Gate",
      shoalCount: 4,
      shoalSpeedMult: 0.85,
      drainMult: 0.9,
      beaconsRequired: 3,
      greeting: "Bearing locked. The Drift Gate yields to steady hands.",
    },
    {
      id: 2,
      code: "G0743-B",
      name: "Halide Trench",
      shoalCount: 6,
      shoalSpeedMult: 1.1,
      drainMult: 1.1,
      beaconsRequired: 4,
      greeting: "Signal stabilized beneath the brine. Few make it past the Trench.",
    },
    {
      id: 3,
      code: "G0743-C",
      name: "Abyssal Choir",
      shoalCount: 8,
      shoalSpeedMult: 1.35,
      drainMult: 1.25,
      beaconsRequired: 5,
      greeting: "Telemetry complete. You heard the Choir and returned intact.",
    },
    {
      id: 4,
      code: "G0743-D",
      name: "Crimson Core",
      shoalCount: 10,
      shoalSpeedMult: 1.55,
      drainMult: 1.4,
      beaconsRequired: 6,
      greeting: "Core pressure contained. The facility shudders behind you.",
    },
    {
      id: 5,
      code: "G0743-E",
      name: "Event Horizon",
      shoalCount: 12,
      shoalSpeedMult: 1.8,
      drainMult: 1.55,
      beaconsRequired: 7,
      greeting: "IMPOSSIBLE. All five containment sectors calibrated. You survived G0743.",
    },
  ]);

  // =========================================================================
  // CANVAS & VIEWPORT STATE
  // =========================================================================
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("G0743 initialization error: #game-canvas element not found.");
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error("G0743 initialization error: 2D canvas context unavailable.");
  }

  const viewport = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: 1,
    centerX: window.innerWidth / 2,
    centerY: window.innerHeight / 2,
    minDim: Math.min(window.innerWidth, window.innerHeight),
  };

  // =========================================================================
  // INPUT STATE
  // =========================================================================
  const input = {
    keys: new Set(),
    lastKey: "NONE",
    mouse: {
      x: viewport.centerX,
      y: viewport.centerY,
      normX: 0,
      normY: 0,
      isDown: false,
      inside: false,
      wheelDelta: 0,
    },
    buttons: [],
    hoveredButtonId: null,
  };

  // =========================================================================
  // GAME STATE
  // =========================================================================
  const state = {
    mode: GAME_STATES.MAIN_MENU,
    selectedLevelIndex: 0,
    unlockedLevel: 1,
    elapsed: 0,
    sectorTime: 0,
    lastFrameTime: 0,
    rafId: 0,
    fps: 60,
    fpsAccumulator: 0,
    fpsFrames: 0,
    showGrid: true,
    showDiagnostics: false,
    calibrationOffset: { x: 0, y: 0, vx: 0, vy: 0 },
    sextantAngle: 0,
    battery: CONFIG.GAMEPLAY.BATTERY_CAPACITY,
    batteryPrimary: CONFIG.GAMEPLAY.BATTERY_CAPACITY,
    batteryAux: CONFIG.GAMEPLAY.AUX_BATTERY_CAPACITY,
    beaconsCollected: 0,
    hitInvulnTimer: 0,
    isDashing: false,
    dash: {
      activeTimer: 0,
      cooldownTimer: 0,
      dirX: 1,
      dirY: 0,
    },
    stars: [],
    dust: [],
    pings: [],
    trailParticles: [],
    hazardTrails: [],
    hazardTrailTimer: 0,
    shoals: [],
    beacons: [],
    statusNote: "",
    score: 0,
    shakeTime: 0,
    sextant: {
      angleDeg: 0,
      targetDeg: 0,
      accuracy: 0,
      locked: false,
    },
    menuSubView: "ROOT",
    menuFocusIndex: 0,
    menuTransition: 1,
    audio: {
      muted: false,
      masterVolume: 0.7,
    },
  };

  // =========================================================================
  // STATE MACHINE & LEVEL HELPERS
  // =========================================================================
  function getCurrentLevel() {
    return LEVELS[state.selectedLevelIndex] || LEVELS[0];
  }

  function setGameState(nextState) {
    if (nextState === state.mode) return true;

    const allowed = ALLOWED_TRANSITIONS[state.mode] || [];
    if (!allowed.includes(nextState)) {
      console.warn(`Invalid state transition: ${state.mode} -> ${nextState}`);
      return false;
    }

    state.mode = nextState;
    input.hoveredButtonId = null;
    input.buttons = [];
    return true;
  }

  function startLevel(levelIndex = state.selectedLevelIndex) {
    const targetIdx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    if (targetIdx + 1 > state.unlockedLevel) {
      return;
    }
    state.selectedLevelIndex = targetIdx;
    const level = getCurrentLevel();

    state.sectorTime = 0;
    state.battery = CONFIG.GAMEPLAY.BATTERY_CAPACITY;
    state.batteryPrimary = CONFIG.GAMEPLAY.BATTERY_CAPACITY;
    state.batteryAux = CONFIG.GAMEPLAY.AUX_BATTERY_CAPACITY;
    state.beaconsCollected = 0;
    state.score = 0;
    state.shakeTime = 0;
    state.hitInvulnTimer = 0;
    state.isDashing = false;
    state.dash.activeTimer = 0;
    state.dash.cooldownTimer = 0;
    state.calibrationOffset.x = 0;
    state.calibrationOffset.y = 0;
    state.calibrationOffset.vx = 0;
    state.calibrationOffset.vy = 0;
    state.pings = [];
    state.trailParticles = [];
    state.hazardTrails = [];
    state.hazardTrailTimer = 0;
    state.statusNote = "";

    spawnShoals(level);
    spawnBeacons(level);
    setGameState(GAME_STATES.PLAYING);
  }

  function spawnShoals(level) {
    state.shoals = Array.from({ length: level.shoalCount }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const isOrbital = i % 3 === 2;
      const baseY = viewport.height * (0.18 + ((i + 0.5) / level.shoalCount) * 0.64);
      const speed =
        (CONFIG.GAMEPLAY.SHOAL_MOVEMENT.BASE_SPEED +
          ((i % 3) - 1) * (CONFIG.GAMEPLAY.SHOAL_MOVEMENT.SPEED_VARIANCE * 0.45)) *
        level.shoalSpeedMult;
      const radius = CONFIG.GAMEPLAY.SHOAL_MOVEMENT.RADIUS + (i % 2) * 4;
      const orbitRadius = viewport.minDim * (isOrbital ? 0.34 : 0);
      const orbitAngle = (i / level.shoalCount) * Math.PI * 2;
      const startX = isOrbital
        ? viewport.centerX + Math.cos(orbitAngle) * orbitRadius
        : fromLeft
          ? (i * 190) % Math.max(200, viewport.width * 0.42)
          : viewport.width - ((i * 170) % Math.max(200, viewport.width * 0.42));

      return {
        x: startX,
        y: isOrbital ? viewport.centerY + Math.sin(orbitAngle) * orbitRadius : baseY,
        baseY,
        vx: fromLeft ? speed : -speed,
        direction: fromLeft ? 1 : -1,
        speed,
        pattern: isOrbital ? "ORBITAL_SWEEP" : "LINEAR_WAVE",
        orbitRadius,
        orbitAngle,
        orbitSpeed: (fromLeft ? 0.42 : -0.42) * level.shoalSpeedMult,
        radius,
        phase: i * 1.15,
        warningActive: false,
      };
    });
  }

  function spawnBeacons(level) {
    state.beacons = [];
    const marginX = Math.max(80, viewport.width * 0.14);
    const marginY = Math.max(90, viewport.height * 0.16);
    for (let i = 0; i < level.beaconsRequired; i++) {
      let bx = viewport.centerX;
      let by = viewport.centerY;
      for (let attempt = 0; attempt < 20; attempt++) {
        bx = marginX + Math.random() * Math.max(100, viewport.width - marginX * 2);
        by = marginY + Math.random() * Math.max(100, viewport.height - marginY * 2);
        if (Math.hypot(bx - viewport.centerX, by - viewport.centerY) > 95) break;
      }
      state.beacons.push({
        x: bx,
        y: by,
        radius: CONFIG.GAMEPLAY.BEACON_RADIUS,
        collected: false,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  function createParticles() {
    state.stars = Array.from({ length: CONFIG.ATMOSPHERE.STAR_COUNT }, (_, i) => {
      const seed = (i + 1) * 9301;
      return {
        x: Math.random(),
        y: Math.random(),
        size: 0.6 + Math.random() * 1.5,
        alpha: 0.18 + Math.random() * 0.62,
        twinkleSpeed: 0.5 + Math.random() * 1.6,
        twinklePhase: (seed % 360) * (Math.PI / 180),
        tintWarm: Math.random() < 0.14,
      };
    });

    state.dust = Array.from({ length: CONFIG.ATMOSPHERE.DUST_COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.004 - Math.random() * 0.01,
      radius: 1 + Math.random() * 2.2,
      alpha: 0.06 + Math.random() * 0.16,
      driftPhase: Math.random() * Math.PI * 2,
    }));
  }

  function resizeCanvas() {
    viewport.width = Math.max(1, window.innerWidth);
    viewport.height = Math.max(1, window.innerHeight);
    viewport.dpr = Math.min(window.devicePixelRatio || 1, CONFIG.LOOP.FIXED_DPR_CAP);
    viewport.centerX = viewport.width / 2;
    viewport.centerY = viewport.height / 2;
    viewport.minDim = Math.min(viewport.width, viewport.height);

    canvas.width = Math.floor(viewport.width * viewport.dpr);
    canvas.height = Math.floor(viewport.height * viewport.dpr);
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);

    if (!input.mouse.inside) {
      input.mouse.x = viewport.centerX;
      input.mouse.y = viewport.centerY;
    }
  }

  // =========================================================================
  // PROCEDURAL WEB AUDIO ENGINE (No external audio files)
  // =========================================================================
  const SoundFX = {
    ctx: null,
    ensureContext() {
      if (state.audio.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, endFreq, duration, type = "sine", gainPeak = 0.08) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      gain.gain.setValueAtTime(gainPeak * state.audio.masterVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration);
    },
    ping() { this.tone(620, 240, 0.22, "sine", 0.09); },
    dash() { this.tone(180, 520, 0.16, "sawtooth", 0.05); },
    beacon() { this.tone(440, 880, 0.24, "triangle", 0.1); },
    hit() { this.tone(140, 48, 0.26, "square", 0.08); },
    victory() {
      this.tone(440, 660, 0.22, "triangle", 0.09);
      setTimeout(() => this.tone(660, 880, 0.3, "triangle", 0.09), 140);
    },
    defeat() { this.tone(220, 65, 0.55, "sawtooth", 0.09); },
  };

  function spawnPing(x, y, isSecondary = false) {
    if (state.pings.length >= CONFIG.SEXTANT.MAX_PINGS) {
      state.pings.shift();
    }
    state.pings.push({
      x,
      y,
      age: 0,
      duration: CONFIG.SEXTANT.PING_DURATION,
      maxRadius: isSecondary
        ? CONFIG.SEXTANT.PING_MAX_RADIUS * 0.65
        : CONFIG.SEXTANT.PING_MAX_RADIUS,
      color: isSecondary ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope,
    });
  }

  function spawnTrailParticle(x, y, isDash) {
    state.trailParticles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      age: 0,
      lifetime: CONFIG.GAMEPLAY.PARTICLE_TRAIL_LIFETIME,
      radius: isDash ? 3.2 : 2.0,
      color: isDash ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope,
    });
    if (state.trailParticles.length > 90) {
      state.trailParticles.shift();
    }
  }

  // =========================================================================
  // INPUT HANDLING MODULE
  // =========================================================================
  function getButtonAt(x, y) {
    for (let i = 0; i < input.buttons.length; i++) {
      const b = input.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  function handleKeyDown(event) {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      event.preventDefault();
    }

    input.keys.add(code);
    input.lastKey = code;

    if (event.repeat) return;

    // Global visual toggles
    if (code === "KeyG") {
      state.showGrid = !state.showGrid;
      return;
    }
    if (code === "KeyD" && event.shiftKey) {
      state.showDiagnostics = !state.showDiagnostics;
      return;
    }

    // State-specific keyboard transitions
    switch (state.mode) {
      case GAME_STATES.MAIN_MENU:
        if (state.menuSubView !== "ROOT") {
          if (code === "Escape") {
            state.menuSubView = "ROOT";
            state.menuFocusIndex = 0;
            state.menuTransition = 0;
          } else if (code === "Enter" || code === "Space") {
            const focused = input.buttons[state.menuFocusIndex];
            if (focused) focused.onClick();
          }
          break;
        }
        if (code === "ArrowUp" || code === "KeyW") {
          state.menuFocusIndex = (state.menuFocusIndex - 1 + 5) % 5;
          input.hoveredButtonId = input.buttons[state.menuFocusIndex]
            ? input.buttons[state.menuFocusIndex].id
            : null;
        } else if (code === "ArrowDown" || code === "KeyS") {
          state.menuFocusIndex = (state.menuFocusIndex + 1) % 5;
          input.hoveredButtonId = input.buttons[state.menuFocusIndex]
            ? input.buttons[state.menuFocusIndex].id
            : null;
        } else if (code === "Enter" || code === "Space") {
          const focused = input.buttons[state.menuFocusIndex];
          if (focused) {
            focused.onClick();
          } else {
            startLevel(0);
          }
        }
        break;

      case GAME_STATES.LEVEL_SELECT:
        if (code === "Escape") {
          setGameState(GAME_STATES.MAIN_MENU);
        } else if (code === "Digit1") {
          startLevel(0);
        } else if (code === "Digit2") {
          startLevel(1);
        } else if (code === "Digit3") {
          startLevel(2);
        } else if (code === "Digit4") {
          startLevel(3);
        } else if (code === "Digit5") {
          startLevel(4);
        } else if (code === "Enter" || code === "Space") {
          startLevel(state.selectedLevelIndex);
        }
        break;

      case GAME_STATES.PLAYING:
        if (code === "Escape" || code === "KeyP") {
          setGameState(GAME_STATES.PAUSED);
        } else if (code === "Space") {
          const rx = viewport.centerX + state.calibrationOffset.x;
          const ry = viewport.centerY + state.calibrationOffset.y;
          if (state.batteryAux >= CONFIG.GAMEPLAY.BATTERY_CONSUMPTION.PING_COST) {
            state.batteryAux = Math.max(
              0,
              state.batteryAux - CONFIG.GAMEPLAY.BATTERY_CONSUMPTION.PING_COST
            );
            spawnPing(rx, ry, false);
          }
        } else if (code === "KeyR") {
          state.calibrationOffset.x = 0;
          state.calibrationOffset.y = 0;
          state.calibrationOffset.vx = 0;
          state.calibrationOffset.vy = 0;
        }
        break;

      case GAME_STATES.PAUSED:
        if (code === "Escape" || code === "KeyP") {
          setGameState(GAME_STATES.PLAYING);
        } else if (code === "KeyR") {
          startLevel(state.selectedLevelIndex);
        }
        break;

      case GAME_STATES.LEVEL_COMPLETED:
        if (code === "Enter" || code === "Space") {
          setGameState(GAME_STATES.LEVEL_END_GREETINGS);
        } else if (code === "KeyR") {
          startLevel(state.selectedLevelIndex);
        }
        break;

      case GAME_STATES.LEVEL_END_GREETINGS:
        if (code === "Enter" || code === "Space") {
          const nextIdx = (state.selectedLevelIndex + 1) % LEVELS.length;
          startLevel(nextIdx);
        } else if (code === "Escape") {
          setGameState(GAME_STATES.MAIN_MENU);
        }
        break;

      case GAME_STATES.GAME_OVER:
        if (code === "Enter" || code === "Space" || code === "KeyR") {
          startLevel(state.selectedLevelIndex);
        } else if (code === "Escape") {
          setGameState(GAME_STATES.MAIN_MENU);
        }
        break;

      default:
        break;
    }
  }

  function handleKeyUp(event) {
    input.keys.delete(event.code);
  }

  function handleMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.normX = (input.mouse.x - viewport.centerX) / Math.max(1, viewport.centerX);
    input.mouse.normY = (input.mouse.y - viewport.centerY) / Math.max(1, viewport.centerY);
    input.mouse.inside = true;

    const hovered = getButtonAt(input.mouse.x, input.mouse.y);
    input.hoveredButtonId = hovered ? hovered.id : null;
  }

  function handleMouseDown(event) {
    handleMouseMove(event);
    input.mouse.isDown = true;

    const clickedButton = getButtonAt(input.mouse.x, input.mouse.y);
    if (clickedButton) {
      clickedButton.onClick();
      return;
    }

    if (state.mode === GAME_STATES.PLAYING) {
      const cost = CONFIG.GAMEPLAY.BATTERY_CONSUMPTION.PING_COST;
      if (state.batteryAux >= cost) {
        state.batteryAux = Math.max(0, state.batteryAux - cost);
        spawnPing(input.mouse.x, input.mouse.y, event.button === 2);
      }
    }
  }

  function handleMouseUp() {
    input.mouse.isDown = false;
  }

  function handleMouseLeave() {
    input.mouse.inside = false;
    input.mouse.isDown = false;
    input.hoveredButtonId = null;
  }

  function handleWheel(event) {
    input.mouse.wheelDelta = event.deltaY;
    state.sextantAngle += Math.sign(event.deltaY) * CONFIG.GAMEPLAY.SEXTANT_ROTATION_SPEED * 0.2;
  }

  function handleContextMenu(event) {
    event.preventDefault();
  }

  function handleBlur() {
    input.keys.clear();
    input.mouse.isDown = false;
  }

  function bindInputEvents() {
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("mouseleave", handleMouseLeave);
    canvas.addEventListener("wheel", handleWheel, { passive: true });
    canvas.addEventListener("contextmenu", handleContextMenu);
  }

  // =========================================================================
  // UPDATE MODULE
  // =========================================================================
  function updateAtmosphere(dt) {
    state.elapsed += dt;
    state.sextantAngle += CONFIG.GAMEPLAY.SEXTANT_ROTATION_SPEED * 0.1 * dt;
    if (state.menuTransition < 1) {
      state.menuTransition = Math.min(1, state.menuTransition + dt * 3.8);
    }

    // FPS tracking
    state.fpsAccumulator += dt;
    state.fpsFrames += 1;
    if (state.fpsAccumulator >= 0.5) {
      state.fps = Math.round(state.fpsFrames / state.fpsAccumulator);
      state.fpsAccumulator = 0;
      state.fpsFrames = 0;
    }

    for (let i = 0; i < state.dust.length; i++) {
      const p = state.dust[i];
      p.x += (p.vx + Math.sin(state.elapsed * 0.4 + p.driftPhase) * 0.004) * dt;
      p.y += p.vy * dt;
      if (p.y < -0.02) {
        p.y = 1.02;
        p.x = Math.random();
      }
      if (p.x < -0.02) p.x = 1.02;
      if (p.x > 1.02) p.x = -0.02;
    }

    for (let i = state.pings.length - 1; i >= 0; i--) {
      const ping = state.pings[i];
      ping.age += dt;
      if (ping.age >= ping.duration) {
        state.pings.splice(i, 1);
      }
    }

    for (let i = state.trailParticles.length - 1; i >= 0; i--) {
      const tp = state.trailParticles[i];
      tp.age += dt;
      if (tp.age >= tp.lifetime) {
        state.trailParticles.splice(i, 1);
      }
    }
  }

  function updatePlaying(dt) {
    const level = getCurrentLevel();
    state.sectorTime += dt;
    if (state.hitInvulnTimer > 0) {
      state.hitInvulnTimer = Math.max(0, state.hitInvulnTimer - dt);
    }

    // Player movement input
    let ax = 0;
    let ay = 0;
    if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) ay -= 1;
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) ay += 1;
    if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) ax -= 1;
    if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) ax += 1;

    const moving = ax !== 0 || ay !== 0;

    // Keyboard-based sextant rotation (Q / E)
    if (input.keys.has("KeyQ")) {
      state.sextantAngle -= CONFIG.GAMEPLAY.SEXTANT_ROTATION_SPEED * 3.2 * dt;
    }
    if (input.keys.has("KeyE")) {
      state.sextantAngle += CONFIG.GAMEPLAY.SEXTANT_ROTATION_SPEED * 3.2 * dt;
    }

    // Burst dash timers & activation
    if (state.dash.cooldownTimer > 0) {
      state.dash.cooldownTimer = Math.max(0, state.dash.cooldownTimer - dt);
    }
    const wantsDash = input.keys.has("ShiftLeft") || input.keys.has("ShiftRight");
    if (
      wantsDash &&
      moving &&
      state.dash.activeTimer <= 0 &&
      state.dash.cooldownTimer <= 0 &&
      state.batteryAux >= CONFIG.GAMEPLAY.DASH.ENERGY_COST
    ) {
      const mag = Math.hypot(ax, ay);
      state.dash.dirX = ax / mag;
      state.dash.dirY = ay / mag;
      state.dash.activeTimer = CONFIG.GAMEPLAY.DASH.DURATION_SEC;
      state.dash.cooldownTimer = CONFIG.GAMEPLAY.DASH.COOLDOWN_SEC;
      state.batteryAux = Math.max(0, state.batteryAux - CONFIG.GAMEPLAY.DASH.ENERGY_COST);
      state.shakeTime = 0.12;
      SoundFX.dash();
      spawnPing(viewport.centerX + state.calibrationOffset.x, viewport.centerY + state.calibrationOffset.y, true);
    }

    if (state.dash.activeTimer > 0) {
      state.dash.activeTimer = Math.max(0, state.dash.activeTimer - dt);
      state.isDashing = true;
      state.calibrationOffset.vx = state.dash.dirX * CONFIG.GAMEPLAY.DASH_SPEED;
      state.calibrationOffset.vy = state.dash.dirY * CONFIG.GAMEPLAY.DASH_SPEED;
    } else {
      state.isDashing = false;
      const speed = CONFIG.GAMEPLAY.PLAYER_MOVE_SPEED;
      if (moving) {
        const mag = Math.hypot(ax, ay);
        state.calibrationOffset.vx = (ax / mag) * speed;
        state.calibrationOffset.vy = (ay / mag) * speed;
      } else {
        const dragFactor = Math.pow(0.84, dt * 60);
        state.calibrationOffset.vx *= dragFactor;
        state.calibrationOffset.vy *= dragFactor;
      }
    }

    state.calibrationOffset.x += state.calibrationOffset.vx * dt;
    state.calibrationOffset.y += state.calibrationOffset.vy * dt;

    // Clamp player within viewport
    const maxOffsetX = viewport.centerX - 34;
    const maxOffsetY = viewport.centerY - 56;
    state.calibrationOffset.x = Math.max(
      -maxOffsetX,
      Math.min(maxOffsetX, state.calibrationOffset.x)
    );
    state.calibrationOffset.y = Math.max(
      -maxOffsetY,
      Math.min(maxOffsetY, state.calibrationOffset.y)
    );

    const playerX = viewport.centerX + state.calibrationOffset.x;
    const playerY = viewport.centerY + state.calibrationOffset.y;

    // Particle trail while moving
    if (moving) {
      spawnTrailParticle(playerX, playerY, state.isDashing);
    }

    // Independent dual-battery consumption rules
    const drain = CONFIG.GAMEPLAY.BATTERY_CONSUMPTION;
    const primaryDrain = moving ? drain.MOVE_DRAIN : drain.IDLE_DRAIN;
    state.batteryPrimary = Math.max(0, state.batteryPrimary - primaryDrain * level.drainMult * dt);
    if (state.isDashing) {
      state.batteryAux = Math.max(0, state.batteryAux - drain.DASH_DRAIN * level.drainMult * dt);
    } else {
      // Recharge auxiliary cell while navigating an open safe sea-lane
      const inSafeLane = gameObjects.seaLanes.some(
        (lane) => lane.safe && Math.abs(playerY - lane.y) <= lane.height * 0.5
      );
      if (inSafeLane) {
        state.batteryAux = Math.min(CONFIG.GAMEPLAY.AUX_BATTERY_CAPACITY, state.batteryAux + 8 * dt);
      }
    }
    state.battery = state.batteryPrimary;

    // Half-life sextant alignment calculation toward nearest uncollected beacon
    let nearestBeacon = null;
    let nearestDist = Infinity;
    for (let i = 0; i < state.beacons.length; i++) {
      const b = state.beacons[i];
      if (b.collected) continue;
      const d = Math.hypot(b.x - playerX, b.y - playerY);
      if (d < nearestDist) {
        nearestDist = d;
        nearestBeacon = b;
      }
    }

    const normAngleDeg = (rad) => (((rad * 180) / Math.PI) % 360 + 360) % 360;
    state.sextant.angleDeg = normAngleDeg(state.sextantAngle);
    if (nearestBeacon) {
      const targetRad = Math.atan2(nearestBeacon.y - playerY, nearestBeacon.x - playerX);
      state.sextant.targetDeg = normAngleDeg(targetRad);
      let diff = Math.abs(state.sextant.angleDeg - state.sextant.targetDeg);
      if (diff > 180) diff = 360 - diff;
      state.sextant.accuracy = Math.max(0, Math.round((1 - diff / 180) * 100));
      state.sextant.locked = diff <= 15;
      // Gameplay reward: aligned sextant stabilizes & recharges primary battery
      if (state.sextant.locked) {
        state.batteryPrimary = Math.min(
          CONFIG.GAMEPLAY.BATTERY_CAPACITY,
          state.batteryPrimary + 6.5 * dt
        );
        state.battery = state.batteryPrimary;
      }
    } else {
      state.sextant.accuracy = 100;
      state.sextant.locked = true;
    }

    // Update shoal movement patterns & collisions
    for (let i = 0; i < state.shoals.length; i++) {
      const shoal = state.shoals[i];
      if (shoal.pattern === "ORBITAL_SWEEP") {
        shoal.orbitAngle += shoal.orbitSpeed * dt;
        shoal.x = viewport.centerX + Math.cos(shoal.orbitAngle) * shoal.orbitRadius;
        shoal.y = viewport.centerY + Math.sin(shoal.orbitAngle) * shoal.orbitRadius;
        shoal.vx = -Math.sin(shoal.orbitAngle) * shoal.orbitSpeed * shoal.orbitRadius;
      } else {
        shoal.x += shoal.vx * dt;
        shoal.y =
          shoal.baseY +
          Math.sin(state.sectorTime * CONFIG.GAMEPLAY.SHOAL_MOVEMENT.WAVE_FREQ + shoal.phase) *
            CONFIG.GAMEPLAY.SHOAL_MOVEMENT.WAVE_AMP;

        if (shoal.vx > 0 && shoal.x > viewport.width + shoal.radius * 2) {
          shoal.x = -shoal.radius * 2;
        } else if (shoal.vx < 0 && shoal.x < -shoal.radius * 2) {
          shoal.x = viewport.width + shoal.radius * 2;
        }
      }

      const distToPlayer = Math.hypot(playerX - shoal.x, playerY - shoal.y);
      shoal.warningActive = distToPlayer < 145;

      if (state.hitInvulnTimer <= 0 && distToPlayer < CONFIG.GAMEPLAY.PLAYER_RADIUS + shoal.radius) {
        state.batteryPrimary = Math.max(
          0,
          state.batteryPrimary - CONFIG.GAMEPLAY.BATTERY_CONSUMPTION.SHOAL_IMPACT
        );
        state.battery = state.batteryPrimary;
        state.hitInvulnTimer = CONFIG.GAMEPLAY.HIT_INVULN_SEC;
        state.shakeTime = 0.22;
        SoundFX.hit();
        spawnPing(playerX, playerY, true);
      }
    }

    // Decaying particle-trail obstructions (active after tutorial sector or 12s)
    if (level.id > 1 || state.sectorTime > 12) {
      state.hazardTrailTimer += dt;
      if (state.hazardTrailTimer >= 0.42 && state.shoals.length > 0) {
        state.hazardTrailTimer = 0;
        const src = state.shoals[Math.floor(Math.random() * state.shoals.length)];
        if (state.hazardTrails.length >= 60) {
          state.hazardTrails.shift();
        }
        state.hazardTrails.push({
          x: src.x,
          y: src.y,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 14,
          age: 0,
          lifetime: 2.6,
          radius: 7 + Math.random() * 3,
        });
      }
    }

    for (let i = state.hazardTrails.length - 1; i >= 0; i--) {
      const hp = state.hazardTrails[i];
      hp.age += dt;
      hp.x += hp.vx * dt;
      hp.y += hp.vy * dt;
      if (hp.age >= hp.lifetime) {
        state.hazardTrails.splice(i, 1);
        continue;
      }
      if (state.hitInvulnTimer <= 0 && Math.hypot(playerX - hp.x, playerY - hp.y) < CONFIG.GAMEPLAY.PLAYER_RADIUS + hp.radius * 0.8) {
        state.batteryPrimary = Math.max(0, state.batteryPrimary - 8);
        state.battery = state.batteryPrimary;
        state.hitInvulnTimer = 0.45;
      }
    }

    // Check beacon collection
    for (let i = 0; i < state.beacons.length; i++) {
      const beacon = state.beacons[i];
      if (beacon.collected) continue;
      const dist = Math.hypot(playerX - beacon.x, playerY - beacon.y);
      if (dist < CONFIG.GAMEPLAY.PLAYER_RADIUS + beacon.radius) {
        beacon.collected = true;
        state.beaconsCollected += 1;
        SoundFX.beacon();
        spawnPing(beacon.x, beacon.y, false);
        if (state.beaconsCollected >= level.beaconsRequired) {
          state.score = Math.round(
            state.beaconsCollected * 250 +
              state.batteryPrimary * 5 +
              state.batteryAux * 3 +
              Math.max(0, 600 - state.sectorTime * 8)
          );
          if (state.selectedLevelIndex + 2 > state.unlockedLevel) {
            state.unlockedLevel = Math.min(LEVELS.length, state.selectedLevelIndex + 2);
          }
          SoundFX.victory();
          setGameState(GAME_STATES.LEVEL_COMPLETED);
          return;
        }
      }
    }

    // Check game over
    if (state.battery <= 0) {
      SoundFX.defeat();
      setGameState(GAME_STATES.GAME_OVER);
    }
  }

  function update(dt) {
    updateAtmosphere(dt);

    if (state.mode === GAME_STATES.PLAYING) {
      updatePlaying(dt);
    }
  }

  // =========================================================================
  // RENDERING MODULE
  // =========================================================================
  function drawBackground() {
    const { width, height, centerX, centerY, minDim } = viewport;
    const breath = 0.5 + 0.5 * Math.sin(state.elapsed * CONFIG.ATMOSPHERE.BREATH_SPEED);

    const bgGrad = ctx.createRadialGradient(
      centerX + input.mouse.normX * 26,
      centerY + input.mouse.normY * 22,
      minDim * 0.04,
      centerX,
      centerY,
      Math.max(width, height) * 0.75
    );
    bgGrad.addColorStop(0, CONFIG.PALETTE.voidInner);
    bgGrad.addColorStop(0.55, "#05090e");
    bgGrad.addColorStop(1, CONFIG.PALETTE.voidOuter);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const hazeCool = ctx.createRadialGradient(
      width * 0.28,
      height * 0.34,
      0,
      width * 0.28,
      height * 0.34,
      minDim * (0.45 + breath * 0.06)
    );
    hazeCool.addColorStop(0, CONFIG.PALETTE.nebulaCool);
    hazeCool.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hazeCool;
    ctx.fillRect(0, 0, width, height);

    const hazeWarm = ctx.createRadialGradient(
      width * 0.74,
      height * 0.68,
      0,
      width * 0.74,
      height * 0.68,
      minDim * (0.38 + (1 - breath) * 0.05)
    );
    hazeWarm.addColorStop(0, CONFIG.PALETTE.nebulaWarm);
    hazeWarm.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hazeWarm;
    ctx.fillRect(0, 0, width, height);
  }

  function drawStarsAndDust() {
    const { width, height } = viewport;
    const parallaxX = input.mouse.normX * 12;
    const parallaxY = input.mouse.normY * 12;

    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      const twinkle = 0.65 + 0.35 * Math.sin(state.elapsed * s.twinkleSpeed + s.twinklePhase);
      const alpha = s.alpha * twinkle;
      const x = s.x * width - parallaxX * (s.size * 0.35);
      const y = s.y * height - parallaxY * (s.size * 0.35);

      ctx.fillStyle = s.tintWarm
        ? `rgba(217, 152, 112, ${alpha.toFixed(3)})`
        : `rgba(196, 224, 218, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < state.dust.length; i++) {
      const p = state.dust[i];
      const x = p.x * width - parallaxX * 0.8;
      const y = p.y * height - parallaxY * 0.8;
      ctx.fillStyle = `rgba(78, 225, 184, ${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTelemetryGrid() {
    if (!state.showGrid) return;

    const { width, height, centerX, centerY } = viewport;
    const step = 64;

    ctx.save();
    ctx.strokeStyle = CONFIG.PALETTE.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = centerX % step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = centerY % step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = CONFIG.PALETTE.gridAccent;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, height);
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrailParticles() {
    for (let i = 0; i < state.trailParticles.length; i++) {
      const tp = state.trailParticles[i];
      const alpha = Math.max(0, 1 - tp.age / tp.lifetime) * 0.65;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tp.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tp.radius * (1 - tp.age / tp.lifetime * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Decaying hazard trail obstructions
    for (let i = 0; i < state.hazardTrails.length; i++) {
      const hp = state.hazardTrails[i];
      const lifeRatio = 1 - hp.age / hp.lifetime;
      ctx.save();
      ctx.globalAlpha = Math.max(0, lifeRatio * 0.55);
      ctx.fillStyle = lifeRatio > 0.55 ? CONFIG.PALETTE.danger : CONFIG.PALETTE.amber;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, hp.radius * (0.55 + lifeRatio * 0.45), 0, Math.PI * 2);
      ctx.fill();
      if (lifeRatio > 0.55) {
        ctx.strokeStyle = "rgba(255, 110, 110, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, hp.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEntities() {
    if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) {
      return;
    }

    // Beacons
    for (let i = 0; i < state.beacons.length; i++) {
      const b = state.beacons[i];
      if (b.collected) continue;
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 3.2 + b.pulsePhase);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.strokeStyle = CONFIG.PALETTE.isotope;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * (0.85 + pulse * 0.25), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(78, 225, 184, ${(0.25 + pulse * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shoals with approaching-hazard warning indicators
    for (let i = 0; i < state.shoals.length; i++) {
      const s = state.shoals[i];

      // Offscreen entry warning marker
      if (s.x < 10 && s.vx > 0) {
        ctx.save();
        ctx.fillStyle = CONFIG.PALETTE.danger;
        ctx.font = 'bold 12px "Consolas", "Courier New", monospace';
        ctx.fillText("▸!", 10, s.y + 4);
        ctx.restore();
      } else if (s.x > viewport.width - 10 && s.vx < 0) {
        ctx.save();
        ctx.fillStyle = CONFIG.PALETTE.danger;
        ctx.font = 'bold 12px "Consolas", "Courier New", monospace';
        ctx.textAlign = "right";
        ctx.fillText("!◂", viewport.width - 10, s.y + 4);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = s.warningActive ? "rgba(224, 90, 90, 0.42)" : CONFIG.PALETTE.dangerSoft;
      ctx.strokeStyle = s.warningActive ? "#ff7a7a" : CONFIG.PALETTE.danger;
      ctx.lineWidth = s.warningActive ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (s.warningActive) {
        const pulseR = s.radius + 8 + Math.sin(state.elapsed * 12) * 4;
        ctx.strokeStyle = "rgba(255, 110, 110, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = CONFIG.PALETTE.danger;
      ctx.beginPath();
      ctx.arc(Math.sign(s.vx) * 5, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawIsotopeSextant() {
    const cx = viewport.centerX + state.calibrationOffset.x;
    const cy = viewport.centerY + state.calibrationOffset.y;
    const baseR =
      state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED
        ? viewport.minDim * 0.14
        : viewport.minDim * 0.28;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.4);

    ctx.save();
    ctx.translate(cx, cy);

    if (state.hitInvulnTimer > 0 && Math.floor(state.elapsed * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.save();
    ctx.rotate(state.sextantAngle);
    ctx.strokeStyle = CONFIG.PALETTE.isotopeFaint;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-state.sextantAngle * 0.65);
    const ticks = 48;
    for (let i = 0; i < ticks; i++) {
      const angle = (i / ticks) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const inner = baseR * (isMajor ? 0.91 : 0.955);
      const outer = baseR;
      ctx.strokeStyle = isMajor ? CONFIG.PALETTE.isotopeSoft : CONFIG.PALETTE.isotopeFaint;
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.restore();

    const pointerAngle = Math.atan2(input.mouse.y - cy, input.mouse.x - cx);
    ctx.save();
    ctx.rotate(pointerAngle);
    ctx.strokeStyle = state.isDashing
      ? CONFIG.PALETTE.amber
      : `rgba(78, 225, 184, ${(0.22 + pulse * 0.14).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.62, -0.55, 0.55);
    ctx.stroke();

    ctx.strokeStyle = CONFIG.PALETTE.amberSoft;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.62, Math.PI - 0.35, Math.PI + 0.35);
    ctx.stroke();
    ctx.restore();

    // Visual scan direction cone during active gameplay
    if (state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED) {
      ctx.save();
      ctx.rotate(state.sextantAngle);
      const scanLen = viewport.minDim * 0.42;
      const spread = state.sextant.locked ? 0.24 : 0.14;
      const scanGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, scanLen);
      scanGrad.addColorStop(
        0,
        state.sextant.locked ? "rgba(78, 225, 184, 0.26)" : "rgba(78, 225, 184, 0.10)"
      );
      scanGrad.addColorStop(1, "rgba(78, 225, 184, 0)");
      ctx.fillStyle = scanGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, scanLen, -spread, spread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPings() {
    for (let i = 0; i < state.pings.length; i++) {
      const ping = state.pings[i];
      const t = ping.age / ping.duration;
      const eased = 1 - Math.pow(1 - t, 3);
      const radius = 8 + eased * ping.maxRadius;
      const alpha = (1 - t) * 0.68;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ping.color;
      ctx.lineWidth = 1.5 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(ping.x, ping.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawReticle() {
    const mx = input.mouse.x;
    const my = input.mouse.y;
    const cx = viewport.centerX + state.calibrationOffset.x;
    const cy = viewport.centerY + state.calibrationOffset.y;
    const r = input.mouse.isDown
      ? CONFIG.SEXTANT.RETICLE_RADIUS - 5
      : CONFIG.SEXTANT.RETICLE_RADIUS;

    if (state.mode === GAME_STATES.PLAYING) {
      ctx.save();
      ctx.strokeStyle = "rgba(78, 225, 184, 0.14)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = input.mouse.isDown ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    const tick = 7;
    ctx.beginPath();
    ctx.moveTo(-r - tick, 0);
    ctx.lineTo(-r + 4, 0);
    ctx.moveTo(r - 4, 0);
    ctx.lineTo(r + tick, 0);
    ctx.moveTo(0, -r - tick);
    ctx.lineTo(0, -r + 4);
    ctx.moveTo(0, r - 4);
    ctx.lineTo(0, r + tick);
    ctx.stroke();

    if (state.mode === GAME_STATES.PLAYING) {
      const dx = mx - cx;
      const dy = my - cy;
      const bearingDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const dist = Math.round(Math.hypot(dx, dy));

      ctx.font = '11px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textPrimary;
      ctx.fillText(`BRG ${bearingDeg.toFixed(1).padStart(5, "0")}°`, r + 12, -4);
      ctx.fillStyle = CONFIG.PALETTE.textMuted;
      ctx.fillText(`RNG ${String(dist).padStart(4, "0")}m`, r + 12, 11);
    }

    ctx.restore();
  }

  function drawAtmosphereOverlays() {
    const { width, height, centerX, centerY, minDim } = viewport;

    ctx.fillStyle = CONFIG.PALETTE.scanline;
    for (let y = 0; y < height; y += CONFIG.ATMOSPHERE.SCANLINE_STEP) {
      ctx.fillRect(0, y, width, 1);
    }

    const vig = ctx.createRadialGradient(
      centerX,
      centerY,
      minDim * 0.32,
      centerX,
      centerY,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, CONFIG.PALETTE.vignetteEdge);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    const flicker =
      Math.sin(state.elapsed * 37.3) *
      Math.sin(state.elapsed * 13.7) *
      CONFIG.ATMOSPHERE.FLICKER_STRENGTH;
    if (flicker > 0.015) {
      ctx.fillStyle = `rgba(78, 225, 184, ${(flicker * 0.25).toFixed(4)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function registerAndDrawButton(id, label, x, y, w, h, onClick, accent = CONFIG.PALETTE.isotope) {
    input.buttons.push({ id, x, y, w, h, onClick });
    const isHovered = input.hoveredButtonId === id;

    ctx.save();
    ctx.fillStyle = isHovered ? CONFIG.PALETTE.buttonHover : "rgba(8, 16, 22, 0.85)";
    ctx.strokeStyle = isHovered ? accent : CONFIG.PALETTE.panelBorder;
    ctx.lineWidth = isHovered ? 1.8 : 1.1;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.font = 'bold 13px "Consolas", "Courier New", monospace';
    ctx.fillStyle = isHovered ? accent : CONFIG.PALETTE.textPrimary;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  function drawStateOverlay() {
    input.buttons = [];
    if (state.mode === GAME_STATES.PLAYING) return;

    const { width, height, centerX, centerY } = viewport;
    const panelW = Math.min(520, width - 48);
    const panelH = state.mode === GAME_STATES.LEVEL_SELECT ? 420 : 270;
    const px = centerX - panelW / 2;
    const py = centerY - panelH / 2;
    const level = getCurrentLevel();

    ctx.save();
    ctx.fillStyle = "rgba(2, 4, 7, 0.58)";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = CONFIG.PALETTE.panelBg;
    ctx.strokeStyle = CONFIG.PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, py, panelW, panelH);
    ctx.strokeRect(px, py, panelW, panelH);

    ctx.textAlign = "center";
    const btnW = Math.min(260, panelW - 80);
    const btnH = 40;
    const bx = centerX - btnW / 2;

    if (state.mode === GAME_STATES.MAIN_MENU) {
      const bloodPrimary = "#d12c38";
      const bloodGlow = "rgba(180, 18, 32, 0.32)";
      const bloodDark = "rgba(42, 6, 10, 0.88)";
      const easeT = 1 - Math.pow(1 - state.menuTransition, 3);
      const slideY = (1 - easeT) * 18;
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.1);

      // Re-paint dark blood-tinted backdrop behind the main menu
      ctx.restore();
      ctx.save();
      const backdropGrad = ctx.createRadialGradient(
        centerX,
        centerY - 40,
        24,
        centerX,
        centerY,
        Math.max(width, height) * 0.72
      );
      backdropGrad.addColorStop(0, "rgba(74, 8, 14, 0.42)");
      backdropGrad.addColorStop(0.55, "rgba(10, 4, 6, 0.68)");
      backdropGrad.addColorStop(1, "rgba(2, 2, 4, 0.88)");
      ctx.fillStyle = backdropGrad;
      ctx.fillRect(0, 0, width, height);

      const mPanelW = Math.min(540, width - 48);
      const mPanelH = state.menuSubView === "ROOT" ? 416 : 330;
      const mx = centerX - mPanelW / 2;
      const my = centerY - mPanelH / 2 + slideY;

      ctx.globalAlpha = easeT;

      // Obsidian crimson panel
      ctx.fillStyle = "rgba(8, 4, 6, 0.9)";
      ctx.strokeStyle = "rgba(209, 44, 56, 0.48)";
      ctx.lineWidth = 1.6;
      ctx.fillRect(mx, my, mPanelW, mPanelH);
      ctx.strokeRect(mx, my, mPanelW, mPanelH);

      // Corner blood accents
      ctx.fillStyle = bloodPrimary;
      ctx.fillRect(mx, my, 24, 3);
      ctx.fillRect(mx + mPanelW - 24, my, 24, 3);
      ctx.fillRect(mx, my + mPanelH - 3, 24, 3);
      ctx.fillRect(mx + mPanelW - 24, my + mPanelH - 3, 24, 3);

      // Subtle animated blood drip accents along top edge
      const drips = [0.16, 0.34, 0.71, 0.86];
      for (let i = 0; i < drips.length; i++) {
        const dx = mx + mPanelW * drips[i];
        const dh = 10 + (i % 2 === 0 ? 14 : 6) + Math.sin(state.elapsed * 0.9 + i * 2) * 3;
        ctx.fillStyle = "rgba(165, 18, 28, 0.72)";
        ctx.fillRect(dx, my, 2.5, dh);
        ctx.beginPath();
        ctx.arc(dx + 1.25, my + dh, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Emblem & Game Title
      const titleY = my + 58;
      ctx.textAlign = "center";
      ctx.strokeStyle = `rgba(209, 44, 56, ${(0.35 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(centerX, titleY - 26, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(centerX - 18, titleY - 26);
      ctx.lineTo(centerX + 18, titleY - 26);
      ctx.moveTo(centerX, titleY - 44);
      ctx.lineTo(centerX, titleY - 8);
      ctx.stroke();

      // Faint chromatic shadow for horror atmosphere
      ctx.font = 'bold 26px "Consolas", "Courier New", monospace';
      ctx.fillStyle = bloodGlow;
      ctx.fillText(CONFIG.TITLE, centerX + Math.sin(state.elapsed * 19) * 1.2, titleY + 12);
      ctx.fillStyle = "#f2e6e6";
      ctx.fillText(CONFIG.TITLE, centerX, titleY + 12);

      ctx.font = '11px "Consolas", "Courier New", monospace';
      ctx.fillStyle = bloodPrimary;
      ctx.fillText("CONTAINMENT BREACH  //  CALIBRATE OR PERISH", centerX, titleY + 34);

      const mBtnW = Math.min(310, mPanelW - 84);
      const mBtnH = 40;
      const mBtnX = centerX - mBtnW / 2;

      const drawHorrorButton = (id, label, y, idx, onClick) => {
        input.buttons.push({ id, x: mBtnX, y, w: mBtnW, h: mBtnH, onClick });
        const isActive =
          input.hoveredButtonId === id ||
          (state.menuSubView === "ROOT" && state.menuFocusIndex === idx);

        ctx.save();
        ctx.fillStyle = isActive ? bloodDark : "rgba(18, 10, 12, 0.8)";
        ctx.strokeStyle = isActive ? bloodPrimary : "rgba(160, 48, 56, 0.34)";
        ctx.lineWidth = isActive ? 1.8 : 1;
        ctx.fillRect(mBtnX, y, mBtnW, mBtnH);
        ctx.strokeRect(mBtnX, y, mBtnW, mBtnH);

        if (isActive) {
          ctx.fillStyle = bloodPrimary;
          ctx.fillRect(mBtnX, y, 5, mBtnH);
        }

        ctx.font = 'bold 13px "Consolas", "Courier New", monospace';
        ctx.fillStyle = isActive ? "#ff5c67" : "#dfd2d2";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isActive ? `◆  ${label}  ◆` : label, centerX, y + mBtnH / 2 + 1);
        ctx.restore();
      };

      if (state.menuSubView === "ROOT") {
        const items = [
          { id: "mm-play", label: "PLAY", action: () => startLevel(0) },
          {
            id: "mm-levels",
            label: "LEVEL SELECTION",
            action: () => setGameState(GAME_STATES.LEVEL_SELECT),
          },
          {
            id: "mm-controls",
            label: "CONTROLS GUIDE",
            action: () => {
              state.menuSubView = "CONTROLS";
              state.menuFocusIndex = 0;
              state.menuTransition = 0;
            },
          },
          {
            id: "mm-audio",
            label: "AUDIO SETTINGS",
            action: () => {
              state.menuSubView = "AUDIO";
              state.menuFocusIndex = 0;
              state.menuTransition = 0;
            },
          },
          {
            id: "mm-exit",
            label: "EXIT",
            action: () => {
              state.menuSubView = "EXIT";
              state.menuFocusIndex = 0;
              state.menuTransition = 0;
            },
          },
        ];

        items.forEach((item, idx) => {
          drawHorrorButton(item.id, item.label, my + 122 + idx * 52, idx, item.action);
        });
      } else if (state.menuSubView === "CONTROLS") {
        ctx.font = 'bold 14px "Consolas", "Courier New", monospace';
        ctx.fillStyle = "#f2e6e6";
        ctx.fillText("CONTROLS GUIDE", centerX, my + 124);

        const lines = [
          "WASD / ARROWS  —  MOVE SEXTANT CORE",
          "SHIFT          —  EMERGENCY DASH (HIGH DRAIN)",
          "MOUSE / CLICK  —  AIM & EMIT ISOTOPE PING",
          "SPACE          —  CENTER PING",
          "ESC / P        —  PAUSE FACILITY",
          "G              —  TOGGLE TELEMETRY GRID",
        ];
        ctx.font = '12px "Consolas", "Courier New", monospace';
        ctx.fillStyle = "#cbb8b8";
        lines.forEach((line, i) => {
          ctx.fillText(line, centerX, my + 156 + i * 21);
        });

        drawHorrorButton("mm-ctrl-back", "RETURN TO MENU", my + mPanelH - 58, 0, () => {
          state.menuSubView = "ROOT";
          state.menuFocusIndex = 2;
          state.menuTransition = 0;
        });
      } else if (state.menuSubView === "AUDIO") {
        ctx.font = 'bold 14px "Consolas", "Courier New", monospace';
        ctx.fillStyle = "#f2e6e6";
        ctx.fillText("AUDIO SETTINGS", centerX, my + 124);

        const volPct = Math.round(state.audio.masterVolume * 100);
        const audioState = state.audio.muted ? "MUTED" : `${volPct}%`;
        ctx.font = '12px "Consolas", "Courier New", monospace';
        ctx.fillStyle = state.audio.muted ? bloodPrimary : CONFIG.PALETTE.isotope;
        ctx.fillText(`MASTER OUTPUT: ${audioState}`, centerX, my + 156);

        drawHorrorButton(
          "mm-audio-mute",
          state.audio.muted ? "UNMUTE AUDIO" : "MUTE AUDIO",
          my + 178,
          0,
          () => {
            state.audio.muted = !state.audio.muted;
          }
        );
        drawHorrorButton("mm-audio-cycle", "CYCLE VOLUME (25/50/75/100%)", my + 226, 1, () => {
          const steps = [0.25, 0.5, 0.75, 1.0];
          const curIdx = steps.findIndex((v) => Math.abs(v - state.audio.masterVolume) < 0.05);
          state.audio.masterVolume = steps[(curIdx + 1) % steps.length];
          state.audio.muted = false;
        });
        drawHorrorButton("mm-audio-back", "RETURN TO MENU", my + mPanelH - 54, 2, () => {
          state.menuSubView = "ROOT";
          state.menuFocusIndex = 3;
          state.menuTransition = 0;
        });
      } else if (state.menuSubView === "EXIT") {
        ctx.font = 'bold 16px "Consolas", "Courier New", monospace';
        ctx.fillStyle = bloodPrimary;
        ctx.fillText("TERMINATE CALIBRATION?", centerX, my + 148);

        ctx.font = '12px "Consolas", "Courier New", monospace';
        ctx.fillStyle = "#cbb8b8";
        ctx.fillText("Close the browser tab to exit the facility.", centerX, my + 180);

        drawHorrorButton("mm-exit-return", "RETURN TO MENU", my + 228, 0, () => {
          state.menuSubView = "ROOT";
          state.menuFocusIndex = 4;
          state.menuTransition = 0;
        });
      }
    } else if (state.mode === GAME_STATES.LEVEL_SELECT) {
      ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textPrimary;
      ctx.fillText("SELECT CALIBRATION SECTOR", centerX, py + 44);

      LEVELS.forEach((lvl, idx) => {
        const isUnlocked = lvl.id <= state.unlockedLevel;
        const ly = py + 66 + idx * 54;
        const label = isUnlocked
          ? `[${lvl.id}] ${lvl.code} // ${lvl.name.toUpperCase()}  (${lvl.beaconsRequired} BCN)`
          : `[${lvl.id}] ${lvl.code} // LOCKED`;
        registerAndDrawButton(
          `level-${lvl.id}`,
          label,
          centerX - (panelW - 72) / 2,
          ly,
          panelW - 72,
          42,
          () => {
            if (isUnlocked) startLevel(idx);
          },
          isUnlocked ? CONFIG.PALETTE.isotope : CONFIG.PALETTE.textMuted
        );
      });

      registerAndDrawButton("select-back", "BACK TO MENU", bx, py + panelH - 58, btnW, 38, () =>
        setGameState(GAME_STATES.MAIN_MENU)
      );
    } else if (state.mode === GAME_STATES.PAUSED) {
      ctx.font = 'bold 20px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.amber;
      ctx.fillText("SYSTEM PAUSED", centerX, py + 48);

      ctx.font = '12px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textMuted;
      ctx.fillText(`${level.code} // ${level.name.toUpperCase()}`, centerX, py + 72);

      registerAndDrawButton("pause-resume", "RESUME", bx, py + 100, btnW, 36, () =>
        setGameState(GAME_STATES.PLAYING)
      );
      registerAndDrawButton("pause-restart", "RESTART SECTOR", bx, py + 146, btnW, 36, () =>
        startLevel(state.selectedLevelIndex)
      );
      registerAndDrawButton("pause-levels", "LEVEL SELECTION", bx, py + 192, btnW, 36, () =>
        setGameState(GAME_STATES.LEVEL_SELECT)
      );
    } else if (state.mode === GAME_STATES.LEVEL_COMPLETED) {
      ctx.font = 'bold 20px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.isotope;
      ctx.fillText("LEVEL COMPLETED", centerX, py + 52);

      ctx.font = '12px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textPrimary;
      ctx.fillText(
        `${level.code} // ${state.beaconsCollected}/${level.beaconsRequired} BEACONS  |  ${state.sectorTime.toFixed(1)}s  |  SCORE ${state.score}`,
        centerX,
        py + 82
      );

      registerAndDrawButton("comp-greet", "CONTINUE TO LOG", bx, py + 114, btnW, 38, () =>
        setGameState(GAME_STATES.LEVEL_END_GREETINGS)
      );
      registerAndDrawButton("comp-replay", "REPLAY SECTOR", bx, py + 162, btnW, 36, () =>
        startLevel(state.selectedLevelIndex)
      );
      registerAndDrawButton("comp-levels", "LEVEL SELECTION", bx, py + 206, btnW, 36, () =>
        setGameState(GAME_STATES.LEVEL_SELECT)
      );
    } else if (state.mode === GAME_STATES.LEVEL_END_GREETINGS) {
      ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.isotope;
      ctx.fillText("TRANSMISSION // SECTOR CLEARED", centerX, py + 48);

      ctx.font = '12px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textPrimary;
      ctx.fillText(level.greeting, centerX, py + 86);

      const nextIdx = (state.selectedLevelIndex + 1) % LEVELS.length;
      const nextLabel =
        state.selectedLevelIndex + 1 < LEVELS.length ? "NEXT SECTOR" : "RESTART FROM SECTOR 1";

      registerAndDrawButton("greet-next", nextLabel, bx, py + 122, btnW, 38, () =>
        startLevel(nextIdx)
      );
      registerAndDrawButton("greet-levels", "LEVEL SELECTION", bx, py + 170, btnW, 36, () =>
        setGameState(GAME_STATES.LEVEL_SELECT)
      );
      registerAndDrawButton("greet-menu", "MAIN MENU", bx, py + 214, btnW, 36, () =>
        setGameState(GAME_STATES.MAIN_MENU)
      );
    } else if (state.mode === GAME_STATES.GAME_OVER) {
      ctx.font = 'bold 22px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.danger;
      ctx.fillText("SIGNAL LOST // GAME OVER", centerX, py + 52);

      ctx.font = '12px "Consolas", "Courier New", monospace';
      ctx.fillStyle = CONFIG.PALETTE.textMuted;
      ctx.fillText(
        `BATTERY DEPLETED IN ${level.code} (${state.beaconsCollected}/${level.beaconsRequired} BCN)`,
        centerX,
        py + 82
      );

      registerAndDrawButton(
        "over-retry",
        "RETRY SECTOR",
        bx,
        py + 114,
        btnW,
        38,
        () => startLevel(state.selectedLevelIndex),
        CONFIG.PALETTE.danger
      );
      registerAndDrawButton("over-levels", "LEVEL SELECTION", bx, py + 162, btnW, 36, () =>
        setGameState(GAME_STATES.LEVEL_SELECT)
      );
      registerAndDrawButton("over-menu", "MAIN MENU", bx, py + 206, btnW, 36, () =>
        setGameState(GAME_STATES.MAIN_MENU)
      );
    }

    ctx.restore();
  }

  function drawHUD() {
    const { width, height } = viewport;
    const pad = 24;
    const level = getCurrentLevel();

    ctx.save();

    // Top-left title block
    ctx.font = 'bold 16px "Consolas", "Courier New", monospace';
    ctx.fillStyle = CONFIG.PALETTE.textPrimary;
    ctx.fillText(CONFIG.TITLE, pad, pad + 14);

    ctx.font = '11px "Consolas", "Courier New", monospace';
    ctx.fillStyle = CONFIG.PALETTE.isotope;
    ctx.fillText(`STATE: ${state.mode}  |  ${level.code}`, pad, pad + 32);

    // Top-right status block
    ctx.textAlign = "right";
    ctx.fillStyle = CONFIG.PALETTE.textMuted;
    ctx.fillText(`SYS: ONLINE // ${CONFIG.VERSION}`, width - pad, pad + 14);
    ctx.fillText(
      `FPS: ${String(state.fps).padStart(2, "0")}  |  GRID: ${state.showGrid ? "ON" : "OFF"}`,
      width - pad,
      pad + 32
    );

    // Active gameplay telemetry bar (battery + beacons)
    if (state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED) {
      const barW = 190;
      const barH = 10;
      const bx = pad;
      const by = pad + 48;
      const pct = state.battery / CONFIG.GAMEPLAY.BATTERY_CAPACITY;

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(8, 16, 22, 0.85)";
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle =
        pct < 0.25 ? CONFIG.PALETTE.danger : state.isDashing ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope;
      ctx.fillRect(bx, by, barW * pct, barH);
      ctx.strokeStyle = CONFIG.PALETTE.panelBorder;
      ctx.strokeRect(bx, by, barW, barH);

      ctx.fillStyle = CONFIG.PALETTE.textPrimary;
      ctx.fillText(
        `BAT ${Math.ceil(state.battery)}%  |  BCN ${state.beaconsCollected}/${level.beaconsRequired}`,
        bx,
        by + 26
      );

      // Sextant alignment telemetry readout
      ctx.fillStyle = state.sextant.locked ? CONFIG.PALETTE.isotope : CONFIG.PALETTE.textMuted;
      ctx.fillText(
        `SXT ${state.sextant.angleDeg.toFixed(1).padStart(5, "0")}°  |  TGT ${state.sextant.targetDeg.toFixed(1).padStart(5, "0")}°  |  ALIGN ${state.sextant.accuracy}%${state.sextant.locked ? " [LOCK]" : ""}`,
        bx,
        by + 68
      );

      // Dash status readout
      const dashStatus = state.isDashing
        ? "DASH: ACTIVE"
        : state.dash.cooldownTimer > 0
          ? `DASH: CD ${state.dash.cooldownTimer.toFixed(1)}s`
          : state.batteryAux < CONFIG.GAMEPLAY.DASH.ENERGY_COST
            ? "DASH: LOW AUX"
            : "DASH: READY";
      ctx.fillStyle = state.isDashing
        ? CONFIG.PALETTE.amber
        : state.dash.cooldownTimer > 0 || state.batteryAux < CONFIG.GAMEPLAY.DASH.ENERGY_COST
          ? CONFIG.PALETTE.textMuted
          : CONFIG.PALETTE.isotope;
      ctx.fillText(dashStatus, bx, by + 84);

      // Contextual tutorial prompt for Sector 1
      if (level.id === 1 && state.mode === GAME_STATES.PLAYING) {
        const hint =
          state.sectorTime < 7
            ? "TUTORIAL: MOVE WITH WASD/ARROWS  |  ROTATE SEXTANT WITH Q/E"
            : state.sectorTime < 14
              ? "TUTORIAL: ALIGN M1 (45°) / M2 (210°) TO UNLOCK SAFE LANES"
              : "TUTORIAL: PRESS SHIFT TO DASH (AUX CELL) & COLLECT BEACONS";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(78, 225, 184, 0.85)";
        ctx.fillText(hint, width / 2, pad + 18);
        ctx.textAlign = "left";
      }
    }

    // Bottom-left control hints
    ctx.textAlign = "left";
    ctx.fillStyle = CONFIG.PALETTE.textMuted;
    ctx.fillText(
      "WASD/ARROWS: MOVE  |  SHIFT: DASH  |  CLICK/SPACE: PING  |  ESC/P: PAUSE  |  G: GRID",
      pad,
      height - pad
    );

    // Bottom-right input state indicator
    ctx.textAlign = "right";
    const activeKeys = input.keys.size > 0 ? Array.from(input.keys).join("+") : "IDLE";
    ctx.fillStyle =
      input.keys.size > 0 || input.mouse.isDown
        ? CONFIG.PALETTE.isotope
        : CONFIG.PALETTE.textMuted;
    ctx.fillText(`INPUT: ${activeKeys}`, width - pad, height - pad);

    // Optional diagnostics overlay (Shift + D)
    if (state.showDiagnostics) {
      ctx.textAlign = "left";
      ctx.fillStyle = CONFIG.PALETTE.amber;
      const diagY = pad + 98;
      ctx.fillText(`DIAG // VIEWPORT: ${width}x${height} @ ${viewport.dpr}x DPR`, pad, diagY);
      ctx.fillText(
        `DIAG // OFFSET: (${state.calibrationOffset.x.toFixed(1)}, ${state.calibrationOffset.y.toFixed(1)})`,
        pad,
        diagY + 16
      );
      ctx.fillText(
        `DIAG // PINGS: ${state.pings.length}/${CONFIG.SEXTANT.MAX_PINGS}  |  TRAIL: ${state.trailParticles.length}`,
        pad,
        diagY + 32
      );
    }

    ctx.restore();
  }

  function drawCyclotronFacility() {
    const { width, height, centerX, centerY, minDim } = viewport;
    const outerR = minDim * 0.44;
    const innerR = minDim * 0.34;
    const midR = (outerR + innerR) * 0.5;
    const ringThickness = outerR - innerR;
    const t = state.elapsed;

    ctx.save();

    // 1. Structural diagonal trusses behind the containment ring
    ctx.strokeStyle = "rgba(18, 34, 46, 0.55)";
    ctx.lineWidth = 6;
    const trussAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (let i = 0; i < trussAngles.length; i++) {
      const a = trussAngles[i];
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(a) * innerR, centerY + Math.sin(a) * innerR);
      ctx.lineTo(
        centerX + Math.cos(a) * Math.max(width, height) * 0.8,
        centerY + Math.sin(a) * Math.max(width, height) * 0.8
      );
      ctx.stroke();
    }

    // 2. Electrical conduits radiating from the corners with animated cyan pulses
    const conduitAnchors = [
      { x: 0, y: height * 0.22 },
      { x: 0, y: height * 0.78 },
      { x: width, y: height * 0.22 },
      { x: width, y: height * 0.78 },
    ];
    for (let i = 0; i < conduitAnchors.length; i++) {
      const anchor = conduitAnchors[i];
      const angle = Math.atan2(anchor.y - centerY, anchor.x - centerX);
      const tx = centerX + Math.cos(angle) * outerR;
      const ty = centerY + Math.sin(angle) * outerR;
      const midX = (anchor.x + tx) * 0.5;

      // Armored outer cable casing
      ctx.strokeStyle = "#0e1924";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(midX, anchor.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Inner metallic highlight
      ctx.strokeStyle = "rgba(44, 72, 92, 0.55)";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Animated cold-cyan energy line
      ctx.save();
      ctx.strokeStyle = "rgba(78, 225, 184, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([16, 44]);
      ctx.lineDashOffset = -t * 58 + i * 24;
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(midX, anchor.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Large circular containment base shadow & dark metallic ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, outerR + 10, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.68)";
    ctx.lineWidth = 22;
    ctx.stroke();

    const metalGrad = ctx.createRadialGradient(
      centerX,
      centerY,
      innerR,
      centerX,
      centerY,
      outerR
    );
    metalGrad.addColorStop(0, "#0b141e");
    metalGrad.addColorStop(0.5, "#152331");
    metalGrad.addColorStop(1, "#0a1119");

    ctx.beginPath();
    ctx.arc(centerX, centerY, midR, 0, Math.PI * 2);
    ctx.strokeStyle = metalGrad;
    ctx.lineWidth = ringThickness;
    ctx.stroke();

    // 4. Segmented metallic structure (12 bulkhead plates with rivets & seams)
    const segments = 12;
    const segStep = (Math.PI * 2) / segments;
    for (let i = 0; i < segments; i++) {
      const a0 = i * segStep + 0.035;
      const a1 = (i + 1) * segStep - 0.035;
      const midA = (a0 + a1) * 0.5;

      // Plate bevel arc
      ctx.beginPath();
      ctx.arc(centerX, centerY, midR, a0, a1);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(38, 58, 76, 0.42)" : "rgba(18, 30, 42, 0.45)";
      ctx.lineWidth = ringThickness * 0.72;
      ctx.stroke();

      // Inner cyan cold-illumination seam
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerR + 3, a0 + 0.04, a1 - 0.04);
      ctx.strokeStyle = "rgba(78, 225, 184, 0.28)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Seam divider line
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(i * segStep) * innerR, centerY + Math.sin(i * segStep) * innerR);
      ctx.lineTo(centerX + Math.cos(i * segStep) * outerR, centerY + Math.sin(i * segStep) * outerR);
      ctx.strokeStyle = "rgba(2, 5, 8, 0.85)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Rivets on each plate corner
      const rivetR = midR;
      const rAngles = [a0 + 0.05, a1 - 0.05];
      ctx.fillStyle = "rgba(140, 175, 190, 0.35)";
      for (let r = 0; r < rAngles.length; r++) {
        ctx.beginPath();
        ctx.arc(
          centerX + Math.cos(rAngles[r]) * rivetR,
          centerY + Math.sin(rAngles[r]) * rivetR,
          2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // 5. Industrial machinery: radial magnet coil blocks on every 3rd segment
      if (i % 3 === 0) {
        ctx.save();
        ctx.translate(centerX + Math.cos(midA) * outerR, centerY + Math.sin(midA) * outerR);
        ctx.rotate(midA);
        ctx.fillStyle = "#101b26";
        ctx.strokeStyle = "rgba(78, 225, 184, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.fillRect(-10, -22, 26, 44);
        ctx.strokeRect(-10, -22, 26, 44);

        // Cooling fins
        ctx.strokeStyle = "rgba(5, 10, 14, 0.9)";
        ctx.lineWidth = 2;
        for (let fy = -14; fy <= 14; fy += 7) {
          ctx.beginPath();
          ctx.moveTo(-6, fy);
          ctx.lineTo(12, fy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Warning lights (alternating pulsing red & amber strobes)
      if (i % 2 === 0) {
        const isRed = i % 4 === 0;
        const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(t * (isRed ? 2.8 : 1.7) + i * 1.1));
        const lx = centerX + Math.cos(midA) * (outerR - 6);
        const ly = centerY + Math.sin(midA) * (outerR - 6);

        const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 16);
        glow.addColorStop(
          0,
          isRed
            ? `rgba(224, 90, 90, ${(0.55 * pulse).toFixed(3)})`
            : `rgba(217, 119, 69, ${(0.5 * pulse).toFixed(3)})`
        );
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isRed
          ? `rgba(255, 118, 118, ${(0.45 + 0.55 * pulse).toFixed(3)})`
          : `rgba(245, 158, 92, ${(0.45 + 0.55 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. Outer and inner crisp metallic rims
    ctx.strokeStyle = "rgba(78, 120, 145, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(78, 225, 184, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // 8. Corner mechanical panels (only drawn cleanly when viewport is wide enough)
    if (width >= 760 && height >= 480) {
      const panelW = 104;
      const panelH = 44;
      const panels = [
        { x: 24, y: 122, label: "MAG-01" },
        { x: width - panelW - 24, y: 122, label: "MAG-02" },
        { x: 24, y: height - panelH - 58, label: "CRY-03" },
        { x: width - panelW - 24, y: height - panelH - 58, label: "CRY-04" },
      ];
      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        ctx.fillStyle = "rgba(9, 16, 24, 0.72)";
        ctx.strokeStyle = "rgba(62, 96, 118, 0.36)";
        ctx.lineWidth = 1;
        ctx.fillRect(p.x, p.y, panelW, panelH);
        ctx.strokeRect(p.x, p.y, panelW, panelH);

        // Louver vents
        ctx.fillStyle = "rgba(2, 5, 8, 0.8)";
        for (let v = 0; v < 4; v++) {
          ctx.fillRect(p.x + 10, p.y + 20 + v * 5, 42, 2);
        }

        // Indicator LED
        const ledOn = Math.sin(t * 2.2 + i * 1.9) > 0;
        ctx.fillStyle = ledOn ? CONFIG.PALETTE.isotope : CONFIG.PALETTE.amber;
        ctx.beginPath();
        ctx.arc(p.x + panelW - 14, p.y + 14, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '10px "Consolas", "Courier New", monospace';
        ctx.fillStyle = "rgba(140, 175, 190, 0.55)";
        ctx.fillText(p.label, p.x + 10, p.y + 14);
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // PHASE 5: REUSABLE GAMEPLAY OBJECTS
  // Each object encapsulates position, rotation, dimensions, movement,
  // interaction state, and separate update(dt) / render(ctx) methods.
  // =========================================================================

  class SextantRig {
    constructor() {
      this.x = viewport.centerX;
      this.y = viewport.centerY;
      this.vx = 0;
      this.vy = 0;
      this.rotation = 0;
      this.radius = CONFIG.GAMEPLAY.PLAYER_RADIUS;
      this.isDashing = false;
      this.invulnTimer = 0;
    }

    update(dt) {
      this.x = viewport.centerX + state.calibrationOffset.x;
      this.y = viewport.centerY + state.calibrationOffset.y;
      this.vx = state.calibrationOffset.vx;
      this.vy = state.calibrationOffset.vy;
      this.rotation = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x);
      this.isDashing = state.isDashing;
      this.invulnTimer = state.hitInvulnTimer;
    }

    render(ctx) {
      if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) return;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      // Subtle directional prow representing the half-life sextant rig body
      ctx.strokeStyle = this.isDashing ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(this.radius + 6, 0);
      ctx.lineTo(-this.radius * 0.7, -this.radius * 0.55);
      ctx.lineTo(-this.radius * 0.35, 0);
      ctx.lineTo(-this.radius * 0.7, this.radius * 0.55);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }
  }

  class HorizonMirror {
    constructor(angleOffset, radiusFactor, targetAngleDeg, label) {
      this.angleOffset = angleOffset;
      this.radiusFactor = radiusFactor;
      this.targetAngleDeg = targetAngleDeg;
      this.currentAngleDeg = 0;
      this.angleDiff = 180;
      this.safeToleranceDeg = 18;
      this.partialToleranceDeg = 42;
      this.status = "INCORRECT";
      this.label = label || "M";
      this.x = viewport.centerX;
      this.y = viewport.centerY;
      this.rotation = angleOffset;
      this.width = 48;
      this.height = 9;
      this.aligned = false;
      this.pulse = 0;
    }

    update(dt) {
      const orbitR = viewport.minDim * this.radiusFactor;
      const angle = this.angleOffset + state.sextantAngle * 0.45;
      this.x = viewport.centerX + Math.cos(angle) * orbitR;
      this.y = viewport.centerY + Math.sin(angle) * orbitR;
      this.rotation = angle + Math.PI * 0.5;
      this.pulse += dt * 2.4;

      this.currentAngleDeg = (((state.sextantAngle * 180) / Math.PI) % 360 + 360) % 360;
      let diff = Math.abs(this.currentAngleDeg - this.targetAngleDeg);
      if (diff > 180) diff = 360 - diff;
      this.angleDiff = diff;

      if (diff <= this.safeToleranceDeg) {
        this.status = "CORRECT";
        this.aligned = true;
      } else if (diff <= this.partialToleranceDeg) {
        this.status = "PARTIAL";
        this.aligned = false;
      } else {
        this.status = "INCORRECT";
        this.aligned = false;
      }
    }

    render(ctx) {
      if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) return;
      const isOk = this.status === "CORRECT";
      const isPartial = this.status === "PARTIAL";
      const strokeColor = isOk
        ? CONFIG.PALETTE.isotope
        : isPartial
          ? CONFIG.PALETTE.amber
          : CONFIG.PALETTE.danger;
      const fillColor = isOk
        ? "rgba(78, 225, 184, 0.38)"
        : isPartial
          ? "rgba(217, 119, 69, 0.28)"
          : "rgba(224, 90, 90, 0.22)";

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isOk ? 2.2 : 1.4;
      if (isPartial) ctx.setLineDash([6, 4]);
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
      ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);
      ctx.setLineDash([]);

      // Specular glint line
      ctx.strokeStyle = `rgba(225, 255, 245, ${(0.25 + 0.25 * Math.sin(this.pulse)).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-this.width * 0.32, 0);
      ctx.lineTo(this.width * 0.32, 0);
      ctx.stroke();

      ctx.restore();

      // Alignment feedback tag
      ctx.save();
      ctx.font = '10px "Consolas", "Courier New", monospace';
      ctx.fillStyle = strokeColor;
      ctx.textAlign = "center";
      const tag = isOk
        ? `${this.label} OK [LOCK]`
        : isPartial
          ? `${this.label} ~${Math.round(this.angleDiff)}°`
          : `${this.label} ERR (${Math.round(this.targetAngleDeg)}°)`;
      ctx.fillText(tag, this.x, this.y - 18);
      ctx.restore();
    }
  }

  class ContainmentRing {
    constructor(radiusFactor, rotationSpeed, dashPattern) {
      this.radiusFactor = radiusFactor;
      this.rotation = 0;
      this.rotationSpeed = rotationSpeed;
      this.dashPattern = dashPattern;
      this.active = true;
    }

    update(dt) {
      this.rotation += this.rotationSpeed * dt;
    }

    render(ctx) {
      const r = viewport.minDim * this.radiusFactor;
      ctx.save();
      ctx.translate(viewport.centerX, viewport.centerY);
      ctx.rotate(this.rotation);
      ctx.strokeStyle = this.active ? "rgba(78, 225, 184, 0.14)" : "rgba(224, 90, 90, 0.16)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash(this.dashPattern);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  class SafeSeaLane {
    constructor(index) {
      this.index = index;
      this.label = `LANE-${String.fromCharCode(65 + index)}`;
      this.y = viewport.height * (0.3 + index * 0.4);
      this.height = 54;
      this.scrollOffset = 0;
      this.speed = 38 + index * 12;
      this.mirrorAligned = false;
      this.obstructed = false;
      this.obstructionCount = 0;
      this.safetyScore = 0;
      this.safe = false;
    }

    update(dt, mirror) {
      this.y = viewport.height * (0.3 + this.index * 0.4);
      this.scrollOffset = (this.scrollOffset + this.speed * dt) % 48;
      this.mirrorAligned = mirror ? mirror.status === "CORRECT" : true;

      let hits = 0;
      for (let i = 0; i < state.shoals.length; i++) {
        const s = state.shoals[i];
        if (Math.abs(s.y - this.y) <= this.height * 0.5 + s.radius) {
          hits += 1;
        }
      }
      for (let i = 0; i < state.hazardTrails.length; i++) {
        const hp = state.hazardTrails[i];
        if (Math.abs(hp.y - this.y) <= this.height * 0.5 + hp.radius) {
          hits += 0.5;
        }
      }
      this.obstructionCount = Math.ceil(hits);
      this.obstructed = hits > 0;
      this.safetyScore = Math.max(
        0,
        Math.round((this.mirrorAligned ? 100 : 35) - hits * 24)
      );
      this.safe = this.mirrorAligned && !this.obstructed;
    }

    render(ctx) {
      if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) return;
      const isOpen = this.safe;
      const isObstructed = this.mirrorAligned && this.obstructed;
      const bgColor = isOpen
        ? "rgba(78, 225, 184, 0.065)"
        : isObstructed
          ? "rgba(217, 119, 69, 0.05)"
          : "rgba(224, 90, 90, 0.035)";
      const lineColor = isOpen
        ? "rgba(78, 225, 184, 0.34)"
        : isObstructed
          ? "rgba(217, 119, 69, 0.34)"
          : "rgba(224, 90, 90, 0.18)";

      ctx.save();
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, this.y - this.height / 2, viewport.width, this.height);

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = isOpen ? 1.5 : 1;
      ctx.setLineDash(isOpen ? [14, 24] : [8, 20]);
      ctx.lineDashOffset = -this.scrollOffset;
      ctx.beginPath();
      ctx.moveTo(0, this.y);
      ctx.lineTo(viewport.width, this.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Route status preview label
      ctx.font = '10px "Consolas", "Courier New", monospace';
      ctx.fillStyle = isOpen
        ? CONFIG.PALETTE.isotope
        : isObstructed
          ? CONFIG.PALETTE.amber
          : CONFIG.PALETTE.danger;
      ctx.textAlign = "right";
      const statusText = isOpen
        ? `${this.label} // SAFE ${this.safetyScore}% [OPEN]`
        : isObstructed
          ? `${this.label} // OBSTRUCTED (${this.obstructionCount}) ${this.safetyScore}%`
          : `${this.label} // LOCKED (ALIGN M${this.index + 1})`;
      ctx.fillText(statusText, viewport.width - 24, this.y - this.height / 2 + 12);
      ctx.restore();
    }
  }

  class MovingShoal {
    constructor(data) {
      this.data = data;
      this.x = data.x;
      this.y = data.y;
      this.vx = data.vx;
      this.radius = data.radius;
      this.rotation = 0;
      this.threat = true;
    }

    update(dt) {
      this.x = this.data.x;
      this.y = this.data.y;
      this.vx = this.data.vx;
      this.rotation += dt * (this.vx >= 0 ? 1.4 : -1.4);
    }

    render(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.strokeStyle = "rgba(224, 90, 90, 0.36)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
    }
  }

  class DualBatteryGauge {
    constructor() {
      this.primary = 1;
      this.auxiliary = 1;
      this.width = 190;
      this.height = 6;
    }

    update() {
      this.primary = state.batteryPrimary / CONFIG.GAMEPLAY.BATTERY_CAPACITY;
      this.auxiliary = state.batteryAux / CONFIG.GAMEPLAY.AUX_BATTERY_CAPACITY;
    }

    render(ctx) {
      if (state.mode !== GAME_STATES.PLAYING && state.mode !== GAME_STATES.PAUSED) return;
      const x = 24;
      const y = 108;
      const priLow = this.primary < 0.25;
      const auxLow = this.auxiliary < 0.25;
      ctx.save();
      ctx.font = '10px "Consolas", "Courier New", monospace';
      ctx.fillStyle = priLow || auxLow ? CONFIG.PALETTE.danger : CONFIG.PALETTE.textMuted;
      ctx.textAlign = "left";
      ctx.fillText(
        `PRI ${Math.ceil(this.primary * 100)}%${priLow ? " [LOW]" : ""}  |  AUX ${Math.ceil(this.auxiliary * 100)}%${auxLow ? " [LOW]" : ""}`,
        x,
        y - 4
      );

      // Primary cell
      ctx.fillStyle = "rgba(8, 16, 22, 0.85)";
      ctx.fillRect(x, y, this.width * 0.48, this.height);
      ctx.fillStyle = this.primary < 0.35 ? CONFIG.PALETTE.danger : CONFIG.PALETTE.isotope;
      ctx.fillRect(x, y, this.width * 0.48 * this.primary, this.height);
      ctx.strokeStyle = CONFIG.PALETTE.panelBorder;
      ctx.strokeRect(x, y, this.width * 0.48, this.height);

      // Auxiliary cell
      const ax = x + this.width * 0.52;
      ctx.fillStyle = "rgba(8, 16, 22, 0.85)";
      ctx.fillRect(ax, y, this.width * 0.48, this.height);
      ctx.fillStyle = this.auxiliary < 0.2 ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope;
      ctx.fillRect(ax, y, this.width * 0.48 * this.auxiliary, this.height);
      ctx.strokeStyle = CONFIG.PALETTE.panelBorder;
      ctx.strokeRect(ax, y, this.width * 0.48, this.height);
      ctx.restore();
    }
  }

  class ParticleTrailPool {
    constructor() {
      this.maxCount = 90;
    }

    update() {
      // Driven by state.trailParticles lifecycle in updateAtmosphere
    }

    render(ctx) {
      drawTrailParticles();
    }
  }

  const gameObjects = {
    rig: new SextantRig(),
    mirrors: [
      new HorizonMirror(0, 0.24, 45, "M1"),
      new HorizonMirror(Math.PI, 0.24, 210, "M2"),
    ],
    rings: [
      new ContainmentRing(0.39, 0.06, [18, 22]),
      new ContainmentRing(0.49, -0.04, [6, 18]),
    ],
    seaLanes: [new SafeSeaLane(0), new SafeSeaLane(1)],
    shoalWrappers: [],
    dualBattery: new DualBatteryGauge(),
    trailPool: new ParticleTrailPool(),
  };

  function updateGameObjects(dt) {
    gameObjects.rig.update(dt);
    for (let i = 0; i < gameObjects.mirrors.length; i++) {
      gameObjects.mirrors[i].update(dt);
    }
    for (let i = 0; i < gameObjects.rings.length; i++) {
      gameObjects.rings[i].update(dt);
    }
    for (let i = 0; i < gameObjects.seaLanes.length; i++) {
      const mirror = gameObjects.mirrors[i];
      gameObjects.seaLanes[i].update(dt, mirror);
    }
    if (gameObjects.shoalWrappers.length !== state.shoals.length) {
      gameObjects.shoalWrappers = state.shoals.map((s) => new MovingShoal(s));
    }
    for (let i = 0; i < gameObjects.shoalWrappers.length; i++) {
      gameObjects.shoalWrappers[i].update(dt);
    }
    gameObjects.dualBattery.update(dt);
    gameObjects.trailPool.update(dt);
  }

  function renderGameObjects() {
    for (let i = 0; i < gameObjects.seaLanes.length; i++) {
      gameObjects.seaLanes[i].render(ctx);
    }
    for (let i = 0; i < gameObjects.rings.length; i++) {
      gameObjects.rings[i].render(ctx);
    }
    for (let i = 0; i < gameObjects.mirrors.length; i++) {
      gameObjects.mirrors[i].render(ctx);
    }
    if (state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED) {
      for (let i = 0; i < gameObjects.shoalWrappers.length; i++) {
        gameObjects.shoalWrappers[i].render(ctx);
      }
    }
    gameObjects.rig.render(ctx);
    gameObjects.dualBattery.render(ctx);
  }

  function render() {
    ctx.save();
    if (state.shakeTime > 0) {
      const mag = state.shakeTime * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawBackground();
    drawStarsAndDust();
    drawCyclotronFacility();
    drawTelemetryGrid();
    renderGameObjects();
    drawEntities();
    drawTrailParticles();
    drawIsotopeSextant();
    drawPings();
    drawStateOverlay();
    drawReticle();
    drawAtmosphereOverlays();
    drawHUD();
    ctx.restore();
  }

  // =========================================================================
  // MAIN ANIMATION LOOP
  // =========================================================================
  function loop(timestamp) {
    if (state.lastFrameTime === 0) {
      state.lastFrameTime = timestamp;
    }

    const rawDt = (timestamp - state.lastFrameTime) / 1000;
    state.lastFrameTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.LOOP.MAX_DELTA_SEC);

    update(dt);
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }
    if (state.mode === GAME_STATES.PLAYING) {
      updateGameObjects(dt);
    }
    render();

    state.rafId = window.requestAnimationFrame(loop);
  }

  function init() {
    createParticles();
    resizeCanvas();
    bindInputEvents();
    state.rafId = window.requestAnimationFrame(loop);
  }

  init();
})();
