import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;

const STAR_COUNT = 500;

// Cold (default) star colours — white / blue-white
const COLD_COLORS: ReadonlyArray<[number, number, number]> = [
  [255, 255, 255],
  [220, 230, 255],
  [200, 215, 255],
  [240, 240, 255],
];

// Hot (beat-flash) star colours — gold, pink, sky-blue, mint
const HOT_COLORS: ReadonlyArray<[number, number, number]> = [
  [245, 200, 66],
  [255, 180, 220],
  [160, 196, 255],
  [180, 255, 200],
];

interface Star {
  x: number;
  y: number;
  baseSize: number;
  size: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  colorIdx: number;
  hotColorIdx: number;
  hot: boolean;
  hotTimer: number;
  beatPulse: number;
  glowSize: number;
  freqBin: number;
}

interface Shooter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  len: number;
  color: [number, number, number];
}

// ─── Beat-detection state (per-instance) ─────────────────────────────────────
interface BeatState {
  energyHistory: number[];
  lastBeatTime: number;
  readonly cooldownMs: number;
}

function createBeatState(): BeatState {
  return { energyHistory: [], lastBeatTime: 0, cooldownMs: 200 };
}

function detectBeat(freqData: Uint8Array, state: BeatState): { isBeat: boolean; energy: number } {
  let energy = 0;
  const bassLen = 20;
  for (let i = 0; i < bassLen; i += 1) {
    energy += (freqData[i] ?? 0) / 255;
  }
  energy /= bassLen;

  state.energyHistory.push(energy);
  if (state.energyHistory.length > 43) {
    state.energyHistory.shift();
  }

  const avg = state.energyHistory.reduce((a, b) => a + b, 0) / state.energyHistory.length;
  const variance =
    state.energyHistory.reduce((a, b) => a + (b - avg) ** 2, 0) / state.energyHistory.length;
  const threshold = avg + 0.8 * Math.sqrt(variance + 0.001);

  const now = performance.now();
  const isBeat =
    energy > threshold && energy > 0.12 && now - state.lastBeatTime > state.cooldownMs;
  if (isBeat) {
    state.lastBeatTime = now;
  }
  return { isBeat, energy };
}

// ─── Factory helpers ──────────────────────────────────────────────────────────

function createStar(): Star {
  return {
    x: Math.random() * SCENE_WIDTH,
    y: Math.random() * SCENE_HEIGHT,
    baseSize: Math.random() * 1.5 + 0.3,
    size: 0,
    alpha: 0,
    twinkleSpeed: Math.random() * 0.015 + 0.003,
    twinklePhase: Math.random() * Math.PI * 2,
    colorIdx: Math.floor(Math.random() * COLD_COLORS.length),
    hotColorIdx: Math.floor(Math.random() * HOT_COLORS.length),
    hot: false,
    hotTimer: 0,
    beatPulse: 0,
    glowSize: 0,
    freqBin: Math.floor(Math.random() * 512),
  };
}

function createShooter(energy: number): Shooter {
  const angle =
    ((Math.random() * 30 + 10) * Math.PI) / 180 * (Math.random() < 0.5 ? 1 : -1);
  const speed = 8 + Math.random() * 8 + energy * 12;
  return {
    x: Math.random() * SCENE_WIDTH,
    y: Math.random() * SCENE_HEIGHT * 0.6,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed + 1,
    life: 1.0,
    decay: 0.018 + Math.random() * 0.012,
    len: 80 + Math.random() * 120,
    color: HOT_COLORS[Math.floor(Math.random() * HOT_COLORS.length)] as [number, number, number],
  };
}

// ─── Per-frame update helpers ─────────────────────────────────────────────────

function updateStar(star: Star, energy: number, freqData: Uint8Array | null, beat: boolean): void {
  star.twinklePhase += star.twinkleSpeed;
  const twinkle = (Math.sin(star.twinklePhase) + 1) * 0.5;

  const binVal = freqData !== null ? (freqData[star.freqBin % freqData.length] ?? 0) / 255 : 0;
  const binEnergy = binVal * binVal;

  if (beat && Math.random() < 0.35) {
    star.hot = true;
    star.hotTimer = 0.6 + Math.random() * 0.6;
    star.beatPulse = 1.0;
    star.hotColorIdx = Math.floor(Math.random() * HOT_COLORS.length);
  }

  if (star.hotTimer > 0) {
    star.hotTimer -= 0.016;
    star.beatPulse = star.hotTimer / 1.2;
    if (star.hotTimer <= 0) {
      star.hot = false;
      star.beatPulse = 0;
    }
  }

  const energyBright = energy * binEnergy * 2.5;

  star.alpha = Math.min(
    1,
    Math.max(0, 0.05 + twinkle * 0.45 + energyBright * 0.4 + star.beatPulse * 0.8)
  );
  star.size = star.baseSize + energyBright * 2 + star.beatPulse * 3.5;
  star.glowSize = (energyBright * 5 + star.beatPulse * 8) * star.size;
}

function updateShooter(shooter: Shooter): void {
  shooter.x += shooter.vx;
  shooter.y += shooter.vy;
  shooter.life -= shooter.decay;
}

// ─── Draw helpers ─────────────────────────────────────────────────────────────

function drawBackdrop(ctx: CanvasRenderingContext2D, energy: number): void {
  ctx.fillStyle = `rgba(0,0,5,${0.12 + energy * 0.08})`;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawStar(ctx: CanvasRenderingContext2D, star: Star): void {
  const col = star.hot ? HOT_COLORS[star.hotColorIdx] : COLD_COLORS[star.colorIdx];
  const [r, g, b] = col as [number, number, number];

  if (star.glowSize > 1) {
    const grd = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, star.glowSize);
    grd.addColorStop(0, `rgba(${r},${g},${b},${star.alpha * 0.18})`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.glowSize, 0, Math.PI * 2);
    ctx.fillStyle = grd;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${r},${g},${b},${star.alpha})`;
  ctx.fill();

  // Cross sparkle for bright stars
  if (star.alpha > 0.7 && star.size > 1.5) {
    const arm = star.size * 3.5;
    ctx.strokeStyle = `rgba(${r},${g},${b},${star.alpha * 0.5})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(star.x - arm, star.y);
    ctx.lineTo(star.x + arm, star.y);
    ctx.moveTo(star.x, star.y - arm);
    ctx.lineTo(star.x, star.y + arm);
    ctx.stroke();
  }
}

function drawShooter(ctx: CanvasRenderingContext2D, shooter: Shooter): void {
  const [r, g, b] = shooter.color;
  const speed = Math.hypot(shooter.vx, shooter.vy);
  const tailX = shooter.x - (shooter.vx / speed) * shooter.len;
  const tailY = shooter.y - (shooter.vy / speed) * shooter.len;

  const grad = ctx.createLinearGradient(shooter.x, shooter.y, tailX, tailY);
  grad.addColorStop(0, `rgba(${r},${g},${b},${shooter.life})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shooter.x, shooter.y);
  ctx.lineTo(tailX, tailY);
  ctx.stroke();
}

function drawBeatFlash(ctx: CanvasRenderingContext2D, energy: number): void {
  const intensity = Math.min(0.06, energy * 0.08);
  ctx.fillStyle = `rgba(160,196,255,${intensity})`;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

// ─── Visualizer class ─────────────────────────────────────────────────────────

class StarfieldVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly stars: Star[] = [];
  private readonly shooters: Shooter[] = [];
  private readonly beatState: BeatState = createBeatState();

  private lastBurstTime = 0;
  private shooterCooldown = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    for (let i = 0; i < STAR_COUNT; i += 1) {
      this.stars.push(createStar());
    }
  }

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, isPlaying, time } = frame;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    // Beat detection — only when audio is active
    let energy = 0;
    let beat = false;
    if (isPlaying && frequencyData.length > 0) {
      const result = detectBeat(frequencyData, this.beatState);
      energy = result.energy;
      beat = result.isBeat;
    }

    drawBackdrop(ctx, energy);

    this.updateAndDrawStars(ctx, frequencyData, energy, beat, isPlaying);
    this.updateAndDrawShooters(ctx, energy, beat);

    if (beat) {
      drawBeatFlash(ctx, energy);
    }

    ctx.restore();

    // suppress unused-variable warning — time is available for future use
    void time;
  }

  public dispose(): void {
    this.stars.length = 0;
    this.shooters.length = 0;
    this.beatState.energyHistory.length = 0;
  }

  // ─── Private helpers ────────────────────────────────────────────

  private updateAndDrawStars(
    ctx: CanvasRenderingContext2D,
    freqData: Uint8Array,
    energy: number,
    beat: boolean,
    isPlaying: boolean
  ): void {
    if (beat && isPlaying) {
      this.triggerBurst(energy);
    }

    for (const star of this.stars) {
      updateStar(star, energy, isPlaying ? freqData : null, beat);
      drawStar(ctx, star);
    }
  }

  private updateAndDrawShooters(
    ctx: CanvasRenderingContext2D,
    energy: number,
    beat: boolean
  ): void {
    if (beat) {
      this.shooterCooldown -= 1;
      if (this.shooterCooldown <= 0 && energy > 0.4) {
        this.shooters.push(createShooter(energy));
        this.shooterCooldown = 3 + Math.floor(Math.random() * 5);
      }
    }

    for (let i = this.shooters.length - 1; i >= 0; i -= 1) {
      const shooter = this.shooters[i]!;
      updateShooter(shooter);
      drawShooter(ctx, shooter);
      if (shooter.life <= 0) {
        this.shooters.splice(i, 1);
      }
    }
  }

  private triggerBurst(energy: number): void {
    const now = performance.now();
    if (now - this.lastBurstTime < 600) {
      return;
    }
    this.lastBurstTime = now;

    const count = Math.floor(energy * 40 + 5);
    for (let i = 0; i < count; i += 1) {
      const star = this.stars[Math.floor(Math.random() * this.stars.length)];
      if (star === undefined) continue;
      star.hot = true;
      star.hotTimer = 0.8 + Math.random() * 0.8;
      star.beatPulse = 1.0;
      star.hotColorIdx = Math.floor(Math.random() * HOT_COLORS.length);
    }
  }
}

// ─── Module export ────────────────────────────────────────────────────────────

export const starfieldVisualizer: VisualizerModule = {
  id: 'starfield',
  name: 'Starfield',
  tags: ['stars', 'ambient', 'beat-reactive', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new StarfieldVisualizer(canvas),
};
