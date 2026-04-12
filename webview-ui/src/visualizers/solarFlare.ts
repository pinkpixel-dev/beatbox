import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const FFT_GROUPS = 64;
const STAR_COUNT = 110;
const FLARE_COUNT = 18;
const HEAT_WAVE_COUNT = 12;

interface Star {
  x: number;
  y: number;
  size: number;
  twinkleOffset: number;
  twinkleSpeed: number;
}

interface Flare {
  angle: number;
  width: number;
  lengthBias: number;
  speed: number;
  phase: number;
}

interface HeatWave {
  radiusOffset: number;
  thickness: number;
  speed: number;
  phase: number;
  alpha: number;
}

class SolarFlareVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly stars: Star[] = [];
  private readonly flares: Flare[] = [];
  private readonly heatWaves: HeatWave[] = [];

  private smoothedBass = 0;
  private smoothedLowMid = 0;
  private smoothedMid = 0;
  private smoothedEnergy = 0;
  private beatPulse = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.stars = createStars(STAR_COUNT);
    this.flares = createFlares(FLARE_COUNT);
    this.heatWaves = createHeatWaves(HEAT_WAVE_COUNT);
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
    const timeSeconds = time * 0.001;

    const bands = makeFrequencyBands(frequencyData, FFT_GROUPS, timeSeconds, isPlaying);
    const bass = average(bands.slice(0, 6));
    const lowMid = average(bands.slice(6, 14));
    const mid = average(bands.slice(14, 28));
    const highMid = average(bands.slice(28, 42));
    const treble = average(bands.slice(42, 56));
    const energy = average(bands);

    const transient = Math.max(0, bass - this.smoothedBass) * 2.2;
    const targetBeat = clamp(bass * 1.18 + transient + lowMid * 0.24, 0, 1);

    this.smoothedBass = envelope(this.smoothedBass, targetBeat, 0.38, 0.08);
    this.smoothedLowMid = envelope(this.smoothedLowMid, lowMid, 0.2, 0.09);
    this.smoothedMid = envelope(this.smoothedMid, mid, 0.16, 0.08);
    this.smoothedEnergy = envelope(this.smoothedEnergy, energy, 0.14, 0.07);
    this.beatPulse = Math.max(this.beatPulse * 0.9, this.smoothedBass);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, timeSeconds, this.smoothedEnergy);
    drawStars(ctx, this.stars, timeSeconds, treble);
    drawAmbientGlow(ctx, timeSeconds, this.smoothedEnergy, this.smoothedMid);

    const centerX = SCENE_WIDTH * 0.5;
    const centerY = SCENE_HEIGHT * 0.5;

    // Reduced base size so the long rays have more room and get cut off less.
    const baseSunRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.155;
    const sunRadius =
      baseSunRadius +
      this.smoothedBass * 42 +
      this.smoothedEnergy * 16 +
      Math.sin(timeSeconds * 1.4) * 3;

    drawSolarCorona(
      ctx,
      centerX,
      centerY,
      sunRadius,
      this.flares,
      timeSeconds,
      this.smoothedBass,
      this.smoothedEnergy,
      this.smoothedMid,
      highMid
    );

    drawHeatWaves(
      ctx,
      centerX,
      centerY,
      sunRadius,
      this.heatWaves,
      timeSeconds,
      this.smoothedBass,
      this.smoothedEnergy
    );

    drawSunBody(
      ctx,
      centerX,
      centerY,
      sunRadius,
      this.smoothedBass,
      this.smoothedEnergy,
      this.smoothedMid
    );

    drawSolarRing(ctx, centerX, centerY, sunRadius, this.smoothedBass, this.smoothedEnergy);
    drawInnerCore(ctx, centerX, centerY, sunRadius, this.smoothedBass, this.smoothedEnergy);
    drawSunTexture(ctx, centerX, centerY, sunRadius, timeSeconds, this.smoothedMid, treble);
    drawOuterRays(
      ctx,
      centerX,
      centerY,
      sunRadius,
      timeSeconds,
      this.smoothedBass,
      this.smoothedEnergy,
      highMid
    );

    ctx.restore();
  }

  public dispose(): void {
    this.stars.length = 0;
    this.flares.length = 0;
    this.heatWaves.length = 0;
  }
}

function createStars(count: number): Star[] {
  const stars: Star[] = [];

  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: Math.random() * SCENE_WIDTH,
      y: Math.random() * SCENE_HEIGHT,
      size: Math.random() * 2.2 + 0.6,
      twinkleOffset: Math.random() * TAU,
      twinkleSpeed: 0.3 + Math.random() * 1.2
    });
  }

  return stars;
}

function createFlares(count: number): Flare[] {
  const flares: Flare[] = [];

  for (let i = 0; i < count; i += 1) {
    flares.push({
      angle: (i / count) * TAU + Math.random() * 0.25,
      width: 0.16 + Math.random() * 0.2,
      lengthBias: 1 + Math.random() * 1.15,
      speed: 0.35 + Math.random() * 1.1,
      phase: Math.random() * TAU
    });
  }

  return flares;
}

function createHeatWaves(count: number): HeatWave[] {
  const waves: HeatWave[] = [];

  for (let i = 0; i < count; i += 1) {
    waves.push({
      radiusOffset: 16 + i * 14 + Math.random() * 10,
      thickness: 8 + Math.random() * 14,
      speed: 0.35 + Math.random() * 0.9,
      phase: Math.random() * TAU,
      alpha: 0.02 + Math.random() * 0.04
    });
  }

  return waves;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  energy: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  gradient.addColorStop(0, '#05070d');
  gradient.addColorStop(0.45, '#0b1020');
  gradient.addColorStop(1, '#16080a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const leftGlow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.22,
    SCENE_HEIGHT * 0.26,
    0,
    SCENE_WIDTH * 0.22,
    SCENE_HEIGHT * 0.26,
    SCENE_WIDTH * 0.45
  );
  leftGlow.addColorStop(0, withAlpha('#123c78', 0.25 + energy * 0.12));
  leftGlow.addColorStop(1, 'rgba(18,60,120,0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const rightGlow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.78,
    SCENE_HEIGHT * 0.3,
    0,
    SCENE_WIDTH * 0.78,
    SCENE_HEIGHT * 0.3,
    SCENE_WIDTH * 0.42
  );
  rightGlow.addColorStop(0, withAlpha('#5a1a0f', 0.28 + energy * 0.16));
  rightGlow.addColorStop(1, 'rgba(90,26,15,0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalAlpha = 0.035 + energy * 0.04;
  for (let i = 0; i < 5; i += 1) {
    const x = SCENE_WIDTH * (0.15 + i * 0.18 + Math.sin(time * 0.15 + i) * 0.03);
    const y = SCENE_HEIGHT * (0.2 + Math.cos(time * 0.1 + i * 0.85) * 0.15);
    const r = 160 + i * 70;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, i % 2 === 0 ? '#3569b8' : '#ff7b2f');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  stars: Star[],
  time: number,
  treble: number
): void {
  ctx.save();

  for (const star of stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
    const alpha = 0.1 + twinkle * (0.45 + treble * 0.5);
    const size = star.size * (0.7 + twinkle * 0.55);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#d8ebff';
    ctx.shadowColor = '#9fd0ff';
    ctx.shadowBlur = 8 + size * 4;

    ctx.beginPath();
    ctx.arc(star.x, star.y, size, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawAmbientGlow(
  ctx: CanvasRenderingContext2D,
  time: number,
  energy: number,
  mid: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < 3; i += 1) {
    const x = SCENE_WIDTH * 0.5 + Math.cos(time * 0.18 + i * 2.1) * 220;
    const y = SCENE_HEIGHT * 0.5 + Math.sin(time * 0.13 + i * 1.7) * 120;
    const radius = 220 + i * 80 + energy * 90 + mid * 60;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, withAlpha(i % 2 === 0 ? '#ff9b2f' : '#1e63d8', 0.08 + energy * 0.05));
    glow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawSolarCorona(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  flares: Flare[],
  time: number,
  bass: number,
  energy: number,
  mid: number,
  highMid: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const coronaRadius = sunRadius + 210 + energy * 80;
  const corona = ctx.createRadialGradient(
    centerX,
    centerY,
    sunRadius * 0.2,
    centerX,
    centerY,
    coronaRadius
  );
  corona.addColorStop(0, withAlpha('#fff0a8', 0.1 + bass * 0.06));
  corona.addColorStop(0.28, withAlpha('#ff9b24', 0.18 + energy * 0.09));
  corona.addColorStop(0.55, withAlpha('#ff6217', 0.14 + mid * 0.06));
  corona.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(centerX, centerY, coronaRadius, 0, TAU);
  ctx.fill();

  for (const flare of flares) {
    const flarePulse =
      0.72 +
      Math.sin(time * flare.speed + flare.phase) * 0.18 +
      bass * 0.55 +
      highMid * 0.18;

    const flareLength = sunRadius + 190 * flare.lengthBias + flarePulse * 120;
    const flareWidth = flare.width + energy * 0.08;
    const startRadius = sunRadius * (0.9 + bass * 0.06);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(flare.angle + Math.sin(time * 0.18 + flare.phase) * 0.08);

    const grad = ctx.createLinearGradient(startRadius, 0, flareLength, 0);
    grad.addColorStop(0, withAlpha('#fff4b8', 0.12 + bass * 0.08));
    grad.addColorStop(0.4, withAlpha('#ffb43a', 0.1 + energy * 0.06));
    grad.addColorStop(1, 'rgba(255,130,20,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startRadius, 0);
    ctx.quadraticCurveTo(
      startRadius + flareLength * 0.42,
      -sunRadius * flareWidth,
      flareLength,
      0
    );
    ctx.quadraticCurveTo(
      startRadius + flareLength * 0.42,
      sunRadius * flareWidth,
      startRadius,
      0
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawHeatWaves(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  heatWaves: HeatWave[],
  time: number,
  bass: number,
  energy: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const wave of heatWaves) {
    const pulse = Math.sin(time * wave.speed + wave.phase);
    const radius = sunRadius + wave.radiusOffset + pulse * 10 + bass * 16;
    const alpha = wave.alpha + energy * 0.02 + bass * 0.03;

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, TAU);
    ctx.strokeStyle = withAlpha('#ffb24d', alpha * 0.8);
    ctx.lineWidth = wave.thickness;
    ctx.shadowColor = withAlpha('#ff8d2a', alpha);
    ctx.shadowBlur = 38 + bass * 22;
    ctx.stroke();
  }

  ctx.restore();
}

function drawSunBody(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  bass: number,
  energy: number,
  mid: number
): void {
  const outerRadius = sunRadius * (1.18 + bass * 0.08);
  const gradient = ctx.createRadialGradient(
    centerX,
    centerY,
    sunRadius * 0.08,
    centerX,
    centerY,
    outerRadius
  );

  gradient.addColorStop(0, withAlpha('#fff7cf', 0.95));
  gradient.addColorStop(0.2, withAlpha('#ffe98e', 0.92));
  gradient.addColorStop(0.45, withAlpha('#ffbf3c', 0.9));
  gradient.addColorStop(0.72, withAlpha('#ff8a1e', 0.78));
  gradient.addColorStop(1, 'rgba(255,90,18,0)');

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.shadowColor = withAlpha('#ffb12f', 0.8);
  ctx.shadowBlur = 130 + bass * 60 + energy * 55;
  ctx.beginPath();
  ctx.arc(centerX, centerY, outerRadius, 0, TAU);
  ctx.fill();
  ctx.restore();

  const bodyGradient = ctx.createRadialGradient(
    centerX - sunRadius * 0.08,
    centerY - sunRadius * 0.08,
    sunRadius * 0.06,
    centerX,
    centerY,
    sunRadius
  );
  bodyGradient.addColorStop(0, '#fff8d9');
  bodyGradient.addColorStop(0.25, '#fff0ab');
  bodyGradient.addColorStop(0.58, '#ffc84a');
  bodyGradient.addColorStop(0.84, '#ff9120');
  bodyGradient.addColorStop(1, '#ff6118');

  ctx.save();
  ctx.fillStyle = bodyGradient;
  ctx.shadowColor = '#ffdf74';
  ctx.shadowBlur = 42 + bass * 26 + mid * 18;
  ctx.beginPath();
  ctx.arc(centerX, centerY, sunRadius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSolarRing(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  bass: number,
  energy: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const ringRadius = sunRadius * (1.06 + bass * 0.04);

  ctx.beginPath();
  ctx.arc(centerX, centerY, ringRadius, 0, TAU);
  ctx.strokeStyle = withAlpha('#ffd45e', 0.06 + bass * 0.05 + energy * 0.02);
  ctx.lineWidth = 16 + bass * 8;
  ctx.shadowColor = '#ffbf52';
  ctx.shadowBlur = 72 + bass * 28;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, ringRadius + 10 + bass * 4, 0, TAU);
  ctx.strokeStyle = withAlpha('#ffb64a', 0.025 + bass * 0.03);
  ctx.lineWidth = 22 + bass * 10;
  ctx.shadowColor = '#ff9a2f';
  ctx.shadowBlur = 92 + bass * 30;
  ctx.stroke();

  ctx.restore();
}

function drawInnerCore(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  bass: number,
  energy: number
): void {
  const coreRadius = sunRadius * (0.26 + bass * 0.035);
  const core = ctx.createRadialGradient(
    centerX - coreRadius * 0.12,
    centerY - coreRadius * 0.12,
    0,
    centerX,
    centerY,
    coreRadius
  );
  core.addColorStop(0, withAlpha('#ffffff', 0.72));
  core.addColorStop(0.3, withAlpha('#fff6c7', 0.62));
  core.addColorStop(0.7, withAlpha('#ffe67e', 0.3 + energy * 0.06));
  core.addColorStop(1, 'rgba(255,240,180,0)');

  ctx.save();
  ctx.fillStyle = core;
  ctx.shadowColor = '#fff1b8';
  ctx.shadowBlur = 46 + bass * 22;
  ctx.beginPath();
  ctx.arc(centerX, centerY, coreRadius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSunTexture(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  time: number,
  mid: number,
  treble: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, sunRadius * 0.98, 0, TAU);
  ctx.clip();
  ctx.globalCompositeOperation = 'overlay';

  const bandCount = 14;
  for (let i = 0; i < bandCount; i += 1) {
    const yOffset =
      (-sunRadius * 0.8) +
      (i / (bandCount - 1)) * (sunRadius * 1.6) +
      Math.sin(time * (0.7 + i * 0.05) + i * 1.7) * (8 + mid * 10);

    const waveAmp = 12 + i * 0.7 + treble * 16;
    const alpha = 0.04 + (i % 2 === 0 ? 0.04 : 0.02) + mid * 0.03;

    ctx.beginPath();
    for (let x = -sunRadius; x <= sunRadius; x += 8) {
      const px = centerX + x;
      const py =
        centerY +
        yOffset +
        Math.sin(x * 0.035 + time * 1.6 + i * 0.8) * waveAmp +
        Math.cos(x * 0.02 - time * 1.1 + i * 1.3) * waveAmp * 0.35;

      if (x === -sunRadius) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }

    ctx.strokeStyle = i % 2 === 0
      ? withAlpha('#fff4b8', alpha)
      : withAlpha('#ff8f2d', alpha);
    ctx.lineWidth = 6 + (i % 3);
    ctx.stroke();
  }

  ctx.restore();
}

function drawOuterRays(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  sunRadius: number,
  time: number,
  bass: number,
  energy: number,
  highMid: number
): void {
  const rayCount = 72;
  const startRadius = sunRadius * (1.01 + bass * 0.03);
  const maxLength = 145 + bass * 95 + energy * 70 + highMid * 35;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let i = 0; i < rayCount; i += 1) {
    const angle = (i / rayCount) * TAU + time * 0.06;
    const pulse = 0.45 + 0.55 * Math.sin(time * 2 + i * 0.9);
    const length = maxLength * (0.3 + pulse * 0.7);
    const alpha = 0.015 + pulse * 0.03 + bass * 0.025;

    const x1 = centerX + Math.cos(angle) * startRadius;
    const y1 = centerY + Math.sin(angle) * startRadius;
    const x2 = centerX + Math.cos(angle) * (startRadius + length);
    const y2 = centerY + Math.sin(angle) * (startRadius + length);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle =
      i % 5 === 0
        ? withAlpha('#fff1a6', alpha + 0.01)
        : withAlpha('#ff9b2d', alpha);
    ctx.lineWidth = i % 6 === 0 ? 5.5 : 3.5;
    ctx.shadowColor = i % 5 === 0 ? '#ffe17c' : '#ff8e24';
    ctx.shadowBlur = 54 + bass * 28;
    ctx.stroke();
  }

  ctx.restore();
}

function makeFrequencyBands(
  frequencyData: Uint8Array,
  count: number,
  time: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(count);

  if (!isPlaying || frequencyData.length === 0) {
    for (let i = 0; i < count; i += 1) {
      out[i] = 0.1 + 0.08 * Math.sin(time * 1.5 + i * 0.19);
      out[i] = clamp(out[i], 0, 1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / count));

  for (let i = 0; i < count; i += 1) {
    let sum = 0;
    let samples = 0;
    const start = i * step;
    const end = Math.min(frequencyData.length, start + step);

    for (let j = start; j < end; j += 1) {
      sum += frequencyData[j] ?? 0;
      samples += 1;
    }

    out[i] = samples > 0 ? sum / samples / 255 : 0;
  }

  return out;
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

function envelope(current: number, target: number, attack: number, release: number): number {
  return target > current
    ? current + (target - current) * attack
    : current + (target - current) * release;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function withAlpha(color: string, alpha: number): string {
  const normalized = clamp(alpha, 0, 1);

  if (color.startsWith('#') && color.length === 7) {
    const r = Number.parseInt(color.slice(1, 3), 16);
    const g = Number.parseInt(color.slice(3, 5), 16);
    const b = Number.parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${normalized})`;
  }

  return color;
}

export const solarFlareVisualizer: VisualizerModule = {
  id: 'solar-flare',
  name: 'Solar Flare',
  tags: ['sun', 'solar', 'glow', 'heat', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new SolarFlareVisualizer(canvas)
};
