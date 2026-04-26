const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const comboEl = document.getElementById("combo");
const screenEl = document.getElementById("screen");
const screenTitle = document.getElementById("screenTitle");
const screenText = document.getElementById("screenText");
const startBtn = document.getElementById("startBtn");
const soundBtn = document.getElementById("soundBtn");

const catImg = new Image();
catImg.src = "assets/cat.png";

const state = {
  mode: "ready",
  last: performance.now(),
  score: 0,
  combo: 0,
  best: Number(localStorage.getItem("catJumpBest") || 0),
  charge: 0,
  chargeDir: 1,
  camera: { x: 0, y: 0 },
  cameraTarget: { x: 0, y: 0 },
  shake: 0,
  muted: true,
  jump: null,
  particles: [],
  clouds: [],
};

const player = {
  x: 0,
  y: 0,
  squash: 1,
  rotation: 0,
};

let platforms = [];
let currentPlatform = null;
let nextPlatform = null;
let canvasCssWidth = 390;
let canvasCssHeight = 640;

const colors = [
  { top: "#72d7ff", side: "#46a8ef" },
  { top: "#9eead8", side: "#51c4a5" },
  { top: "#ffd97a", side: "#f0a94b" },
  { top: "#ffa8c7", side: "#e879ad" },
  { top: "#cbb7ff", side: "#9178df" },
];

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function updateHud() {
  scoreEl.textContent = state.score;
  bestEl.textContent = state.best;
  comboEl.textContent = state.combo;
}

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvasCssWidth = Math.max(320, rect.width);
  canvasCssHeight = Math.max(460, rect.height);
  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  canvas.width = Math.round(canvasCssWidth * dpr);
  canvas.height = Math.round(canvasCssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function worldToScreen(p) {
  return {
    x: p.x - state.camera.x + canvasCssWidth / 2,
    y: p.y - state.camera.y + canvasCssHeight * 0.64,
  };
}

function createPlatform(x, y, index = 0) {
  const radius = rand(38, 58);
  return {
    x,
    y,
    rx: radius,
    ry: radius * rand(0.38, 0.46),
    h: rand(16, 25),
    color: pick(colors),
    index,
    pulse: rand(0, Math.PI * 2),
  };
}

function createNextPlatform(from) {
  const angle = rand(-Math.PI * 0.88, -Math.PI * 0.14);
  const length = rand(155, 265);
  return createPlatform(
    from.x + Math.cos(angle) * length,
    from.y + Math.sin(angle) * length,
    from.index + 1
  );
}

function resetGame() {
  state.mode = "play";
  state.score = 0;
  state.combo = 0;
  state.charge = 0;
  state.chargeDir = 1;
  state.jump = null;
  state.shake = 0;
  state.particles = [];

  const first = createPlatform(0, 0, 0);
  first.rx = 56;
  first.ry = 24;
  platforms = [first];
  currentPlatform = first;
  nextPlatform = createNextPlatform(currentPlatform);
  platforms.push(nextPlatform);

  player.x = currentPlatform.x;
  player.y = currentPlatform.y;
  player.squash = 1;
  player.rotation = 0;

  state.camera.x = currentPlatform.x;
  state.camera.y = currentPlatform.y;
  state.cameraTarget.x = currentPlatform.x;
  state.cameraTarget.y = currentPlatform.y;

  updateHud();
  hideScreen();
  pulse("start");
}

function showScreen(title, text, button) {
  screenTitle.textContent = title;
  screenText.textContent = text;
  startBtn.textContent = button;
  screenEl.classList.remove("hidden");
}

function hideScreen() {
  screenEl.classList.add("hidden");
}

function addParticles(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: rand(-95, 95),
      vy: rand(-130, -35),
      g: rand(120, 210),
      r: rand(2, 5),
      life: rand(0.45, 0.9),
      maxLife: 0.9,
      color,
    });
  }
}

function updateClouds() {
  if (state.clouds.length) return;
  for (let i = 0; i < 12; i++) {
    state.clouds.push({
      x: rand(-60, canvasCssWidth + 60),
      y: rand(40, canvasCssHeight * 0.6),
      s: rand(0.5, 1.2),
      speed: rand(4, 12),
      a: rand(0.12, 0.28),
    });
  }
}

function pulse(type) {
  if (state.muted || !window.AudioContext) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!state.audioCtx) state.audioCtx = new AudioCtx();

  const ctxAudio = state.audioCtx;
  const osc = ctxAudio.createOscillator();
  const gain = ctxAudio.createGain();
  osc.connect(gain);
  gain.connect(ctxAudio.destination);

  const now = ctxAudio.currentTime;
  const freq = type === "success" ? 660 : type === "perfect" ? 880 : type === "fail" ? 180 : 440;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.66, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.start(now);
  osc.stop(now + 0.16);
}

function startCharge() {
  if (state.mode === "ready" || state.mode === "gameover") return;
  if (state.mode !== "play") return;
  state.mode = "charging";
  state.charge = 0;
  state.chargeDir = 1;
}

function releaseJump() {
  if (state.mode !== "charging") return;

  const direction = {
    x: nextPlatform.x - currentPlatform.x,
    y: nextPlatform.y - currentPlatform.y,
  };
  const length = Math.max(1, Math.hypot(direction.x, direction.y));
  direction.x /= length;
  direction.y /= length;

  const jumpDistance = 70 + state.charge * 285;
  const landing = {
    x: currentPlatform.x + direction.x * jumpDistance,
    y: currentPlatform.y + direction.y * jumpDistance,
  };

  state.jump = {
    startX: player.x,
    startY: player.y,
    endX: landing.x,
    endY: landing.y,
    t: 0,
    duration: clamp(0.42 + state.charge * 0.42, 0.42, 0.88),
  };

  state.mode = "jumping";
  player.squash = 1;
  pulse("jump");
}

function finishJump() {
  const landing = { x: player.x, y: player.y };
  const d = dist(landing, nextPlatform);
  const safe = Math.min(nextPlatform.rx * 0.82, 46);

  if (d <= safe) {
    const perfect = d <= Math.max(9, nextPlatform.rx * 0.18);
    const gained = perfect ? 3 + state.combo : 1;
    state.score += gained;
    state.combo = perfect ? state.combo + 1 : 0;

    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem("catJumpBest", String(state.best));
    }

    addParticles(nextPlatform.x, nextPlatform.y - 8, perfect ? "#ffcf66" : "#72d7ff", perfect ? 36 : 20);
    state.shake = perfect ? 9 : 4;
    pulse(perfect ? "perfect" : "success");

    currentPlatform = nextPlatform;
    player.x = currentPlatform.x;
    player.y = currentPlatform.y;

    const newNext = createNextPlatform(currentPlatform);
    nextPlatform = newNext;
    platforms.push(newNext);
    platforms = platforms.slice(-7);

    state.cameraTarget.x = currentPlatform.x;
    state.cameraTarget.y = currentPlatform.y;
    state.mode = "play";
    state.charge = 0;
    updateHud();
  } else {
    state.mode = "gameover";
    state.combo = 0;
    state.shake = 14;
    addParticles(player.x, player.y, "#ff8eb8", 34);
    pulse("fail");
    updateHud();
    setTimeout(() => {
      showScreen("跳空啦", `本次得分 ${state.score}。按住时间再稳一点，猫咪还能跳得更远！`, "重新开始");
    }, 380);
  }
}

function update(dt) {
  updateClouds();

  state.camera.x += (state.cameraTarget.x - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (state.cameraTarget.y - state.camera.y) * Math.min(1, dt * 5);
  state.shake = Math.max(0, state.shake - dt * 28);

  for (const c of state.clouds) {
    c.x += c.speed * dt;
    if (c.x > canvasCssWidth + 80) c.x = -100;
  }

  for (const p of platforms) p.pulse += dt;

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.g * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.mode === "charging") {
    state.charge += state.chargeDir * dt / 1.18;
    if (state.charge >= 1) {
      state.charge = 1;
      state.chargeDir = -1;
    } else if (state.charge <= 0) {
      state.charge = 0;
      state.chargeDir = 1;
    }
    player.squash = 1 - state.charge * 0.16;
  }

  if (state.mode === "jumping" && state.jump) {
    const j = state.jump;
    j.t += dt / j.duration;
    const t = clamp(j.t, 0, 1);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const arc = Math.sin(Math.PI * t) * (90 + state.charge * 95);

    player.x = j.startX + (j.endX - j.startX) * ease;
    player.y = j.startY + (j.endY - j.startY) * ease - arc;
    player.rotation = (t - 0.5) * 0.32;

    const dx = player.x - state.cameraTarget.x;
    const dy = player.y - state.cameraTarget.y;
    if (Math.hypot(dx, dy) > 120) {
      state.cameraTarget.x += dx * dt * 1.2;
      state.cameraTarget.y += dy * dt * 1.2;
    }

    if (t >= 1) {
      player.x = j.endX;
      player.y = j.endY;
      player.rotation = 0;
      state.jump = null;
      finishJump();
    }
  }
}

function drawCloud(x, y, s, a) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(x, y, 32 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 22 * s, y + 2 * s, 25 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 20 * s, y + 4 * s, 23 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlatform(p, isCurrent, isNext) {
  const s = worldToScreen(p);
  ctx.save();

  ctx.fillStyle = "rgba(55, 91, 126, 0.14)";
  ctx.beginPath();
  ctx.ellipse(s.x + 8, s.y + p.h + 12, p.rx * 0.95, p.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p.color.side;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + p.h, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p.color.top;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(s.x - p.rx, s.y - p.ry, s.x + p.rx, s.y + p.ry);
  grad.addColorStop(0, "rgba(255,255,255,0.42)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(s.x - p.rx * 0.15, s.y - p.ry * 0.24, p.rx * 0.63, p.ry * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isNext) {
    const pulse = 1 + Math.sin(p.pulse * 4) * 0.05;
    ctx.strokeStyle = "rgba(77, 184, 255, 0.72)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 1, p.rx * pulse, p.ry * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (isCurrent) {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 1, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTrajectory() {
  if (state.mode !== "charging" && state.mode !== "play") return;

  const start = worldToScreen(currentPlatform);
  const targetWorld = {
    x: nextPlatform.x - currentPlatform.x,
    y: nextPlatform.y - currentPlatform.y,
  };
  const len = Math.max(1, Math.hypot(targetWorld.x, targetWorld.y));
  targetWorld.x /= len;
  targetWorld.y /= len;

  const distance = state.mode === "charging" ? 70 + state.charge * 285 : 70;
  const endWorld = {
    x: currentPlatform.x + targetWorld.x * distance,
    y: currentPlatform.y + targetWorld.y * distance,
  };
  const end = worldToScreen(endWorld);

  ctx.save();
  ctx.globalAlpha = state.mode === "charging" ? 0.88 : 0.25;
  ctx.strokeStyle = "#2a9dff";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y - 8);
  ctx.lineTo(end.x, end.y - 8);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#2a9dff";
  ctx.beginPath();
  ctx.arc(end.x, end.y - 8, state.mode === "charging" ? 7 : 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (state.mode === "charging") {
    drawPowerBar();
  }
}

function drawPowerBar() {
  const w = Math.min(260, canvasCssWidth * 0.68);
  const x = (canvasCssWidth - w) / 2;
  const y = 22;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.64)";
  roundRect(x, y, w, 16, 999);
  ctx.fill();

  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, "#7de9e5");
  g.addColorStop(0.65, "#ffcf66");
  g.addColorStop(1, "#ff8eb8");
  ctx.fillStyle = g;
  roundRect(x, y, w * state.charge, 16, 999);
  ctx.fill();

  ctx.strokeStyle = "rgba(32,49,69,0.1)";
  ctx.lineWidth = 1;
  roundRect(x, y, w, 16, 999);
  ctx.stroke();
  ctx.restore();
}

function drawCat() {
  const s = worldToScreen(player);
  const jumpHeight = state.mode === "jumping" ? Math.max(0, currentPlatform.y - player.y) : 0;

  ctx.save();

  ctx.fillStyle = `rgba(45, 73, 105, ${state.mode === "jumping" ? 0.13 : 0.18})`;
  ctx.beginPath();
  ctx.ellipse(s.x + 6, s.y + 16 + jumpHeight * 0.08, 36, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(s.x, s.y - 60);
  ctx.rotate(player.rotation);
  ctx.scale(1 + (1 - player.squash) * 0.25, player.squash);

  const size = clamp(canvasCssWidth * 0.22, 78, 116);
  const ratio = catImg.naturalHeight ? catImg.naturalWidth / catImg.naturalHeight : 0.72;
  const w = size * ratio;
  const h = size;

  ctx.shadowColor = "rgba(48, 83, 122, 0.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 12;

  if (catImg.complete && catImg.naturalWidth > 0) {
    ctx.drawImage(catImg, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawParticles() {
  for (const p of state.particles) {
    const s = worldToScreen(p);
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, canvasCssHeight);
  g.addColorStop(0, "#bdeeff");
  g.addColorStop(0.5, "#f7fbff");
  g.addColorStop(1, "#eaf4ff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvasCssWidth, canvasCssHeight);

  for (const c of state.clouds) {
    drawCloud(c.x, c.y, c.s, c.a);
  }

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 18; i++) {
    const x = (i * 83 + performance.now() * 0.012) % (canvasCssWidth + 100) - 50;
    const y = 70 + ((i * 47) % Math.max(120, canvasCssHeight * 0.55));
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGuideText() {
  if (state.mode !== "play") return;
  ctx.save();
  ctx.fillStyle = "rgba(32,49,69,0.62)";
  ctx.font = "600 15px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("按住蓄力，松手起跳", canvasCssWidth / 2, canvasCssHeight - 28);
  ctx.restore();
}

function roundRect(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate(rand(-state.shake, state.shake) * 0.22, rand(-state.shake, state.shake) * 0.22);
  }

  drawBackground();

  const orderedPlatforms = [...platforms].sort((a, b) => a.y - b.y);
  for (const p of orderedPlatforms) {
    drawPlatform(p, p === currentPlatform, p === nextPlatform);
  }

  drawTrajectory();
  drawParticles();
  drawCat();
  drawGuideText();

  ctx.restore();
}

function loop(now) {
  const dt = Math.min(0.033, (now - state.last) / 1000 || 0);
  state.last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

function pointerDown(e) {
  e.preventDefault();
  if (state.mode === "ready" || state.mode === "gameover") return;
  startCharge();
}

function pointerUp(e) {
  e.preventDefault();
  releaseJump();
}

canvas.addEventListener("pointerdown", pointerDown, { passive: false });
canvas.addEventListener("pointerup", pointerUp, { passive: false });
canvas.addEventListener("pointercancel", pointerUp, { passive: false });
canvas.addEventListener("pointerleave", (e) => {
  if (state.mode === "charging") pointerUp(e);
}, { passive: false });

window.addEventListener("resize", resize);
window.addEventListener("contextmenu", (e) => e.preventDefault());

startBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  resetGame();
});

soundBtn.addEventListener("click", async (e) => {
  e.stopPropagation();
  state.muted = !state.muted;
  soundBtn.textContent = state.muted ? "🔇" : "🔊";
  if (!state.muted && state.audioCtx && state.audioCtx.state === "suspended") {
    await state.audioCtx.resume();
  }
  pulse("start");
});

document.addEventListener("visibilitychange", () => {
  state.last = performance.now();
});

resize();
updateHud();
showScreen("准备起跳", "按住屏幕蓄力，松手让猫咪跳到下一个平台。越接近中心，得分越高。", "开始游戏");
requestAnimationFrame(loop);
