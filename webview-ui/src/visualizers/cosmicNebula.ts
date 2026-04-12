import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const PARTICLE_COUNT = 3200;
const DEPTH = 260;
const BASE_RADIUS = 200;
const FFT_SAMPLE_GROUPS = 64;

type Palette = [string, string, string, string];

interface NebulaParticle {
  x: number;
  y: number;
  z: number;
  radius: number;
  size: number;
  colorIndex: number;
  thetaOffset: number;
  phiOffset: number;
  drift: number;
}

class CosmicNebulaVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly particles: NebulaParticle[] = [];
  private paletteIndex = 0;
  private readonly paletteCycleInterval = 12;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      this.particles.push(createParticle(i));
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

    const timeSeconds = time * 0.001;
    const audioBands = makeFrequencyBands(frequencyData, FFT_SAMPLE_GROUPS, timeSeconds, isPlaying);
    const avgEnergy = average(audioBands);
    const bassEnergy = average(audioBands.slice(0, 8));
    const midEnergy = average(audioBands.slice(8, 28));
    const trebleEnergy = average(audioBands.slice(28));

    this.paletteIndex = Math.floor(timeSeconds / this.paletteCycleInterval) % PALETTES.length;
    const palette = PALETTES[this.paletteIndex];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, palette, timeSeconds, avgEnergy);
    drawNebulaCloud(ctx, palette, timeSeconds, avgEnergy, bassEnergy);
    drawCoreGlow(ctx, palette, timeSeconds, avgEnergy, bassEnergy, midEnergy);
    drawParticles(ctx, this.particles, palette, audioBands, timeSeconds, avgEnergy, bassEnergy, trebleEnergy);
    drawCenterShell(ctx, palette, timeSeconds, avgEnergy, bassEnergy);
    drawVignette(ctx);

    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
  }
}

const PALETTES: Palette[] = [
  ['#ff00ff', '#00ffff', '#ff0080', '#0080ff'],
  ['#ff6b35', '#f7931e', '#fdc830', '#ff4e50'],
  ['#4facfe', '#00f2fe', '#43e97b', '#38f9d7'],
  ['#fa709a', '#fee140', '#30cfd0', '#330867'],
  ['#ff0844', '#ffb199', '#ff006e', '#8338ec']
];

function createParticle(index: number): NebulaParticle {
  const theta = Math.random() * TAU;
  const phi = Math.acos(2 * Math.random() - 1);
  const radius = BASE_RADIUS + Math.random() * 120;

  return {
    x: Math.sin(phi) * Math.cos(theta) * radius,
    y: Math.sin(phi) * Math.sin(theta) * radius,
    z: Math.cos(phi) * radius,
    radius,
    size: 0.8 + Math.random() * 2.2,
    colorIndex: Math.floor(Math.random() * 4),
    thetaOffset: Math.random() * TAU,
    phiOffset: Math.random() * TAU,
    drift: 0.4 + Math.random() * 1.3
  };
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  time: number,
  avgEnergy: number
): void {
  const bg = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.04,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.75
  );

  bg.addColorStop(0, withAlpha(palette[3], 0.18 + avgEnergy * 0.2));
  bg.addColorStop(0.32, withAlpha(palette[0], 0.1 + avgEnergy * 0.08));
  bg.addColorStop(0.62, 'rgba(12, 6, 24, 0.95)');
  bg.addColorStop(1, '#000000');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const haze = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  haze.addColorStop(0, withAlpha(palette[1], 0.03 + avgEnergy * 0.03));
  haze.addColorStop(0.5, 'rgba(0,0,0,0)');
  haze.addColorStop(1, withAlpha(palette[2], 0.04 + avgEnergy * 0.04));
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 7; i += 1) {
    const x = SCENE_WIDTH * (0.15 + i * 0.12 + Math.sin(time * 0.18 + i) * 0.015);
    const y = SCENE_HEIGHT * (0.2 + Math.cos(time * 0.22 + i * 0.8) * 0.15);
    const r = 180 + i * 36;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, palette[i % palette.length]);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawNebulaCloud(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  time: number,
  avgEnergy: number,
  bassEnergy: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.16 + avgEnergy * 0.16;

  const cloudCount = 5;
  for (let i = 0; i < cloudCount; i += 1) {
    const angle = (i / cloudCount) * TAU + time * 0.08;
    const dist = 55 + i * 14 + bassEnergy * 38;
    const x = SCENE_WIDTH * 0.5 + Math.cos(angle) * dist;
    const y = SCENE_HEIGHT * 0.5 + Math.sin(angle * 1.3) * (42 + i * 8);
    const r = 120 + i * 28 + avgEnergy * 55;

    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, withAlpha(palette[i % 4], 0.25));
    cloud.addColorStop(0.55, withAlpha(palette[(i + 1) % 4], 0.09));
    cloud.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawCoreGlow(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  time: number,
  avgEnergy: number,
  bassEnergy: number,
  midEnergy: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const pulse = 1 + bassEnergy * 0.35 + Math.sin(time * 1.9) * 0.025;
  const radius = 92 * pulse;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.95);
  glow.addColorStop(0, withAlpha(palette[0], 0.42 + midEnergy * 0.3));
  glow.addColorStop(0.25, withAlpha(palette[1], 0.25 + avgEnergy * 0.18));
  glow.addColorStop(0.6, withAlpha(palette[2], 0.1 + bassEnergy * 0.12));
  glow.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.95, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: NebulaParticle[],
  palette: Palette,
  audioBands: Float32Array,
  time: number,
  avgEnergy: number,
  bassEnergy: number,
  trebleEnergy: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const rotationY = time * 0.32;
  const rotationX = Math.sin(time * 0.5) * (0.18 + avgEnergy * 0.55);
  const cameraDistance = 760;
  const depthScale = 480;

  const projected: Array<{
    screenX: number;
    screenY: number;
    scale: number;
    alpha: number;
    size: number;
    color: string;
    z: number;
  }> = [];

  for (let i = 0; i < particles.length; i += 1) {
    const particle = particles[i];
    const band = audioBands[i % audioBands.length] ?? 0;
    const shellPulse = 1 + band * 0.55 + bassEnergy * 0.2;

    const theta = particle.thetaOffset + time * (0.12 + particle.drift * 0.04);
    const phi = particle.phiOffset + Math.sin(time * 0.27 + particle.drift) * 0.18;

    let x = particle.x + Math.cos(theta) * 18 * band;
    let y = particle.y + Math.sin(phi) * 18 * band;
    let z = particle.z + Math.sin(theta * 1.7 + phi) * 24 * band;

    const radialScale = shellPulse + Math.sin(time * particle.drift + i * 0.003) * 0.04;
    x *= radialScale;
    y *= radialScale;
    z *= radialScale;

    const rotatedY = rotateY(x, z, rotationY);
    x = rotatedY.x;
    z = rotatedY.z;

    const rotatedX = rotateX(y, z, rotationX);
    y = rotatedX.y;
    z = rotatedX.z;

    const perspective = depthScale / (cameraDistance - z);
    const screenX = cx + x * perspective;
    const screenY = cy + y * perspective;

    if (
      screenX < -80 || screenX > SCENE_WIDTH + 80 ||
      screenY < -80 || screenY > SCENE_HEIGHT + 80
    ) {
      continue;
    }

    const depthAlpha = clamp((z + DEPTH + 220) / (DEPTH * 2 + 440), 0.1, 1);
    const size = particle.size * perspective * (3.8 + trebleEnergy * 2.2);
    const alpha = (0.22 + band * 0.5 + avgEnergy * 0.16) * depthAlpha;

    projected.push({
      screenX,
      screenY,
      scale: perspective,
      alpha,
      size,
      color: palette[particle.colorIndex],
      z
    });
  }

  projected.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const point of projected) {
    const glowRadius = Math.max(1.8, point.size * 3.8);
    const coreRadius = Math.max(0.6, point.size);

    const glow = ctx.createRadialGradient(
      point.screenX,
      point.screenY,
      0,
      point.screenX,
      point.screenY,
      glowRadius
    );
    glow.addColorStop(0, withAlpha(point.color, point.alpha));
    glow.addColorStop(0.35, withAlpha(point.color, point.alpha * 0.45));
    glow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.screenX, point.screenY, glowRadius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = withAlpha('#ffffff', point.alpha * 0.55);
    ctx.beginPath();
    ctx.arc(point.screenX, point.screenY, coreRadius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawCenterShell(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  time: number,
  avgEnergy: number,
  bassEnergy: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const radius = 92 + bassEnergy * 34;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < 3; i += 1) {
    const ringRadius = radius + i * 15 + Math.sin(time * (1.4 + i * 0.3)) * 3.5;
    const gradient = ctx.createLinearGradient(cx - ringRadius, cy, cx + ringRadius, cy);
    gradient.addColorStop(0, withAlpha(palette[i % 4], 0.12));
    gradient.addColorStop(0.5, withAlpha(palette[(i + 1) % 4], 0.38 + avgEnergy * 0.18));
    gradient.addColorStop(1, withAlpha(palette[(i + 2) % 4], 0.12));

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 10 - i * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.2,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.75
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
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
      out[i] = 0.14 + 0.08 * Math.sin(time * 1.8 + i * 0.28);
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
      if (frequencyData[j] > max) {
        max = frequencyData[j];
      }
    }

    out[i] = max / 255;
  }

  return out;
}

function rotateY(x: number, z: number, angle: number): { x: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return {
    x: x * cos - z * sin,
    z: x * sin + z * cos
  };
}

function rotateX(y: number, z: number, angle: number): { y: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return {
    y: y * cos - z * sin,
    z: y * sin + z * cos
  };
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

function withAlpha(color: string, alpha: number): string {
  const normalized = clamp(alpha, 0, 1);

  if (color.startsWith('#') && color.length === 7) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${normalized})`;
  }

  return color;
}

export const cosmicNebulaVisualizer: VisualizerModule = {
  id: 'cosmic-nebula',
  name: 'Cosmic Nebula',
  tags: ['nebula', 'particles', 'space', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new CosmicNebulaVisualizer(canvas)
};
