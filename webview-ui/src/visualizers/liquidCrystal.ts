import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const FFT_GROUPS = 128;
const ORB_COUNT = 8;
const MAX_PARTICLES = 320;

interface CrystalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  life: number;
  size: number;
}

class LiquidCrystalVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly particles: CrystalParticle[] = [];

  public constructor(private readonly canvas: HTMLCanvasElement) {}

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
    const timeSeconds = time * 0.001;
    const t = timeSeconds * 1.2;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    const bands = makeFrequencyBands(frequencyData, FFT_GROUPS, timeSeconds, isPlaying);
    const avgFrequency = average(bands);
    const bassAvg = average(bands.slice(0, 12));
    const midAvg = average(bands.slice(12, 48));
    const trebleAvg = average(bands.slice(48, 96));

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, t, avgFrequency);
    drawFadePass(ctx);
    drawLiquidWave(
      ctx,
      SCENE_HEIGHT * 0.5 + Math.sin(t * 0.5) * 50,
      30 + bassAvg * 100,
      0.005 + midAvg * 0.01,
      t * 2,
      180 + t * 10,
      30,
      0.8
    );
    drawLiquidWave(
      ctx,
      SCENE_HEIGHT * 0.5 + Math.cos(t * 0.3) * 30,
      40 + midAvg * 80,
      0.008 + trebleAvg * 0.012,
      t * 3,
      280 + t * 15,
      25,
      0.6
    );
    drawLiquidWave(
      ctx,
      SCENE_HEIGHT * 0.5 + Math.sin(t * 0.7) * 70,
      25 + trebleAvg * 60,
      0.012 + bassAvg * 0.015,
      t * 4,
      60 + t * 20,
      20,
      0.5
    );

    drawCrystalLines(ctx, bands, t, this.particles, isPlaying);
    drawFlowingOrbs(ctx, bands, t, bassAvg, midAvg);
    updateAndDrawParticles(ctx, this.particles);

    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  avgFrequency: number
): void {
  const bg = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  bg.addColorStop(0, '#0a0014');
  bg.addColorStop(0.5, '#1a0033');
  bg.addColorStop(1, '#0a0014');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const glowA = ctx.createRadialGradient(
    SCENE_WIDTH * 0.28,
    SCENE_HEIGHT * 0.35,
    0,
    SCENE_WIDTH * 0.28,
    SCENE_HEIGHT * 0.35,
    SCENE_WIDTH * 0.4
  );
  glowA.addColorStop(0, withAlpha(hsl(190 + time * 6, 100, 60), 0.08 + avgFrequency * 0.1));
  glowA.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const glowB = ctx.createRadialGradient(
    SCENE_WIDTH * 0.72,
    SCENE_HEIGHT * 0.58,
    0,
    SCENE_WIDTH * 0.72,
    SCENE_HEIGHT * 0.58,
    SCENE_WIDTH * 0.42
  );
  glowB.addColorStop(0, withAlpha(hsl(305 + time * 7, 100, 60), 0.08 + avgFrequency * 0.08));
  glowB.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawFadePass(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgba(10, 0, 20, 0.15)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawLiquidWave(
  ctx: CanvasRenderingContext2D,
  startY: number,
  amplitude: number,
  frequency: number,
  phase: number,
  hue: number,
  blur: number,
  alpha = 1
): void {
  const color = hsl(hue, 100, 60);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowBlur = blur;
  ctx.shadowColor = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let x = 0; x <= SCENE_WIDTH; x += 2) {
    const y = startY + Math.sin(x * frequency + phase) * amplitude;
    if (x === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.3;
  ctx.lineTo(SCENE_WIDTH, SCENE_HEIGHT);
  ctx.lineTo(0, SCENE_HEIGHT);
  ctx.closePath();

  const gradient = ctx.createLinearGradient(0, startY, 0, SCENE_HEIGHT);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.restore();
}

function drawCrystalLines(
  ctx: CanvasRenderingContext2D,
  bands: Float32Array,
  time: number,
  particles: CrystalParticle[],
  isPlaying: boolean
): void {
  const centerY = SCENE_HEIGHT * 0.5;
  const step = SCENE_WIDTH / bands.length;

  for (let i = 0; i < bands.length; i += 2) {
    const percent = bands[i] ?? 0;
    const x = i * step;
    const height = percent * 150;
    const hue = (i / bands.length) * 360 + time * 30;
    const color = hsl(hue, 100, 60);

    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.shadowBlur = 20 * percent;
    ctx.shadowColor = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x, centerY - height);
    ctx.lineTo(x, centerY + height);
    ctx.stroke();
    ctx.restore();

    if (
      isPlaying &&
      percent > 0.7 &&
      Math.random() > 0.95 &&
      particles.length < MAX_PARTICLES
    ) {
      for (let j = 0; j < 3 && particles.length < MAX_PARTICLES; j += 1) {
        particles.push({
          x,
          y: centerY - height,
          vx: (Math.random() - 0.5) * 4,
          vy: -Math.random() * 5,
          hue,
          life: 1,
          size: Math.random() * 3 + 1
        });
      }
    }
  }
}

function drawFlowingOrbs(
  ctx: CanvasRenderingContext2D,
  bands: Float32Array,
  time: number,
  bassAvg: number,
  midAvg: number
): void {
  const bufferLength = bands.length;

  for (let i = 0; i < ORB_COUNT; i += 1) {
    const baseAngle = (i / ORB_COUNT) * TAU + time * 0.5;
    const radius =
      210 +
      Math.sin(time * 0.3 + i) * 75 +
      bassAvg * 35 +
      Math.sin(time * 0.9 + i * 1.7) * 18;

    const wobbleX = Math.cos(time * 1.4 + i * 1.3) * (12 + midAvg * 16);
    const wobbleY = Math.sin(time * 1.1 + i * 1.8) * (18 + bassAvg * 20);

    const x = SCENE_WIDTH * 0.5 + Math.cos(baseAngle) * radius + wobbleX;
    const y = SCENE_HEIGHT * 0.5 + Math.sin(baseAngle) * radius + wobbleY;

    const dataIndex = Math.floor((i / ORB_COUNT) * bufferLength);
    const value = bands[dataIndex] ?? 0;
    const size = 26 + value * 52 + bassAvg * 10;
    const hue = (i / ORB_COUNT) * 360 + time * 20;

    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, withAlpha(hsl(hue, 100, 74), 0.9));
    gradient.addColorStop(0.4, withAlpha(hsl(hue + 25, 100, 64), 0.52));
    gradient.addColorStop(1, withAlpha(hsl(hue + 60, 100, 50), 0));

    ctx.save();
    ctx.shadowBlur = 40;
    ctx.shadowColor = hsl(hue, 100, 60);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function updateAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  particles: CrystalParticle[]
): void {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.1;
    particle.life -= 0.01;

    if (particle.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = particle.life;
    ctx.shadowBlur = 15;
    ctx.shadowColor = hsl(particle.hue, 100, 60);
    ctx.fillStyle = hsl(particle.hue, 100, 60);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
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
      out[i] = 0.18 + 0.12 * Math.sin(time * 1.7 + i * 0.22);
      out[i] = clamp(out[i], 0, 1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / count));

  for (let i = 0; i < count; i += 1) {
    let max = 0;
    const start = i * step;
    const end = Math.min(frequencyData.length, start + step);

    for (let j = start; j < end; j += 1) {
      const value = frequencyData[j] ?? 0;
      if (value > max) {
        max = value;
      }
    }

    out[i] = max / 255;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hsl(hue: number, saturation: number, lightness: number): string {
  return `hsl(${((hue % 360) + 360) % 360}, ${saturation}%, ${lightness}%)`;
}

function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('hsl(')) {
    return color
      .replace('hsl(', 'hsla(')
      .replace(')', `, ${clamp(alpha, 0, 1)})`);
  }

  if (color.startsWith('#') && color.length === 7) {
    const r = Number.parseInt(color.slice(1, 3), 16);
    const g = Number.parseInt(color.slice(3, 5), 16);
    const b = Number.parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  }

  return color;
}

export const liquidCrystalVisualizer: VisualizerModule = {
  id: 'liquid-crystal',
  name: 'Liquid Crystal',
  tags: ['liquid', 'crystal', 'waves', 'neon', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new LiquidCrystalVisualizer(canvas)
};
