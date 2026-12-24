(() => {
  const canvas = document.getElementById("jungleCanvas");
  const ctx = canvas.getContext("2d");

  const canopySlider = document.getElementById("canopySlider");
  const canopyReadout = document.getElementById("canopyReadout");
  const midwaySlider = document.getElementById("midwaySlider");
  const midwayReadout = document.getElementById("midwayReadout");
  const floorSlider = document.getElementById("floorSlider");
  const floorReadout = document.getElementById("floorReadout");
  const swatches = document.querySelectorAll(".swatch");
  const practiceBadge = document.getElementById("practiceBadge");
  const noiseBadge = document.getElementById("noiseBadge");
  const stealthBadge = document.getElementById("stealthBadge");
  const zoneBadge = document.getElementById("zoneBadge");
  const syncBadge = document.getElementById("syncBadge");
  const timerBadge = document.getElementById("timerBadge");
  const victoryBanner = document.getElementById("victoryBanner");
  const victoryStats = document.getElementById("victoryStats");
  const resetChallengeBtn = document.getElementById("resetChallengeBtn");
  const glowSlider = document.getElementById("glowSlider");
  const toggleBtn = document.getElementById("toggleBtn");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const laneHues = [48, 120, 175];
  let glowMultiplier = 1;
  let isPaused = false;
  let time = 0;
  let preventedCount = 0;

  const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };

  const PALETTE = [
    { main: "#5efce8", accent: "#38b6ff", glow: "rgba(94, 252, 232, 0.75)" },
    { main: "#ff6bcb", accent: "#ff9a8b", glow: "rgba(255, 107, 203, 0.75)" },
    { main: "#b8ff57", accent: "#00f5a0", glow: "rgba(184, 255, 87, 0.75)" },
    { main: "#ffe259", accent: "#ffa751", glow: "rgba(255, 226, 89, 0.75)" },
    { main: "#b983ff", accent: "#74ebd5", glow: "rgba(185, 131, 255, 0.75)" },
  ];

  // Scene entities
  let vines = [];
  let plants = [];
  let belts = [];
  let beltItems = [];
  let spores = [];
  let fallingOrbs = [];
  let sentries = [];
  let predatorEyes = [];
  let movingObstacles = [];
  let noiseLevel = 0;
  let predatorAlert = 0;
  let lastAdjustTime = 0;
  let stealth = 100;
  let suddenSpeedSpike = 0;
  let activeSwitchZone = null;
  let nextSwitchTimer = 3.5;
  let isNetworkSynced = false;
  let survivalTimeLeft = 60.0;
  let difficultyScale = 1.0;
  let hasWon = false;

  function triggerVictory() {
    if (hasWon) return;
    hasWon = true;
    const finalScore = Math.round(preventedCount * 150 + stealth * 10 + survivalTimeLeft * 20);
    if (victoryStats) {
      victoryStats.textContent = `Final Score: ${finalScore} · Cleared: ${preventedCount} · Stealth: ${Math.round(stealth)}% · Time Left: ${survivalTimeLeft.toFixed(1)}s`;
    }
    if (victoryBanner) {
      victoryBanner.classList.remove("hidden");
    }
    // Victory chromatic celebration burst
    for (let i = 0; i < 45; i++) {
      const pal = PALETTE[i % PALETTE.length];
      fallingOrbs.push({
        x: rand(width * 0.15, width * 0.85),
        y: rand(height * 0.15, height * 0.45),
        vx: rand(-140, 140),
        vy: rand(-220, -40),
        r: rand(6, 13),
        color: pal.main,
        life: 2.2,
      });
    }
  }

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initScene();
  }

  function initScene() {
    initBelts();
    initVines();
    initPlants();
    initSpores();
    initSentries();
    initPredatorEyes();
    initMovingObstacles();
  }

  function initBelts() {
    belts = [
      {
        name: "Canopy Lane",
        x1: width * 0.06,
        y1: height * 0.34,
        x2: width * 0.94,
        y2: height * 0.44,
        thickness: 22,
        speed: 78,
        direction: 1,
        color: "#5efce8",
        accent: "#b983ff",
        objectKind: "orb",
        dangerZones: [
          { start: 0.25, end: 0.42 },
          { start: 0.68, end: 0.84 },
        ],
      },
      {
        name: "Midway Bridge",
        x1: width * 0.14,
        y1: height * 0.56,
        x2: width * 0.86,
        y2: height * 0.48,
        thickness: 22,
        speed: 64,
        direction: -1,
        color: "#b8ff57",
        accent: "#5efce8",
        objectKind: "crystal",
        dangerZones: [
          { start: 0.2, end: 0.38 },
          { start: 0.58, end: 0.78 },
        ],
      },
      {
        name: "Floor Lane",
        x1: width * 0.08,
        y1: height * 0.80,
        x2: width * 0.92,
        y2: height * 0.73,
        thickness: 26,
        speed: 92,
        direction: 1,
        color: "#ff6bcb",
        accent: "#ffe259",
        objectKind: "cube",
        dangerZones: [
          { start: 0.32, end: 0.52 },
          { start: 0.72, end: 0.88 },
        ],
      },
    ];

    beltItems = [];
    const kinds = ["orb", "cube", "crystal"];
    belts.forEach((belt, bIdx) => {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const pal = PALETTE[(bIdx * 2 + i) % PALETTE.length];
        beltItems.push({
          beltIndex: bIdx,
          t: i / count,
          radius: rand(9, 14),
          color: pal.main,
          accent: pal.accent,
          kind: kinds[(bIdx + i) % kinds.length],
          speedFactor: rand(0.75, 1.35),
          travelDir: i % 3 === 0 ? -1 : 1,
          phase: rand(0, Math.PI * 2),
          warning: false,
          inDanger: false,
          x: 0,
          y: 0,
        });
      }
    });
  }

  function initVines() {
    vines = [];
    const count = Math.max(12, Math.floor(width / 75));
    for (let i = 0; i < count; i++) {
      const pal = PALETTE[i % PALETTE.length];
      const pal2 = PALETTE[(i + 2) % PALETTE.length];
      const segments = Math.floor(rand(8, 15));
      vines.push({
        anchorX: (i + 0.5) * (width / count) + rand(-25, 25),
        anchorY: rand(-10, 15),
        length: rand(height * 0.25, height * 0.68),
        segments,
        thickness: rand(2.5, 5.5),
        color1: pal.main,
        color2: pal2.main,
        glow: pal.glow,
        phase: rand(0, Math.PI * 2),
        swaySpeed: rand(0.9, 1.6),
        swayAmp: rand(12, 28),
        hasBuds: Math.random() > 0.25,
        mouseOffset: 0,
      });
    }
  }

  function initPlants() {
    plants = [];
    const groundY = height * 0.94;
    const count = Math.max(14, Math.floor(width / 65));
    for (let i = 0; i < count; i++) {
      const pal = PALETTE[i % PALETTE.length];
      const typeRoll = i % 3;
      plants.push({
        x: (i + 0.4) * (width / count) + rand(-20, 20),
        y: groundY + rand(-18, 22),
        scale: rand(0.75, 1.45),
        type: typeRoll === 0 ? "mushroom" : typeRoll === 1 ? "lotus" : "fern",
        color: pal.main,
        accent: pal.accent,
        glow: pal.glow,
        phase: rand(0, Math.PI * 2),
        pulseSpeed: rand(1.4, 2.8),
      });
    }
  }

  function initSpores() {
    spores = [];
    const count = Math.min(110, Math.floor((width * height) / 11000));
    for (let i = 0; i < count; i++) {
      const pal = PALETTE[i % PALETTE.length];
      spores.push({
        x: rand(0, width),
        y: rand(0, height),
        r: rand(1.4, 3.6),
        vx: rand(-12, 12),
        vy: rand(-22, -6),
        color: pal.main,
        phase: rand(0, Math.PI * 2),
        alpha: rand(0.35, 0.95),
      });
    }
  }

  function initSentries() {
    const walkwayY = height * 0.63;
    sentries = [
      {
        x: width * 0.28,
        y: walkwayY,
        dir: 1,
        speed: 96,
        alert: false,
        pulse: 0,
      },
      {
        x: width * 0.72,
        y: walkwayY,
        dir: -1,
        speed: 88,
        alert: false,
        pulse: Math.PI,
      },
    ];
  }

  function initPredatorEyes() {
    predatorEyes = [
      { x: width * 0.12, y: height * 0.18, color: "#b8ff57", blinkPhase: rand(0, 6), scale: 1.0 },
      { x: width * 0.30, y: height * 0.26, color: "#ff6bcb", blinkPhase: rand(0, 6), scale: 0.85 },
      { x: width * 0.48, y: height * 0.14, color: "#5efce8", blinkPhase: rand(0, 6), scale: 0.9 },
      { x: width * 0.66, y: height * 0.24, color: "#b983ff", blinkPhase: rand(0, 6), scale: 0.95 },
      { x: width * 0.85, y: height * 0.20, color: "#ffe259", blinkPhase: rand(0, 6), scale: 1.05 },
      { x: width * 0.20, y: height * 0.60, color: "#5efce8", blinkPhase: rand(0, 6), scale: 0.8 },
      { x: width * 0.80, y: height * 0.58, color: "#ff6bcb", blinkPhase: rand(0, 6), scale: 0.8 },
      { x: width * 0.26, y: height * 0.89, color: "#ff6bcb", blinkPhase: rand(0, 6), scale: 0.85 },
      { x: width * 0.76, y: height * 0.88, color: "#b8ff57", blinkPhase: rand(0, 6), scale: 0.95 },
    ];
  }

  function initMovingObstacles() {
    movingObstacles = [
      { x: width * 0.32, baseY: height * 0.46, amp: height * 0.16, speed: 1.4, phase: 0, r: 13, color: "#ff4d6d" },
      { x: width * 0.55, baseY: height * 0.56, amp: height * 0.20, speed: 1.8, phase: 2.1, r: 14, color: "#ffa751" },
      { x: width * 0.74, baseY: height * 0.50, amp: height * 0.18, speed: 1.5, phase: 4.2, r: 13, color: "#ff4d6d" },
    ];
  }

  function drawMovingObstacles() {
    movingObstacles.forEach((ob) => {
      const y = ob.baseY + Math.sin(time * ob.speed + ob.phase) * ob.amp;
      ctx.save();
      ctx.translate(ob.x, y);
      ctx.rotate(time * 2.5);
      ctx.shadowColor = ob.color;
      ctx.shadowBlur = 16 * glowMultiplier;
      ctx.fillStyle = "#1b1020";
      ctx.strokeStyle = ob.color;
      ctx.lineWidth = 2.5;

      // Spiky hazard diamond
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? ob.r * 1.25 : ob.r * 0.6;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPredatorEyes() {
    predatorEyes.forEach((p) => {
      // Find nearest conveyor object to observe
      let targetX = width * 0.5;
      let targetY = height * 0.5;
      let bestDist = Infinity;

      beltItems.forEach((item) => {
        const d = Math.hypot(item.x - p.x, item.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          targetX = item.x;
          targetY = item.y;
        }
      });

      const angle = Math.atan2(targetY - p.y, targetX - p.x);
      const lookX = Math.cos(angle) * 3.2;
      const lookY = Math.sin(angle) * 2.2;

      // Occasional natural blink
      const blinkWave = Math.sin(time * 0.9 + p.blinkPhase);
      const openAmt = blinkWave > 0.96 ? 0.12 : 1;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);

      // Camouflage leaf silhouette around the eyes
      ctx.fillStyle = "rgba(8, 28, 26, 0.72)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pair of glowing slit-pupil eyes
      const isAlert = predatorAlert >= 0.7;
      const eyeColor = predatorAlert > 0.35 ? `hsl(${Math.round(50 - predatorAlert * 50)}, 100%, 58%)` : p.color;
      [-10, 10].forEach((ex) => {
        ctx.save();
        ctx.translate(ex, 0);
        ctx.scale(1, openAmt * (1 + predatorAlert * 0.25));

        ctx.shadowColor = eyeColor;
        ctx.shadowBlur = (10 + predatorAlert * 16) * glowMultiplier;
        ctx.fillStyle = eyeColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.5, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Vertical predator slit pupil tracking conveyor objects
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#04080f";
        ctx.beginPath();
        ctx.ellipse(lookX * 0.65, lookY * 0.5, isAlert ? 2.2 : 1.6, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      if (isAlert) {
        ctx.fillStyle = "#ff4d4d";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", 0, -16);
      }

      ctx.restore();
    });
  }

  function updateNoise(dt) {
    let targetNoise = 0;
    if (!isPaused && belts.length > 0) {
      const totalSpeed = belts.reduce((sum, b) => sum + Math.abs(b.speedMultiplier ?? 1), 0);
      targetNoise = Math.min(1, totalSpeed / 3.2);
    }
    noiseLevel += (targetNoise - noiseLevel) * Math.min(1, dt * 4);
    suddenSpeedSpike = Math.max(0, suddenSpeedSpike - dt * 0.65);

    const isLoud = noiseLevel >= 0.65 || suddenSpeedSpike >= 0.45;
    if (noiseBadge) {
      noiseBadge.textContent = isLoud ? "Noise: Excessive!" : "Noise: Quiet";
      noiseBadge.classList.toggle("loud", isLoud);
    }

    // Gradually decay or raise predator alertness based on excessive/incorrect speeds
    const hasExcessiveSpeed = belts.some((b) => Math.abs(b.speedMultiplier ?? 1) >= 1.4 || (b.speedMultiplier ?? 1) < 0);
    if (!isPaused && hasExcessiveSpeed) {
      predatorAlert = Math.min(1, predatorAlert + dt * 0.18);
    } else {
      predatorAlert = Math.max(0, predatorAlert - dt * 0.14);
    }

    // Update stealth meter: drains when predators are alert, recovers when calm
    if (!isPaused) {
      if (predatorAlert >= 0.7) {
        stealth = Math.max(0, stealth - dt * 22);
      } else {
        stealth = Math.min(100, stealth + dt * 10);
      }
      if (stealth <= 0) {
        preventedCount = 0;
        practiceBadge.textContent = "Detected! Streak reset: 0";
        stealth = 100;
        predatorAlert = 0.25;
      }
    }

    if (stealthBadge) {
      stealthBadge.textContent = `Stealth: ${Math.round(stealth)}%`;
      stealthBadge.classList.toggle("danger", stealth < 40 || predatorAlert >= 0.7);
    }

    // Temporary pigment-switching zone lifecycle
    if (!isPaused) {
      if (!activeSwitchZone) {
        nextSwitchTimer -= dt;
        if (nextSwitchTimer <= 0 && belts.length > 0) {
          const targets = [
            { name: "Cyan", hue: 175, color: "#5efce8" },
            { name: "Lime", hue: 100, color: "#b8ff57" },
            { name: "Amber", hue: 48, color: "#ffe259" },
            { name: "Magenta", hue: 320, color: "#ff6bcb" },
            { name: "Violet", hue: 265, color: "#b983ff" },
          ];
          const target = pick(targets);
          const beltIndex = Math.floor(Math.random() * belts.length);
          activeSwitchZone = {
            beltIndex,
            start: 0.38,
            end: 0.62,
            targetName: target.name,
            targetHue: target.hue,
            color: target.color,
            timeLeft: 6.5,
          };
        }
      } else {
        activeSwitchZone.timeLeft -= dt;
        const currentHue = laneHues[activeSwitchZone.beltIndex];
        const hueDiff = Math.min(
          Math.abs(currentHue - activeSwitchZone.targetHue),
          360 - Math.abs(currentHue - activeSwitchZone.targetHue)
        );
        if (hueDiff <= 22) {
          preventedCount += 1;
          practiceBadge.textContent = `Final Challenge · ${preventedCount} / 12`;
          if (preventedCount >= 12) {
            triggerVictory();
          }
          activeSwitchZone = null;
          nextSwitchTimer = 4.5;
        } else if (activeSwitchZone.timeLeft <= 0) {
          predatorAlert = Math.min(1, predatorAlert + 0.35);
          stealth = Math.max(0, stealth - 18);
          activeSwitchZone = null;
          nextSwitchTimer = 4.0;
        }
      }
    }

    if (zoneBadge) {
      if (activeSwitchZone) {
        const laneName = belts[activeSwitchZone.beltIndex]?.name.split(" ")[0] || "Lane";
        zoneBadge.textContent = `${laneName} → ${activeSwitchZone.targetName} (${activeSwitchZone.timeLeft.toFixed(1)}s)`;
        zoneBadge.style.color = activeSwitchZone.color;
        zoneBadge.style.borderColor = activeSwitchZone.color;
      } else {
        zoneBadge.textContent = "Switch Zone: Standby";
        zoneBadge.style.color = "#b983ff";
        zoneBadge.style.borderColor = "rgba(185, 131, 255, 0.35)";
      }
    }

    // Check rheostat network synchronisation across all 3 lanes
    const hueDiff = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    const maxSpread = Math.max(
      hueDiff(laneHues[0], laneHues[1]),
      hueDiff(laneHues[1], laneHues[2]),
      hueDiff(laneHues[0], laneHues[2])
    );
    const syncPct = Math.max(0, Math.round(100 - (maxSpread / 180) * 100));
    isNetworkSynced = maxSpread <= 35;

    if (syncBadge) {
      syncBadge.textContent = isNetworkSynced ? `Sync: ${syncPct}% (Synced!)` : `Sync: ${syncPct}%`;
      syncBadge.classList.toggle("synced", isNetworkSynced);
    }

    // Final survival timer & progressive difficulty scaling
    if (!isPaused && survivalTimeLeft > 0) {
      survivalTimeLeft = Math.max(0, survivalTimeLeft - dt);
      const elapsed = 60.0 - survivalTimeLeft;
      difficultyScale = 1.0 + (elapsed / 60.0) * 0.8;
      if (survivalTimeLeft <= 0) {
        triggerVictory();
      }
    }
    if (timerBadge) {
      timerBadge.textContent = `Survive: ${survivalTimeLeft.toFixed(1)}s`;
    }
  }

  function drawWalkwayAndSentries(dt) {
    const walkwayY = height * 0.63;
    const minX = width * 0.12;
    const maxX = width * 0.88;

    // Central walkway platform
    ctx.save();
    const walkGrad = ctx.createLinearGradient(minX, walkwayY - 6, maxX, walkwayY + 10);
    walkGrad.addColorStop(0, "rgba(24, 48, 58, 0.85)");
    walkGrad.addColorStop(0.5, "rgba(32, 68, 74, 0.9)");
    walkGrad.addColorStop(1, "rgba(24, 48, 58, 0.85)");
    ctx.fillStyle = walkGrad;
    ctx.strokeStyle = noiseLevel >= 0.65 ? "rgba(255, 107, 107, 0.65)" : "rgba(94, 252, 232, 0.35)";
    ctx.lineWidth = 2;
    roundRect(ctx, minX, walkwayY, maxX - minX, 10, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Sentries patrolling the walkway
    const isLoud = noiseLevel >= 0.65 || suddenSpeedSpike >= 0.45;
    sentries.forEach((s) => {
      s.alert = isLoud;
      if (!isPaused) {
        if (!s.alert) {
          s.x += s.dir * s.speed * dt;
          if (s.x > maxX - 24) {
            s.x = maxX - 24;
            s.dir = -1;
          } else if (s.x < minX + 24) {
            s.x = minX + 24;
            s.dir = 1;
          }
        }
        s.pulse += dt * (s.alert ? 8 : 2.5);
      }

      const hoverY = s.y - 16 + Math.sin(s.pulse) * (s.alert ? 1.5 : 3);
      const sensorColor = s.alert ? "#ff5c5c" : "#5efce8";

      ctx.save();
      ctx.translate(s.x, hoverY);

      // Expanding sound-wave alert rings when excessive noise is detected
      if (s.alert) {
        const ringR = 18 + ((time * 45) % 28);
        const ringAlpha = Math.max(0, 1 - (ringR - 18) / 28);
        ctx.strokeStyle = `rgba(255, 92, 92, ${ringAlpha * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sentry body
      ctx.shadowColor = sensorColor;
      ctx.shadowBlur = (s.alert ? 22 : 12) * glowMultiplier;
      ctx.fillStyle = "#152536";
      ctx.strokeStyle = sensorColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sound-sensitive ear/sensor antennae
      ctx.beginPath();
      ctx.moveTo(-7, -10);
      ctx.lineTo(-10, -18);
      ctx.moveTo(7, -10);
      ctx.lineTo(10, -18);
      ctx.stroke();

      // Visor eye
      ctx.fillStyle = sensorColor;
      ctx.beginPath();
      ctx.arc(s.dir * 4, -1, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Alert "!" indicator
      if (s.alert) {
        ctx.fillStyle = "#ffeb3b";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", 0, -22);
      }

      ctx.restore();
    });
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#050714");
    sky.addColorStop(0.42, "#0b1a2e");
    sky.addColorStop(0.78, "#0b2c2a");
    sky.addColorStop(1, "#071519");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Soft chromatic light shafts
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      const rx = width * (0.15 + i * 0.24) + Math.sin(time * 0.2 + i) * 30;
      const grad = ctx.createLinearGradient(rx, 0, rx + 120, height * 0.85);
      const col = i % 2 === 0 ? "rgba(94, 252, 232, 0.045)" : "rgba(255, 107, 203, 0.04)";
      grad.addColorStop(0, col);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx - 50, 0);
      ctx.lineTo(rx + 90, 0);
      ctx.lineTo(rx + 260, height * 0.9);
      ctx.lineTo(rx - 140, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant jungle hills silhouette
    drawHillLayer(height * 0.72, 45, 0.004, "#081c24", 0.7);
    drawHillLayer(height * 0.82, 35, 0.006, "#06151c", 0.9);

    // Jungle floor
    const floorGrad = ctx.createLinearGradient(0, height * 0.88, 0, height);
    floorGrad.addColorStop(0, "#081c1e");
    floorGrad.addColorStop(1, "#030a0c");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, height * 0.9, width, height * 0.12);
  }

  function drawHillLayer(baseY, amp, freq, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 24) {
      const y =
        baseY +
        Math.sin(x * freq + 1.2) * amp +
        Math.cos(x * freq * 2.1) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBelts(dt) {
    belts.forEach((belt, idx) => {
      const dx = belt.x2 - belt.x1;
      const dy = belt.y2 - belt.y1;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(belt.x1, belt.y1);
      ctx.rotate(angle);

      // Support struts
      ctx.strokeStyle = "rgba(40, 80, 95, 0.7)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(len * 0.15, belt.thickness * 0.5);
      ctx.lineTo(len * 0.15, height);
      ctx.moveTo(len * 0.85, belt.thickness * 0.5);
      ctx.lineTo(len * 0.85, height);
      ctx.stroke();

      // Belt body
      const bodyGrad = ctx.createLinearGradient(0, -belt.thickness / 2, 0, belt.thickness / 2);
      bodyGrad.addColorStop(0, "#1c2b3a");
      bodyGrad.addColorStop(0.5, "#0f1824");
      bodyGrad.addColorStop(1, "#1a2836");

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = belt.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = belt.color;
      ctx.shadowBlur = 10 * glowMultiplier;

      roundRect(ctx, 0, -belt.thickness / 2, len, belt.thickness, belt.thickness / 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Moving chevrons / treads with unpredictable speed surges (calmed when synced)
      const surge = isNetworkSynced
        ? 1
        : 1 + Math.sin(time * 1.7 + idx * 2.1) * 0.28 + Math.cos(time * 3.1 + idx) * 0.14;
      const laneMult = (belt.speedMultiplier ?? 1) * surge * difficultyScale;
      const step = 28;
      const offset = ((time * belt.speed * laneMult * belt.direction) % step + step) % step;
      ctx.save();
      ctx.beginPath();
      roundRect(ctx, 4, -belt.thickness / 2 + 3, len - 8, belt.thickness - 6, belt.thickness / 2);
      ctx.clip();

      // Dangerous collision zones along the belt
      if (belt.dangerZones) {
        belt.dangerZones.forEach((dz) => {
          const zx = dz.start * len;
          const zw = (dz.end - dz.start) * len;
          ctx.fillStyle = "rgba(255, 65, 85, 0.26)";
          ctx.fillRect(zx, -belt.thickness / 2, zw, belt.thickness);
          ctx.strokeStyle = "rgba(255, 95, 110, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(zx, -belt.thickness / 2 + 2, zw, belt.thickness - 4);
        });
      }

      // Temporary pigment-switching zone
      if (activeSwitchZone && activeSwitchZone.beltIndex === idx) {
        const sx = activeSwitchZone.start * len;
        const sw = (activeSwitchZone.end - activeSwitchZone.start) * len;
        ctx.fillStyle = activeSwitchZone.color;
        ctx.globalAlpha = 0.28 + Math.sin(time * 8) * 0.1;
        ctx.fillRect(sx, -belt.thickness / 2, sw, belt.thickness);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = activeSwitchZone.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, -belt.thickness / 2 + 2, sw, belt.thickness - 4);
      }

      ctx.strokeStyle = belt.accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      for (let x = -step + offset; x < len + step; x += step) {
        const dir = belt.direction * (laneMult >= 0 ? 1 : -1);
        ctx.beginPath();
        ctx.moveTo(x - 5 * dir, -5);
        ctx.lineTo(x + 4 * dir, 0);
        ctx.lineTo(x - 5 * dir, 5);
        ctx.stroke();
      }
      ctx.restore();

      // End rollers / gears
      drawGear(0, 0, belt.thickness * 0.48, belt.color, time * belt.direction * laneMult * 2.5);
      drawGear(len, 0, belt.thickness * 0.48, belt.color, time * belt.direction * laneMult * 2.5);

      ctx.restore();

      // Update & draw items on this belt
      const itemsOnBelt = beltItems.filter((item) => item.beltIndex === idx);
      itemsOnBelt.forEach((item) => {
        if (!isPaused) {
          item.t += (belt.speed * item.speedFactor * item.travelDir * laneMult * belt.direction * dt) / len;
          if (item.t > 1) item.t -= 1;
          if (item.t < 0) item.t += 1;
        }
        item.x = belt.x1 + dx * item.t;
        item.y = belt.y1 + dy * item.t - belt.thickness * 0.5 - item.radius * 0.85 + Math.sin(time * 4 + item.phase) * 1.5;
        item.warning = false;
        item.inDanger = Boolean(
          belt.dangerZones && belt.dangerZones.some((dz) => item.t >= dz.start && item.t <= dz.end)
        );
      });

      // Collision check between objects approaching from different directions
      for (let i = 0; i < itemsOnBelt.length; i++) {
        for (let j = i + 1; j < itemsOnBelt.length; j++) {
          const a = itemsOnBelt[i];
          const b = itemsOnBelt[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          const minDist = a.radius + b.radius + 4;
          if (dist < minDist * 1.6) {
            a.warning = true;
            b.warning = true;
          }
          if (dist < minDist) {
            // Gentle safe separation
            const push = 0.018;
            if (a.t < b.t) {
              a.t = (a.t - push + 1) % 1;
              b.t = (b.t + push) % 1;
            } else {
              a.t = (a.t + push) % 1;
              b.t = (b.t - push + 1) % 1;
            }
          }
        }
      }

      itemsOnBelt.forEach((item) => {
        drawChromaticItem(item.x, item.y, item);
      });
    });
  }

  function drawGear(x, y, r, color, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = "#101b27";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * -r * 0.65, Math.sin(a) * -r * 0.65);
      ctx.lineTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawChromaticItem(x, y, item) {
    ctx.save();
    const isCritical = item.warning && item.inDanger;
    ctx.shadowColor = isCritical ? "#ff4d6d" : item.warning ? "#ffe259" : item.color;
    ctx.shadowBlur = (isCritical ? 28 : item.warning ? 24 : 16) * glowMultiplier;

    if (item.warning) {
      ctx.strokeStyle = isCritical ? "rgba(255, 77, 109, 0.95)" : "rgba(255, 226, 89, 0.85)";
      ctx.lineWidth = isCritical ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(x, y, item.radius + 6 + Math.sin(time * 12) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (item.kind === "crystal") {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 2 + item.phase) * 0.15);
      const grad = ctx.createLinearGradient(0, -item.radius, 0, item.radius);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.4, item.color);
      grad.addColorStop(1, item.accent);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -item.radius * 1.2);
      ctx.lineTo(item.radius * 0.8, 0);
      ctx.lineTo(0, item.radius * 1.0);
      ctx.lineTo(-item.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === "cube") {
      ctx.translate(x, y);
      const s = item.radius * 1.5;
      const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.35, item.color);
      grad.addColorStop(1, item.accent);
      ctx.fillStyle = grad;
      roundRect(ctx, -s / 2, -s / 2, s, s, 4);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(
        x - item.radius * 0.3,
        y - item.radius * 0.3,
        1,
        x,
        y,
        item.radius
      );
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, item.color);
      grad.addColorStop(1, item.accent);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, item.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVines() {
    vines.forEach((v) => {
      const dynamicLength = v.length + Math.sin(time * 0.55 + v.phase) * 45;
      const segLen = dynamicLength / v.segments;
      const dynamicAnchorX = v.anchorX + Math.sin(time * 0.35 + v.phase) * 28;
      const pts = [{ x: dynamicAnchorX, y: v.anchorY }];

      // Mouse repulsion near vine
      const distToMouseX = dynamicAnchorX - mouse.x;
      if (mouse.active && Math.abs(distToMouseX) < 120 && mouse.y < dynamicLength + 60) {
        const push = (1 - Math.abs(distToMouseX) / 120) * (distToMouseX >= 0 ? 1 : -1) * 35;
        v.mouseOffset += (push - v.mouseOffset) * 0.12;
      } else {
        v.mouseOffset *= 0.94;
      }

      for (let i = 1; i <= v.segments; i++) {
        const t = i / v.segments;
        const sway =
          Math.sin(time * v.swaySpeed + v.phase + i * 0.35) * v.swayAmp * t +
          v.mouseOffset * t;
        pts.push({
          x: dynamicAnchorX + sway,
          y: v.anchorY + i * segLen,
        });
      }

      const grad = ctx.createLinearGradient(
        pts[0].x,
        pts[0].y,
        pts[pts.length - 1].x,
        pts[pts.length - 1].y
      );
      grad.addColorStop(0, v.color1);
      grad.addColorStop(1, v.color2);

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.lineWidth = v.thickness;
      ctx.lineCap = "round";
      ctx.shadowColor = v.glow;
      ctx.shadowBlur = 10 * glowMultiplier;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2;
        const yc = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();

      // Leaves & glowing buds along the vine
      for (let i = 2; i < pts.length; i += 2) {
        const p = pts[i];
        const side = i % 4 === 0 ? 1 : -1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(side * 0.6 + Math.sin(time * 2 + i) * 0.15);
        ctx.fillStyle = i % 4 === 0 ? v.color1 : v.color2;
        ctx.beginPath();
        ctx.ellipse(side * 7, 0, 8, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (v.hasBuds) {
        const tip = pts[pts.length - 1];
        const pulse = 4 + Math.sin(time * 3 + v.phase) * 1.5;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = v.color2;
        ctx.shadowBlur = 18 * glowMultiplier;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  function drawPlants() {
    plants.forEach((p) => {
      const pulse = 0.85 + Math.sin(time * p.pulseSpeed + p.phase) * 0.15;
      const dist = Math.hypot(p.x - mouse.x, p.y - mouse.y);
      const boost = mouse.active && dist < 130 ? 1.45 : 1;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 18 * glowMultiplier * pulse * boost;

      if (p.type === "mushroom") {
        // Stem
        ctx.fillStyle = "rgba(210, 250, 255, 0.75)";
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-2, -18, -3, -28);
        ctx.lineTo(3, -28);
        ctx.quadraticCurveTo(2, -18, 4, 0);
        ctx.closePath();
        ctx.fill();

        // Glowing cap
        const capGrad = ctx.createRadialGradient(0, -32, 2, 0, -28, 22);
        capGrad.addColorStop(0, "#ffffff");
        capGrad.addColorStop(0.4, p.color);
        capGrad.addColorStop(1, p.accent);
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.ellipse(0, -28, 20 * pulse, 11 * pulse, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      } else if (p.type === "lotus") {
        // Glowing petals
        for (let i = -2; i <= 2; i++) {
          ctx.save();
          ctx.rotate(i * 0.28 + Math.sin(time * 1.5 + p.phase) * 0.05);
          const grad = ctx.createLinearGradient(0, 0, 0, -34);
          grad.addColorStop(0, p.accent);
          grad.addColorStop(1, p.color);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(0, -18, 6, 18 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, -14, 4.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Neon fern fronds
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        for (let f = -1; f <= 1; f++) {
          ctx.save();
          ctx.rotate(f * 0.38 + Math.sin(time * 1.8 + p.phase + f) * 0.08);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(f * 8, -20, f * 4, -38 * pulse);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    });
  }

  function drawSpores(dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    spores.forEach((s) => {
      if (!isPaused) {
        s.x += (s.vx + Math.sin(time * 1.4 + s.phase) * 10) * dt;
        s.y += s.vy * dt;

        if (mouse.active) {
          const dx = s.x - mouse.x;
          const dy = s.y - mouse.y;
          const d = Math.hypot(dx, dy);
          if (d < 100 && d > 1) {
            s.x += (dx / d) * 45 * dt;
            s.y += (dy / d) * 45 * dt;
          }
        }

        if (s.y < -10) {
          s.y = height + 10;
          s.x = rand(0, width);
        }
        if (s.x < -10) s.x = width + 10;
        if (s.x > width + 10) s.x = -10;
      }

      const twinkle = 0.55 + Math.sin(time * 3 + s.phase) * 0.45;
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 10 * glowMultiplier;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawFallingOrbs(dt) {
    for (let i = fallingOrbs.length - 1; i >= 0; i--) {
      const o = fallingOrbs[i];
      if (!isPaused) {
        o.vy += 420 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;

        // Bounce off floor
        if (o.y > height * 0.93 - o.r) {
          o.y = height * 0.93 - o.r;
          o.vy *= -0.55;
          o.vx *= 0.85;
          o.life -= 0.25;
        }
        o.life -= dt * 0.18;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, o.life));
      ctx.shadowColor = o.color;
      ctx.shadowBlur = 20 * glowMultiplier;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (o.life <= 0) {
        fallingOrbs.splice(i, 1);
      }
    }
  }

  function roundRect(context, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!isPaused) {
      time += dt;
    }

    updateNoise(dt);
    drawBackground();
    drawBelts(dt);
    drawWalkwayAndSentries(dt);
    drawMovingObstacles();
    drawVines();
    drawPlants();
    drawPredatorEyes();
    drawFallingOrbs(dt);
    drawSpores(dt);

    requestAnimationFrame(animate);
  }

  // Event listeners
  window.addEventListener("resize", resize);

  canvas.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  });

  canvas.addEventListener("mouseleave", () => {
    mouse.active = false;
  });

  canvas.addEventListener("click", (e) => {
    // Check if player clicked a belt object to safely clear/prevent a collision
    for (let i = 0; i < beltItems.length; i++) {
      const item = beltItems[i];
      if (Math.hypot(e.clientX - item.x, e.clientY - item.y) <= item.radius + 10) {
        preventedCount += 1;
        practiceBadge.textContent = `Final Challenge · ${preventedCount} / 12`;
        if (preventedCount >= 12) {
          triggerVictory();
        }
        fallingOrbs.push({
          x: item.x,
          y: item.y,
          vx: rand(-50, 50),
          vy: rand(-140, -60),
          r: item.radius * 0.85,
          color: item.color,
          life: 1.2,
        });
        // Respawn object at the start of its belt
        item.t = belts[item.beltIndex].direction > 0 ? 0.02 : 0.98;
        item.warning = false;
        return;
      }
    }

    const pal = pick(PALETTE);
    fallingOrbs.push({
      x: e.clientX,
      y: e.clientY,
      vx: rand(-60, 60),
      vy: rand(-120, -30),
      r: rand(8, 14),
      color: pal.main,
      life: 1.4,
    });
  });

  function getPigmentInfo(hue) {
    // Map hue (0-360) to pigment name and conveyor speed multiplier
    // Violet (240-290) reverses flow; Cyan/Teal (150-210) is fastest; Magenta/Red is slow.
    const color = `hsl(${hue}, 95%, 64%)`;
    const accent = `hsl(${(hue + 40) % 360}, 95%, 68%)`;
    let name = "Crimson";
    let speed = 0.5;

    if (hue >= 35 && hue < 75) {
      name = "Amber";
      speed = 1.0;
    } else if (hue >= 75 && hue < 145) {
      name = "Lime";
      speed = 1.4;
    } else if (hue >= 145 && hue < 215) {
      name = "Cyan";
      speed = 1.8;
    } else if (hue >= 215 && hue < 245) {
      name = "Cobalt";
      speed = 1.2;
    } else if (hue >= 245 && hue < 295) {
      name = "Violet";
      speed = -1.1;
    } else if (hue >= 295 && hue < 340) {
      name = "Magenta";
      speed = 0.45;
    }

    return { name, speed, color, accent };
  }

  function applyLanePigment(laneIdx, hue) {
    const h = Number(hue);
    laneHues[laneIdx] = h;
    const info = getPigmentInfo(h);
    const sliders = [canopySlider, midwaySlider, floorSlider];
    const readouts = [canopyReadout, midwayReadout, floorReadout];
    const slider = sliders[laneIdx];
    const readout = readouts[laneIdx];

    if (slider) slider.value = String(h);
    if (readout) {
      readout.textContent = `${info.name} · ${info.speed.toFixed(1)}x`;
      readout.style.color = info.color;
    }

    if (belts[laneIdx]) {
      const prevSpeed = belts[laneIdx].speedMultiplier ?? 1;
      const delta = Math.abs(info.speed - prevSpeed);
      if (delta >= 0.35) {
        suddenSpeedSpike = Math.min(1, suddenSpeedSpike + delta * 0.65);
      }
      belts[laneIdx].speedMultiplier = info.speed;
      belts[laneIdx].color = info.color;
      belts[laneIdx].accent = info.accent;
    }

    // Rapid or excessive rheostat adjustments gradually alert the predator eyes
    const now = performance.now();
    if (now - lastAdjustTime < 280) {
      predatorAlert = Math.min(1, predatorAlert + 0.08);
    }
    lastAdjustTime = now;
  }

  canopySlider.addEventListener("input", (e) => {
    applyLanePigment(0, e.target.value);
  });

  midwaySlider.addEventListener("input", (e) => {
    applyLanePigment(1, e.target.value);
  });

  floorSlider.addEventListener("input", (e) => {
    applyLanePigment(2, e.target.value);
  });

  swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      const laneIdx = Number(btn.dataset.lane || 0);
      applyLanePigment(laneIdx, btn.dataset.hue);
    });
  });

  glowSlider.addEventListener("input", (e) => {
    glowMultiplier = parseFloat(e.target.value);
  });

  toggleBtn.addEventListener("click", () => {
    isPaused = !isPaused;
    toggleBtn.textContent = isPaused ? "Resume" : "Pause";
  });

  if (resetChallengeBtn) {
    resetChallengeBtn.addEventListener("click", () => {
      preventedCount = 0;
      stealth = 100;
      predatorAlert = 0;
      suddenSpeedSpike = 0;
      survivalTimeLeft = 60.0;
      difficultyScale = 1.0;
      hasWon = false;
      practiceBadge.textContent = "Final Challenge · 0 / 12";
      if (victoryBanner) victoryBanner.classList.add("hidden");
      initScene();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      applyLanePigment(0, (laneHues[0] - 10 + 360) % 360);
    } else if (e.key === "ArrowRight") {
      applyLanePigment(0, (laneHues[0] + 10) % 360);
    } else if (e.key === "w" || e.key === "W") {
      applyLanePigment(1, (laneHues[1] - 10 + 360) % 360);
    } else if (e.key === "s" || e.key === "S") {
      applyLanePigment(1, (laneHues[1] + 10) % 360);
    } else if (e.key === "a" || e.key === "A") {
      applyLanePigment(2, (laneHues[2] - 10 + 360) % 360);
    } else if (e.key === "d" || e.key === "D") {
      applyLanePigment(2, (laneHues[2] + 10) % 360);
    } else if (e.code === "Space") {
      e.preventDefault();
      isPaused = !isPaused;
      toggleBtn.textContent = isPaused ? "Resume" : "Pause";
    }
  });

  resize();
  applyLanePigment(0, laneHues[0]);
  applyLanePigment(1, laneHues[1]);
  applyLanePigment(2, laneHues[2]);
  requestAnimationFrame(animate);
})();
