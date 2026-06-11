const canvas = document.getElementById("research-canvas");
const ctx = canvas.getContext("2d", { alpha: true });
const cursorField = document.querySelector(".cursor-field");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  width: 0,
  height: 0,
  ratio: 1,
  time: 0,
  scroll: 0,
  targetScroll: 0,
  mouseX: 0.5,
  mouseY: 0.5,
  dataPoints: [],
  molecules: [],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function resizeCanvas() {
  state.ratio = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.floor(state.width * state.ratio);
  canvas.height = Math.floor(state.height * state.ratio);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.ratio, 0, 0, state.ratio, 0, 0);
  seedScene();
}

function seedScene() {
  const dataCount = Math.min(58, Math.max(28, Math.floor(state.width / 28)));
  const moleculeCount = Math.min(44, Math.max(26, Math.floor(state.width / 32)));

  state.dataPoints = Array.from({ length: dataCount }, (_, index) => ({
    x: (index * 0.61803398875) % 1,
    y: Math.random() * 0.74 + 0.08,
    phase: Math.random() * Math.PI * 2,
    size: 0.8 + Math.random() * 1.8,
  }));

  state.molecules = Array.from({ length: moleculeCount }, (_, index) => {
    const column = index % 11;
    const row = Math.floor(index / 11);
    return {
      x: 0.08 + column * 0.084 + (Math.random() - 0.5) * 0.035,
      y: 0.16 + row * 0.13 + (Math.random() - 0.5) * 0.035,
      r: 1.3 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
    };
  });
}

function updateScroll() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  state.targetScroll = window.scrollY / maxScroll;
}

function strokeLine(x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawTerrainContours(progress) {
  ctx.save();
  ctx.globalAlpha = 0.34 * (1 - clamp((progress - 0.56) / 0.28, 0, 0.75));
  ctx.lineWidth = 1;
  for (let band = 0; band < 9; band += 1) {
    const yBase = state.height * (0.2 + band * 0.075);
    const gradient = ctx.createLinearGradient(0, yBase, state.width, yBase);
    gradient.addColorStop(0, "rgba(122, 242, 189, 0)");
    gradient.addColorStop(0.28, "rgba(122, 242, 189, 0.34)");
    gradient.addColorStop(0.68, "rgba(100, 216, 255, 0.26)");
    gradient.addColorStop(1, "rgba(122, 242, 189, 0)");
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    for (let x = -20; x <= state.width + 20; x += 18) {
      const y =
        yBase +
        Math.sin(x * 0.011 + band * 0.7 + state.time * 0.00018) * (14 + band * 1.4) +
        Math.sin(x * 0.023 + band) * 4;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSolarAndParkLayer(progress) {
  const visibility = 0.42 * (1 - clamp((progress - 0.66) / 0.24, 0, 0.9));
  ctx.save();
  ctx.globalAlpha = visibility;

  const panelW = Math.min(78, state.width * 0.075);
  const panelH = 19;
  const startX = state.width * 0.06;
  const startY = state.height * 0.62;
  ctx.strokeStyle = "rgba(100, 216, 255, 0.34)";
  ctx.fillStyle = "rgba(28, 112, 119, 0.16)";
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const x = startX + col * (panelW + 8) + row * 12;
      const y = startY + row * (panelH + 7);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + panelW, y + 5);
      ctx.lineTo(x + panelW - 9, y + panelH);
      ctx.lineTo(x - 9, y + panelH - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      strokeLine(x + panelW * 0.48, y + 3, x + panelW * 0.38, y + panelH - 2, "rgba(100, 216, 255, 0.18)");
    }
  }

  const parkGradient = ctx.createRadialGradient(state.width * 0.32, state.height * 0.68, 0, state.width * 0.32, state.height * 0.68, state.width * 0.24);
  parkGradient.addColorStop(0, "rgba(122, 242, 189, 0.23)");
  parkGradient.addColorStop(0.55, "rgba(48, 207, 178, 0.08)");
  parkGradient.addColorStop(1, "rgba(48, 207, 178, 0)");
  ctx.fillStyle = parkGradient;
  ctx.beginPath();
  ctx.ellipse(state.width * 0.32, state.height * 0.68, state.width * 0.22, state.height * 0.085, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEnvironmentalGrid(progress) {
  const horizon = state.height * (0.58 - progress * 0.12);
  const mouseShift = (state.mouseX - 0.5) * 30;
  ctx.save();
  ctx.globalAlpha = 0.44 - progress * 0.1;
  ctx.strokeStyle = "rgba(122, 242, 189, 0.48)";
  ctx.lineWidth = 1;

  for (let x = -120; x < state.width + 120; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x + mouseShift, horizon);
    ctx.lineTo((x - state.width / 2) * 1.65 + state.width / 2 + mouseShift, state.height);
    ctx.stroke();
  }

  for (let i = 0; i < 15; i += 1) {
    const y = horizon + Math.pow(i / 14, 1.72) * (state.height - horizon);
    ctx.globalAlpha = (0.34 - progress * 0.08) * (1 - i / 22);
    strokeLine(0, y, state.width, y, "rgba(100, 216, 255, 0.44)");
  }

  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = "rgba(216, 201, 135, 0.4)";
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    const y = state.height * (0.2 + i * 0.09);
    for (let x = 0; x <= state.width; x += 36) {
      const offset = Math.sin(x * 0.013 + i + state.time * 0.00025) * 10;
      if (x === 0) ctx.moveTo(x, y + offset);
      else ctx.lineTo(x, y + offset);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawCity(progress) {
  const urban = clamp((progress + 0.08) / 0.38, 0, 1);
  const molecularFade = clamp((progress - 0.48) / 0.32, 0, 1);
  const base = state.height * (0.72 - molecularFade * 0.05);
  const buildingCount = Math.max(16, Math.floor(state.width / 74));

  ctx.save();
  ctx.globalAlpha = 0.32 + urban * 0.34 - molecularFade * 0.16;
  ctx.fillStyle = "rgba(5, 22, 26, 0.96)";
  ctx.strokeStyle = "rgba(122, 242, 189, 0.28)";
  ctx.lineWidth = 1;

  for (let i = 0; i < buildingCount; i += 1) {
    const segment = state.width / buildingCount;
    const x = i * segment + 3;
    const h = (42 + (i % 5) * 20 + Math.sin(i * 1.8) * 16) * (0.8 + urban * 0.5);
    const w = segment * (0.58 + (i % 3) * 0.08);
    const y = base - h;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    const windowColor = i % 6 === 0 ? "rgba(216, 201, 135, 0.62)" : "rgba(100, 216, 255, 0.52)";
    ctx.fillStyle = windowColor;
    for (let wy = y + 14; wy < base - 10; wy += 20) {
      if ((wy + i * 13) % 4 < 2.2) ctx.fillRect(x + w * 0.18, wy, w * 0.14, 2.5);
      if ((wy + i * 17) % 5 < 2.2) ctx.fillRect(x + w * 0.58, wy, w * 0.14, 2.5);
    }
    ctx.fillStyle = "rgba(5, 22, 26, 0.96)";
  }

  ctx.globalAlpha = 0.18 + urban * 0.38;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i += 1) {
    const y = base + 20 + i * 19;
    ctx.strokeStyle = i % 2 ? "rgba(122, 242, 189, 0.58)" : "rgba(100, 216, 255, 0.46)";
    ctx.beginPath();
    for (let x = -60; x <= state.width + 60; x += 42) {
      const wave = Math.sin(x * 0.012 + i * 1.1 + state.time * 0.00035) * 7;
      if (x === -60) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function drawGreenCorridors(progress) {
  const visibility = (0.3 + clamp((progress - 0.08) / 0.35, 0, 0.7)) * (1 - clamp((progress - 0.74) / 0.22, 0, 0.75));
  if (visibility <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = visibility * 0.42;
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = state.height * (0.38 + i * 0.075);
    const gradient = ctx.createLinearGradient(0, y, state.width, y);
    gradient.addColorStop(0, "rgba(122, 242, 189, 0)");
    gradient.addColorStop(0.22, "rgba(122, 242, 189, 0.55)");
    gradient.addColorStop(0.62, "rgba(100, 216, 255, 0.42)");
    gradient.addColorStop(1, "rgba(122, 242, 189, 0)");
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    for (let x = 0; x <= state.width; x += 36) {
      const sway = Math.sin(x * 0.009 + i + state.time * 0.00022) * 16;
      if (x === 0) ctx.moveTo(x, y + sway);
      else ctx.lineTo(x, y + sway);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawDataPoints(progress) {
  ctx.save();
  const visibility = 0.36 + clamp(1 - progress * 1.2, 0, 1) * 0.32;
  for (const point of state.dataPoints) {
    const x = point.x * state.width + (state.mouseX - 0.5) * 22;
    const y = point.y * state.height + Math.sin(state.time * 0.00045 + point.phase) * 8;
    const pulse = 0.7 + Math.sin(state.time * 0.001 + point.phase) * 0.3;
    ctx.globalAlpha = visibility * pulse;
    ctx.fillStyle = point.phase > Math.PI ? "rgba(122, 242, 189, 0.72)" : "rgba(100, 216, 255, 0.62)";
    ctx.beginPath();
    ctx.arc(x, y, point.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDNAHelix(progress) {
  const visibility = clamp((progress - 0.35) / 0.32, 0, 1);
  if (visibility <= 0.01) return;

  const centerX = state.width * (0.68 + (state.mouseX - 0.5) * 0.025);
  const top = state.height * 0.1;
  const height = state.height * 0.76;
  const amplitude = Math.min(78, state.width * 0.08);

  ctx.save();
  ctx.globalAlpha = visibility * 0.58;
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(100, 216, 255, 0.52)";

  for (let strand = 0; strand < 2; strand += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 150; i += 1) {
      const t = i / 150;
      const phase = t * Math.PI * 7 + strand * Math.PI + state.time * 0.00035;
      const x = centerX + Math.sin(phase) * amplitude;
      const y = top + t * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(122, 242, 189, 0.34)";
  for (let i = 0; i <= 28; i += 1) {
    const t = i / 28;
    const phase = t * Math.PI * 7 + state.time * 0.00035;
    const y = top + t * height;
    const x1 = centerX + Math.sin(phase) * amplitude;
    const x2 = centerX + Math.sin(phase + Math.PI) * amplitude;
    strokeLine(x1, y, x2, y, "rgba(122, 242, 189, 0.28)", 1);
  }
  ctx.restore();
}

function drawMolecularNetwork(progress) {
  const visibility = clamp((progress - 0.42) / 0.34, 0, 1);
  if (visibility <= 0.01) return;

  const offsetX = (state.mouseX - 0.5) * 34;
  const offsetY = (state.mouseY - 0.5) * 22;
  const points = state.molecules.map((node) => {
    const drift = Math.sin(state.time * 0.00038 + node.phase) * 0.012;
    return {
      x: (node.x + drift) * state.width + offsetX,
      y: (node.y - drift * 0.6) * state.height + offsetY,
      r: node.r,
    };
  });

  ctx.save();
  ctx.globalAlpha = visibility * 0.68;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const a = points[i];
      const b = points[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 135) {
        const alpha = clamp(0.25 - d / 620, 0.02, 0.2);
        strokeLine(a.x, a.y, b.x, b.y, `rgba(122, 242, 189, ${alpha})`, 1);
      }
    }
  }

  for (const point of points) {
    const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, point.r * 6);
    gradient.addColorStop(0, "rgba(244, 251, 248, 0.82)");
    gradient.addColorStop(0.42, "rgba(122, 242, 189, 0.5)");
    gradient.addColorStop(1, "rgba(100, 216, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, point.r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSequenceGraph(progress) {
  const visibility = clamp((progress - 0.5) / 0.28, 0, 1);
  if (visibility <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = visibility * 0.38;
  const right = state.width * 0.92;
  const top = state.height * 0.16;
  const cell = Math.min(34, state.width * 0.035);
  const letters = ["A", "T", "C", "G"];
  ctx.font = "700 10px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const x = right - col * cell;
      const y = top + row * cell * 0.78 + Math.sin(state.time * 0.0005 + col) * 2;
      ctx.strokeStyle = "rgba(216, 201, 135, 0.18)";
      ctx.strokeRect(x - cell * 0.34, y - cell * 0.24, cell * 0.68, cell * 0.48);
      ctx.fillStyle = (row + col) % 3 === 0 ? "rgba(122, 242, 189, 0.6)" : "rgba(100, 216, 255, 0.52)";
      ctx.fillText(letters[(row + col) % letters.length], x, y);
    }
  }
  ctx.restore();
}

function drawFrame() {
  if (!prefersReducedMotion) state.time += 16;
  state.scroll += (state.targetScroll - state.scroll) * 0.08;

  ctx.clearRect(0, 0, state.width, state.height);
  drawTerrainContours(state.scroll);
  drawEnvironmentalGrid(state.scroll);
  drawSolarAndParkLayer(state.scroll);
  drawCity(state.scroll);
  drawGreenCorridors(state.scroll);
  drawDataPoints(state.scroll);
  drawDNAHelix(state.scroll);
  drawMolecularNetwork(state.scroll);
  drawSequenceGraph(state.scroll);

  requestAnimationFrame(drawFrame);
}

function setupReveals() {
  const revealElements = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.16 }
  );
  revealElements.forEach((element) => observer.observe(element));
}

function setupProjectHover() {
  for (const card of document.querySelectorAll(".project-card")) {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--card-x", `${event.clientX - rect.left}px`);
      card.style.setProperty("--card-y", `${event.clientY - rect.top}px`);
    });
  }
}

window.addEventListener("resize", resizeCanvas, { passive: true });
window.addEventListener("scroll", updateScroll, { passive: true });
window.addEventListener(
  "pointermove",
  (event) => {
    state.mouseX = event.clientX / Math.max(1, window.innerWidth);
    state.mouseY = event.clientY / Math.max(1, window.innerHeight);
    if (cursorField && !prefersReducedMotion) {
      cursorField.style.opacity = "1";
      cursorField.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    }
  },
  { passive: true }
);

resizeCanvas();
updateScroll();
setupReveals();
setupProjectHover();
drawFrame();
