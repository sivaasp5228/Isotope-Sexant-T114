(() => {
  "use strict";

  // =========================================================================
  // GAME CONFIGURATION
  // Centralized tuning constants for display, atmosphere, controls, and UI.
  // =========================================================================
  const CONFIG = Object.freeze({
    TITLE: "G0743: ISOTOPE SEXTANT",
    SUBTITLE: "SECTOR 07 // DEEP DRIFT CALIBRATION",
    VERSION: "v0.1.0-foundation",

    LOOP: {
      MAX_DELTA_SEC: 0.05,
      FIXED_DPR_CAP: 2,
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
      textPrimary: "#d2e2dc",
      textMuted: "rgba(155, 182, 174, 0.56)",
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

    CONTROLS: {
      THRUST_SPEED: 220,
      DRAG: 0.9,
    },
  });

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
  // Clean keyboard & mouse tracking for gameplay and reticle interaction.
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
  };

  // =========================================================================
  // GAME STATE
  // =========================================================================
  const state = {
    elapsed: 0,
    lastFrameTime: 0,
    rafId: 0,
    fps: 60,
    fpsAccumulator: 0,
    fpsFrames: 0,
    showGrid: true,
    showDiagnostics: false,
    calibrationOffset: { x: 0, y: 0, vx: 0, vy: 0 },
    sextantAngle: 0,
    stars: [],
    dust: [],
    pings: [],
  };

  // =========================================================================
  // INITIALIZATION HELPERS
  // =========================================================================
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

  function spawnPing(x, y, isSecondary = false) {
    if (state.pings.length >= CONFIG.SEXTANT.MAX_PINGS) {
      state.pings.shift();
    }
    state.pings.push({
      x,
      y,
      age: 0,
      duration: CONFIG.SEXTANT.PING_DURATION,
      maxRadius: isSecondary ? CONFIG.SEXTANT.PING_MAX_RADIUS * 0.65 : CONFIG.SEXTANT.PING_MAX_RADIUS,
      color: isSecondary ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope,
    });
  }

  // =========================================================================
  // INPUT LISTENERS
  // =========================================================================
  function onKeyDown(event) {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      event.preventDefault();
    }

    input.keys.add(code);
    input.lastKey = code;

    if (!event.repeat) {
      if (code === "KeyG") {
        state.showGrid = !state.showGrid;
      } else if (code === "KeyD" && event.shiftKey) {
        state.showDiagnostics = !state.showDiagnostics;
      } else if (code === "Space") {
        const rx = viewport.centerX + state.calibrationOffset.x;
        const ry = viewport.centerY + state.calibrationOffset.y;
        spawnPing(rx, ry, false);
      } else if (code === "KeyR") {
        state.calibrationOffset.x = 0;
        state.calibrationOffset.y = 0;
        state.calibrationOffset.vx = 0;
        state.calibrationOffset.vy = 0;
      }
    }
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.normX = (input.mouse.x - viewport.centerX) / Math.max(1, viewport.centerX);
    input.mouse.normY = (input.mouse.y - viewport.centerY) / Math.max(1, viewport.centerY);
    input.mouse.inside = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.mouse.isDown = true;
    spawnPing(input.mouse.x, input.mouse.y, event.button === 2);
  }

  function onMouseUp() {
    input.mouse.isDown = false;
  }

  function onMouseLeave() {
    input.mouse.inside = false;
    input.mouse.isDown = false;
  }

  function onWheel(event) {
    input.mouse.wheelDelta = event.deltaY;
    state.sextantAngle += Math.sign(event.deltaY) * 0.08;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    input.keys.clear();
    input.mouse.isDown = false;
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("mouseleave", onMouseLeave);
    canvas.addEventListener("wheel", onWheel, { passive: true });
    canvas.addEventListener("contextmenu", onContextMenu);
  }

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  function update(dt) {
    state.elapsed += dt;
    state.sextantAngle += CONFIG.ATMOSPHERE.RING_ROTATION_BASE * dt;

    // FPS tracking
    state.fpsAccumulator += dt;
    state.fpsFrames += 1;
    if (state.fpsAccumulator >= 0.5) {
      state.fps = Math.round(state.fpsFrames / state.fpsAccumulator);
      state.fpsAccumulator = 0;
      state.fpsFrames = 0;
    }

    // Keyboard calibration drift (WASD / Arrow keys)
    let ax = 0;
    let ay = 0;
    if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) ay -= 1;
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) ay += 1;
    if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) ax -= 1;
    if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) ax += 1;

    if (ax !== 0 || ay !== 0) {
      const mag = Math.hypot(ax, ay);
      state.calibrationOffset.vx += (ax / mag) * CONFIG.CONTROLS.THRUST_SPEED * dt;
      state.calibrationOffset.vy += (ay / mag) * CONFIG.CONTROLS.THRUST_SPEED * dt;
    }

    const dragFactor = Math.pow(CONFIG.CONTROLS.DRAG, dt * 60);
    state.calibrationOffset.vx *= dragFactor;
    state.calibrationOffset.vy *= dragFactor;
    state.calibrationOffset.x += state.calibrationOffset.vx * dt;
    state.calibrationOffset.y += state.calibrationOffset.vy * dt;

    // Clamp calibration offset inside the viewport
    const maxOffsetX = viewport.centerX * 0.72;
    const maxOffsetY = viewport.centerY * 0.72;
    state.calibrationOffset.x = Math.max(-maxOffsetX, Math.min(maxOffsetX, state.calibrationOffset.x));
    state.calibrationOffset.y = Math.max(-maxOffsetY, Math.min(maxOffsetY, state.calibrationOffset.y));

    // Update drifting isotope dust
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

    // Update active sonar/isotope pings
    for (let i = state.pings.length - 1; i >= 0; i--) {
      const ping = state.pings[i];
      ping.age += dt;
      if (ping.age >= ping.duration) {
        state.pings.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // RENDERING
  // =========================================================================
  function drawBackground() {
    const { width, height, centerX, centerY, minDim } = viewport;
    const breath = 0.5 + 0.5 * Math.sin(state.elapsed * CONFIG.ATMOSPHERE.BREATH_SPEED);

    // Base deep-space radial gradient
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

    // Subtle atmospheric haze pockets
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

    // Primary axes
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

  function drawIsotopeSextant() {
    const cx = viewport.centerX + state.calibrationOffset.x;
    const cy = viewport.centerY + state.calibrationOffset.y;
    const baseR = viewport.minDim * 0.28;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.4);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer dashed calibration ring
    ctx.save();
    ctx.rotate(state.sextantAngle);
    ctx.strokeStyle = CONFIG.PALETTE.isotopeFaint;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Degree tick ring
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

    // Inner sextant arcs pointing toward cursor
    const pointerAngle = Math.atan2(input.mouse.y - cy, input.mouse.x - cx);
    ctx.save();
    ctx.rotate(pointerAngle);
    ctx.strokeStyle = `rgba(78, 225, 184, ${(0.22 + pulse * 0.14).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.62, -0.55, 0.55);
    ctx.stroke();

    ctx.strokeStyle = CONFIG.PALETTE.amberSoft;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.62, Math.PI - 0.35, Math.PI + 0.35);
    ctx.stroke();
    ctx.restore();

    // Subtle isotope core glow
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, baseR * 0.24);
    coreGrad.addColorStop(0, `rgba(78, 225, 184, ${(0.18 + pulse * 0.08).toFixed(3)})`);
    coreGrad.addColorStop(1, "rgba(78, 225, 184, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Core crosshair mark
    ctx.strokeStyle = CONFIG.PALETTE.isotope;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();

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
    const r = input.mouse.isDown ? CONFIG.SEXTANT.RETICLE_RADIUS - 5 : CONFIG.SEXTANT.RETICLE_RADIUS;

    // Sight line from sextant core to reticle
    ctx.save();
    ctx.strokeStyle = "rgba(78, 225, 184, 0.14)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.restore();

    // Reticle ring
    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = input.mouse.isDown ? CONFIG.PALETTE.amber : CONFIG.PALETTE.isotope;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Corner ticks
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

    // Bearing readout
    const dx = mx - cx;
    const dy = my - cy;
    const bearingDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const dist = Math.round(Math.hypot(dx, dy));

    ctx.font = '11px "Consolas", "Courier New", monospace';
    ctx.fillStyle = CONFIG.PALETTE.textPrimary;
    ctx.fillText(`BRG ${bearingDeg.toFixed(1).padStart(5, "0")}°`, r + 12, -4);
    ctx.fillStyle = CONFIG.PALETTE.textMuted;
    ctx.fillText(`RNG ${String(dist).padStart(4, "0")}m`, r + 12, 11);

    ctx.restore();
  }

  function drawAtmosphereOverlays() {
    const { width, height, centerX, centerY, minDim } = viewport;

    // Subtle scanlines
    ctx.fillStyle = CONFIG.PALETTE.scanline;
    for (let y = 0; y < height; y += CONFIG.ATMOSPHERE.SCANLINE_STEP) {
      ctx.fillRect(0, y, width, 1);
    }

    // Vignette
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

    // Occasional faint phosphor flicker
    const flicker =
      Math.sin(state.elapsed * 37.3) * Math.sin(state.elapsed * 13.7) * CONFIG.ATMOSPHERE.FLICKER_STRENGTH;
    if (flicker > 0.015) {
      ctx.fillStyle = `rgba(78, 225, 184, ${(flicker * 0.25).toFixed(4)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function drawHUD() {
    const { width, height } = viewport;
    const pad = 24;

    ctx.save();

    // Top-left title block
    ctx.font = 'bold 16px "Consolas", "Courier New", monospace';
    ctx.fillStyle = CONFIG.PALETTE.textPrimary;
    ctx.fillText(CONFIG.TITLE, pad, pad + 14);

    ctx.font = '11px "Consolas", "Courier New", monospace';
    ctx.fillStyle = CONFIG.PALETTE.isotope;
    ctx.fillText(CONFIG.SUBTITLE, pad, pad + 32);

    // Top-right status block
    ctx.textAlign = "right";
    ctx.fillStyle = CONFIG.PALETTE.textMuted;
    ctx.fillText(`SYS: ONLINE // ${CONFIG.VERSION}`, width - pad, pad + 14);
    ctx.fillText(`FPS: ${String(state.fps).padStart(2, "0")}  |  GRID: ${state.showGrid ? "ON" : "OFF"}`, width - pad, pad + 32);

    // Bottom-left control hints
    ctx.textAlign = "left";
    ctx.fillStyle = CONFIG.PALETTE.textMuted;
    ctx.fillText(
      "WASD/ARROWS: CALIBRATE  |  MOUSE: AIM  |  CLICK/SPACE: PING  |  G: GRID  |  R: RESET",
      pad,
      height - pad
    );

    // Bottom-right input state indicator
    ctx.textAlign = "right";
    const activeKeys = input.keys.size > 0 ? Array.from(input.keys).join("+") : "IDLE";
    ctx.fillStyle = input.keys.size > 0 || input.mouse.isDown ? CONFIG.PALETTE.isotope : CONFIG.PALETTE.textMuted;
    ctx.fillText(`INPUT: ${activeKeys}`, width - pad, height - pad);

    // Optional diagnostics overlay (Shift + D)
    if (state.showDiagnostics) {
      ctx.textAlign = "left";
      ctx.fillStyle = CONFIG.PALETTE.amber;
      const diagY = pad + 62;
      ctx.fillText(`DIAG // VIEWPORT: ${width}x${height} @ ${viewport.dpr}x DPR`, pad, diagY);
      ctx.fillText(
        `DIAG // OFFSET: (${state.calibrationOffset.x.toFixed(1)}, ${state.calibrationOffset.y.toFixed(1)})`,
        pad,
        diagY + 16
      );
      ctx.fillText(`DIAG // PINGS: ${state.pings.length}/${CONFIG.SEXTANT.MAX_PINGS}`, pad, diagY + 32);
    }

    ctx.restore();
  }

  function render() {
    drawBackground();
    drawStarsAndDust();
    drawTelemetryGrid();
    drawIsotopeSextant();
    drawPings();
    drawReticle();
    drawAtmosphereOverlays();
    drawHUD();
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
    render();

    state.rafId = window.requestAnimationFrame(loop);
  }

  function init() {
    createParticles();
    resizeCanvas();
    bindEvents();
    state.rafId = window.requestAnimationFrame(loop);
  }

  init();
})();
