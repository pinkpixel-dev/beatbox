import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;

const AUDIO_BAND_GROUPS = 180;
const BASE_RADIUS_FACTOR = 0.22;
const MAX_SHOCKWAVES = 8;
const DEFAULT_SENSITIVITY = 1.4;

interface BeatDetectorState {
  history: number[];
  threshold: number;
  lastBeatMs: number;
  beatIntensity: number;
}

// ─── SHOCKWAVE ────────────────────────────────────────────────────────────────

class Shockwave {
  public radius = 0;
  public readonly maxRadius: number;
  public life = 1;
  public readonly hue = 180 + Math.random() * 100;

  public constructor(
    public readonly x: number,
    public readonly y: number,
    public readonly intensity: number
  ) {
    this.maxRadius = 180 + intensity * 260;
  }

  public update(): boolean {
    this.radius += 12 + this.intensity * 18;
    this.life -= 0.025;
    return this.life > 0.02 && this.radius < this.maxRadius;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = `hsla(${this.hue}, 100%, 70%, ${this.life * this.intensity * 0.9})`;
    ctx.lineWidth = 2.5 + this.intensity * 4;
    ctx.shadowBlur = 18;
    ctx.shadowColor = `hsl(${this.hue}, 100%, 60%)`;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, TAU);
    ctx.stroke();

    const trailRadius = Math.max(1, this.radius - 22);
    ctx.strokeStyle = `hsla(${this.hue + 20}, 100%, 80%, ${this.life * this.intensity * 0.35})`;
    ctx.lineWidth = 1;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, trailRadius, 0, TAU);
    ctx.stroke();

    ctx.shadowBlur = 0;
  }
}

// ─── RADIAL SPOKE ─────────────────────────────────────────────────────────────

class RadialSpoke {
  public currentLen = 0;
  public targetLen = 0;
  public beatBounce = 0;
  public beatScale = 1;
  public lastBeatTime = -999;

  public constructor(
    public readonly index: number,
    public readonly total: number,
    public readonly angle: number,
    public readonly cx: number,
    public readonly cy: number,
    public readonly baseRadius: number
  ) {}

  public update(
    audioBands: Float32Array,
    timeSeconds: number,
    beatHit: boolean,
    beatIntensity: number
  ): void {
    const bandVal = sampleBand(audioBands, this.index, this.total);
    const activity = Math.min(bandVal * DEFAULT_SENSITIVITY, 1.5);

    if (beatHit && timeSeconds - this.lastBeatTime > 0.1) {
      this.lastBeatTime = timeSeconds;
      this.beatBounce = beatIntensity * 55;
      this.beatScale = 1 + beatIntensity * 0.6;
    }

    this.beatBounce *= 0.82;
    this.beatScale += (1 - this.beatScale) * 0.14;

    const rawLen = (activity * this.baseRadius * 2.0 + this.beatBounce) * this.beatScale;

    // Clamp total spoke reach so it stays inside the visible scene.
    const safeOuterRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.48;
    const maxLen = Math.max(0, safeOuterRadius - this.baseRadius);

    this.targetLen = Math.min(rawLen, maxLen);
    this.currentLen += (this.targetLen - this.currentLen) * 0.28;
  }

  public draw(ctx: CanvasRenderingContext2D, timeSeconds: number): void {
    const len = Math.max(0, this.currentLen);
    if (len < 0.5) {
      return;
    }

    const hue = (this.index / this.total) * 360 + timeSeconds * 18;
    const activity = clamp(len / (this.baseRadius * 2.0), 0, 1);
    const alpha = 0.55 + activity * 0.45;

    const x0 = this.cx + Math.cos(this.angle) * this.baseRadius;
    const y0 = this.cy + Math.sin(this.angle) * this.baseRadius;
    const x1 = this.cx + Math.cos(this.angle) * (this.baseRadius + len);
    const y1 = this.cy + Math.sin(this.angle) * (this.baseRadius + len);

    const mx0 = this.cx - Math.cos(this.angle) * this.baseRadius;
    const my0 = this.cy - Math.sin(this.angle) * this.baseRadius;
    const mx1 = this.cx - Math.cos(this.angle) * (this.baseRadius + len);
    const my1 = this.cy - Math.sin(this.angle) * (this.baseRadius + len);

    ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
    ctx.shadowBlur = 6 + activity * 14;
    ctx.lineWidth = 2 + activity * 2.5;

    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, `hsla(${hue}, 100%, 50%, ${alpha * 0.8})`);
    gradient.addColorStop(0.6, `hsla(${hue + 25}, 100%, 70%, ${alpha})`);
    gradient.addColorStop(1, `hsla(${hue + 45}, 100%, 85%, ${alpha * 0.4})`);

    ctx.strokeStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const mGradient = ctx.createLinearGradient(mx0, my0, mx1, my1);
    mGradient.addColorStop(0, `hsla(${hue}, 100%, 50%, ${alpha * 0.8})`);
    mGradient.addColorStop(0.6, `hsla(${hue + 25}, 100%, 70%, ${alpha})`);
    mGradient.addColorStop(1, `hsla(${hue + 45}, 100%, 85%, ${alpha * 0.4})`);

    ctx.strokeStyle = mGradient;
    ctx.beginPath();
    ctx.moveTo(mx0, my0);
    ctx.lineTo(mx1, my1);
    ctx.stroke();

    if (activity > 0.3) {
      const dotAlpha = activity * 0.9;
      ctx.shadowBlur = 20 + activity * 20;
      ctx.fillStyle = `hsla(${hue + 30}, 100%, 88%, ${dotAlpha})`;
      ctx.beginPath();
      ctx.arc(x1, y1, 1.5 + activity * 3, 0, TAU);
      ctx.fill();

      ctx.fillStyle = `hsla(${hue + 30}, 100%, 88%, ${dotAlpha})`;
      ctx.beginPath();
      ctx.arc(mx1, my1, 1.5 + activity * 3, 0, TAU);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
  }
}

// ─── MAIN VISUALIZER CLASS ─────────────────────────────────────────────────────

class RadialVoidVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private spokes: RadialSpoke[] = [];
  private shockwaves: Shockwave[] = [];

  private readonly beatDetector: BeatDetectorState = {
    history: [],
    threshold: 0,
    lastBeatMs: 0,
    beatIntensity: 0
  };

  private globalRotation = 0;
  private globalPulse = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {}

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.rebuildScene();
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, isPlaying, time } = frame;
    const timeSeconds = time * 0.001;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    const audioBands = makeFrequencyBands(frequencyData, AUDIO_BAND_GROUPS, timeSeconds, isPlaying);
    const beatHit = detectBeat(this.beatDetector, frequencyData, time);
    const bass = average(audioBands.slice(0, 8));
    const mid = average(audioBands.slice(8, 32));
    const avgIntensity = (bass + mid) * 0.5;

    this.globalPulse += 0.018 + this.beatDetector.beatIntensity * 0.06;
    this.globalRotation += 0.0008 + bass * 0.002;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, avgIntensity, bass, timeSeconds, this.globalPulse, this.beatDetector.beatIntensity);

    for (let i = 0; i < this.shockwaves.length; i += 1) {
      this.shockwaves[i]?.draw(ctx);
    }

    for (let i = 0; i < this.spokes.length; i += 1) {
      this.spokes[i]?.update(audioBands, timeSeconds, beatHit, this.beatDetector.beatIntensity);
    }

    this.shockwaves = this.shockwaves.filter((w) => w.update());

    ctx.save();
    ctx.translate(SCENE_WIDTH * 0.5, SCENE_HEIGHT * 0.5);
    ctx.rotate(this.globalRotation);
    ctx.translate(-SCENE_WIDTH * 0.5, -SCENE_HEIGHT * 0.5);

    for (let i = 0; i < this.spokes.length; i += 1) {
      this.spokes[i]?.draw(ctx, timeSeconds);
    }

    ctx.restore();

    drawInnerRing(ctx, bass, timeSeconds, this.beatDetector.beatIntensity);
    drawCenterCore(ctx, bass, mid, timeSeconds, this.beatDetector.beatIntensity);
    drawVignette(ctx);

    ctx.restore();

    if (beatHit && this.shockwaves.length < MAX_SHOCKWAVES) {
      this.shockwaves.push(
        new Shockwave(SCENE_WIDTH * 0.5, SCENE_HEIGHT * 0.5, this.beatDetector.beatIntensity)
      );
    }
  }

  public dispose(): void {
    this.spokes.length = 0;
    this.shockwaves.length = 0;
    this.beatDetector.history.length = 0;
  }

  private rebuildScene(): void {
    this.spokes.length = 0;

    const baseRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * BASE_RADIUS_FACTOR;
    const cx = SCENE_WIDTH * 0.5;
    const cy = SCENE_HEIGHT * 0.5;

    const halfCount = Math.floor(AUDIO_BAND_GROUPS / 2);

    for (let i = 0; i < halfCount; i += 1) {
      const angle = (i / halfCount) * Math.PI - Math.PI * 0.5;
      this.spokes.push(new RadialSpoke(i, halfCount, angle, cx, cy, baseRadius));
    }
  }
}

// ─── DRAW HELPERS ─────────────────────────────────────────────────────────────

function drawBackground(
  ctx: CanvasRenderingContext2D,
  avgIntensity: number,
  bass: number,
  time: number,
  globalPulse: number,
  beatIntensity: number
): void {
  const bgHue = 195 + avgIntensity * 80;

  ctx.fillStyle = 'rgba(3, 3, 8, 0.22)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const centerGradient = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    Math.max(SCENE_WIDTH, SCENE_HEIGHT) * 0.52
  );
  centerGradient.addColorStop(
    0,
    `hsla(${bgHue}, 70%, 16%, ${avgIntensity * 0.22 + beatIntensity * 0.14})`
  );
  centerGradient.addColorStop(0.5, `hsla(${bgHue}, 55%, 10%, ${avgIntensity * 0.1})`);
  centerGradient.addColorStop(1, 'rgba(3, 3, 8, 0)');

  ctx.fillStyle = centerGradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.05 + bass * 0.06;

  const orbCount = 3;
  for (let i = 0; i < orbCount; i += 1) {
    const angle = (i / orbCount) * TAU + time * 0.06 + globalPulse * 0.1;
    const dist = 100 + i * 50 + Math.sin(globalPulse + i * 1.3) * 25;
    const x = SCENE_WIDTH * 0.5 + Math.cos(angle) * dist;
    const y = SCENE_HEIGHT * 0.5 + Math.sin(angle * 1.15) * (80 + i * 18);
    const r = 130 + i * 35 + bass * 80;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `hsla(${185 + i * 40}, 100%, 58%, 0.3)`);
    glow.addColorStop(0.45, `hsla(${215 + i * 30}, 100%, 48%, 0.1)`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawInnerRing(
  ctx: CanvasRenderingContext2D,
  bass: number,
  time: number,
  beatIntensity: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const baseRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * BASE_RADIUS_FACTOR;

  ctx.strokeStyle = `rgba(0, 245, 255, ${0.08 + bass * 0.12})`;
  ctx.lineWidth = 1;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius, 0, TAU);
  ctx.stroke();

  if (beatIntensity > 0.05) {
    const ringRadius = baseRadius * (1 + beatIntensity * 0.08);
    ctx.strokeStyle = `rgba(0, 245, 255, ${beatIntensity * 0.5})`;
    ctx.lineWidth = 1.5 + beatIntensity * 3;
    ctx.shadowBlur = 12 + beatIntensity * 20;
    ctx.shadowColor = 'rgba(0, 245, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.12);

  const ticks = 24;
  for (let i = 0; i < ticks; i += 1) {
    const angle = (i / ticks) * TAU;
    const isLong = i % 6 === 0;
    const inner = baseRadius - (isLong ? 10 : 5);
    const outer = baseRadius + (isLong ? 10 : 5);
    const alpha = isLong ? 0.35 + bass * 0.3 : 0.12 + bass * 0.1;

    ctx.strokeStyle = `rgba(0, 245, 255, ${alpha})`;
    ctx.lineWidth = isLong ? 1.5 : 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCenterCore(
  ctx: CanvasRenderingContext2D,
  bass: number,
  mid: number,
  time: number,
  beatIntensity: number
): void {
  const x = SCENE_WIDTH * 0.5;
  const y = SCENE_HEIGHT * 0.5;
  const pulse = 1 + bass * 0.4 + Math.sin(time * 2.4) * 0.05 + beatIntensity * 0.15;
  const coreRadius = 42 * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(x, y, 0, x, y, coreRadius * 5);
  glow.addColorStop(0, `hsla(${195 + mid * 80}, 100%, 94%, 0.75)`);
  glow.addColorStop(0.15, `hsla(${215 + bass * 90}, 100%, 68%, 0.5)`);
  glow.addColorStop(0.45, `hsla(${240 + beatIntensity * 50}, 100%, 52%, 0.2)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, coreRadius * 5, 0, TAU);
  ctx.fill();

  for (let i = 0; i < 3; i += 1) {
    const ringRadius = coreRadius + i * 16 + Math.sin(time * (1.5 + i * 0.4)) * 5;
    ctx.strokeStyle = `hsla(${188 + i * 28 + mid * 55}, 100%, ${63 + i * 6}%, ${0.22 + bass * 0.28})`;
    ctx.lineWidth = 3.5 - i * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.16,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.74
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.7, 'rgba(0,0,0,0.06)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.45)');

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

// ─── AUDIO UTILITIES ──────────────────────────────────────────────────────────

function makeFrequencyBands(
  frequencyData: Uint8Array,
  count: number,
  time: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(count);

  if (!isPlaying || frequencyData.length === 0) {
    for (let i = 0; i < count; i += 1) {
      out[i] = clamp(0.06 + 0.05 * Math.sin(time * 1.6 + i * 0.22), 0, 1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / count));
  for (let i = 0; i < count; i += 1) {
    let max = 0;
    const start = i * step;
    const end = Math.min(frequencyData.length, start + step);

    for (let j = start; j < end; j += 1) {
      if ((frequencyData[j] ?? 0) > max) {
        max = frequencyData[j] ?? 0;
      }
    }

    out[i] = max / 255;
  }

  return out;
}

function detectBeat(
  beatDetector: BeatDetectorState,
  frequencyData: Uint8Array,
  timeMs: number
): boolean {
  if (frequencyData.length === 0) {
    beatDetector.beatIntensity *= 0.92;
    return false;
  }

  const bassWindow = Math.min(10, frequencyData.length);
  let bass = 0;
  for (let i = 0; i < bassWindow; i += 1) {
    bass += frequencyData[i] ?? 0;
  }
  bass /= Math.max(1, bassWindow);

  beatDetector.history.push(bass);
  if (beatDetector.history.length > 30) {
    beatDetector.history.shift();
  }

  const avg = average(beatDetector.history);
  beatDetector.threshold = avg * 1.3;

  if (bass > beatDetector.threshold && timeMs - beatDetector.lastBeatMs > 200) {
    beatDetector.lastBeatMs = timeMs;
    beatDetector.beatIntensity = Math.min((bass - beatDetector.threshold) / 100, 1);
    return true;
  }

  beatDetector.beatIntensity *= 0.92;
  return false;
}

function sampleBand(audioBands: Float32Array, index: number, total: number): number {
  if (audioBands.length === 0) {
    return 0;
  }

  const freqRange = Math.max(1, Math.floor(audioBands.length / 3));
  const startIdx = Math.floor((index / total) * freqRange);

  let sum = 0;
  let count = 0;
  for (let i = 0; i < 4; i += 1) {
    const value = audioBands[startIdx + i];
    if (value !== undefined) {
      sum += value;
      count += 1;
    }
  }

  return count > 0 ? sum / count : 0;
}

function average(values: ArrayLike<number>): number {
  if (values.length === 0) {
    return 0;
  }

  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i] ?? 0;
  }
  return sum / values.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// ─── MODULE EXPORT ────────────────────────────────────────────────────────────

export const radialVoidVisualizer: VisualizerModule = {
  id: 'radial-void',
  name: 'Radial Void',
  tags: ['radial', 'spectrum', 'symmetric', 'neon', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new RadialVoidVisualizer(canvas)
};
