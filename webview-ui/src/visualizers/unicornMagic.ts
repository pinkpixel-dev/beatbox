import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;

const RAINBOW_COLORS = [
  '#FF0000',
  '#FF7F00',
  '#FFFF00',
  '#00FF00',
  '#0000FF',
  '#4B0082',
  '#9400D3'
] as const;

const STAR_COUNT = 100;
const MAX_PARTICLES = 300;
const MAX_SPARKS = 150;
const FFT_GROUPS = 64;

interface Star {
  x: number;
  y: number;
  size: number;
  twinkleOffset: number;
  twinkleSpeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  friction: number;
}

interface Spark {
  x: number;
  y: number;
  angle: number;
  speed: number;
  length: number;
  color: string;
  alpha: number;
  friction: number;
}

class UnicornMagicVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly stars: Star[] = [];
  private readonly particles: Particle[] = [];
  private readonly sparks: Spark[] = [];

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.stars = createStars(STAR_COUNT);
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
    const overallVolume = average(bands);
    const bassAvg = average(bands.slice(0, 6));
    const midAvg = average(bands.slice(8, 24));
    const trebleAvg = average(bands.slice(28, 48));

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, timeSeconds, overallVolume);
    drawStars(ctx, this.stars, timeSeconds);
    updateEmitters(
      this.particles,
      this.sparks,
      bassAvg,
      midAvg,
      overallVolume,
      timeSeconds
    );
    drawOuterGlow(ctx, bassAvg, midAvg);
    drawRings(ctx, bassAvg);
    drawParticles(ctx, this.particles);
    drawSparks(ctx, this.sparks);
    drawOrb(ctx, bassAvg, midAvg);
    drawInnerCore(ctx, bassAvg, midAvg);
    drawTrebleSparkles(ctx, trebleAvg, bassAvg, timeSeconds);

    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
    this.sparks.length = 0;
    this.stars.length = 0;
  }
}

function createStars(count: number): Star[] {
  const stars: Star[] = [];

  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: Math.random() * SCENE_WIDTH,
      y: Math.random() * SCENE_HEIGHT,
      size: Math.random() * 3 + 1,
      twinkleOffset: Math.random() * TAU,
      twinkleSpeed: 0.8 + Math.random() * 1.4
    });
  }

  return stars;
}

function updateEmitters(
  particles: Particle[],
  sparks: Spark[],
  bassAvg: number,
  midAvg: number,
  overallVolume: number,
  time: number
): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150 + midAvg * 100;

  if (bassAvg > 0.3 && particles.length < MAX_PARTICLES) {
    const numToSpawn = Math.min(
      MAX_PARTICLES - particles.length,
      Math.max(1, Math.floor(bassAvg * 15))
    );

    for (let i = 0; i < numToSpawn; i += 1) {
      const angle = Math.random() * TAU;
      const distance = Math.random() * orbRadius * 0.8;
      const spawnX = centerX + Math.cos(angle) * distance;
      const spawnY = centerY + Math.sin(angle) * distance;
      const speed = Math.random() * 6 + 3;
      const color = pickRainbowColor(Math.floor(time * 10 + i));

      particles.push({
        x: spawnX,
        y: spawnY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: Math.random() * 8 + 3,
        color,
        alpha: 1,
        friction: 0.97
      });
    }
  }

  if ((bassAvg > 0.5 || midAvg > 0.6) && sparks.length < MAX_SPARKS) {
    const numSparks = Math.min(
      MAX_SPARKS - sparks.length,
      Math.max(1, Math.floor((bassAvg + midAvg) * 10))
    );

    for (let i = 0; i < numSparks; i += 1) {
      const angle = Math.random() * TAU;
      const spawnDistance = orbRadius + Math.random() * 30;
      const spawnX = centerX + Math.cos(angle) * spawnDistance;
      const spawnY = centerY + Math.sin(angle) * spawnDistance;
      const color = pickRainbowColor(Math.floor(time * 13 + i * 3));

      sparks.push({
        x: spawnX,
        y: spawnY,
        angle,
        speed: Math.random() * 8 + 5,
        length: Math.random() * 20 + 10,
        color,
        alpha: 1,
        friction: 0.98
      });
    }
  }

  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.vx *= p.friction;
    p.vy *= p.friction;
    p.x += p.vx;
    p.y += p.vy;
    p.alpha -= 0.008;

    if (p.alpha <= 0.05) {
      particles.splice(i, 1);
    }
  }

  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const s = sparks[i];
    s.speed *= s.friction;
    s.x += Math.cos(s.angle) * s.speed;
    s.y += Math.sin(s.angle) * s.speed;
    s.alpha -= 0.015;

    if (s.alpha <= 0.05) {
      sparks.splice(i, 1);
    }
  }

  void overallVolume;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  overallVolume: number
): void {
  const base = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  base.addColorStop(0, '#4B0082');
  base.addColorStop(1, '#191970');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const topLeftGlow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.18,
    SCENE_HEIGHT * 0.16,
    0,
    SCENE_WIDTH * 0.18,
    SCENE_HEIGHT * 0.16,
    SCENE_WIDTH * 0.45
  );
  topLeftGlow.addColorStop(0, withAlpha('#8A2BE2', 0.5 + overallVolume * 0.15));
  topLeftGlow.addColorStop(1, 'rgba(138,43,226,0)');
  ctx.fillStyle = topLeftGlow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const bottomRightGlow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.82,
    SCENE_HEIGHT * 0.84,
    0,
    SCENE_WIDTH * 0.82,
    SCENE_HEIGHT * 0.84,
    SCENE_WIDTH * 0.45
  );
  bottomRightGlow.addColorStop(0, withAlpha('#FF1493', 0.45 + overallVolume * 0.12));
  bottomRightGlow.addColorStop(1, 'rgba(255,20,147,0)');
  ctx.fillStyle = bottomRightGlow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalAlpha = 0.03 + overallVolume * 0.025;
  for (let i = 0; i < 4; i += 1) {
    const x = SCENE_WIDTH * (0.2 + i * 0.18 + Math.sin(time * 0.1 + i) * 0.03);
    const y = SCENE_HEIGHT * (0.25 + Math.cos(time * 0.13 + i * 0.9) * 0.18);
    const r = 180 + i * 60;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, i % 2 === 0 ? '#ffb3ff' : '#caa6ff');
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
  time: number
): void {
  ctx.save();

  for (const star of stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
    const alpha = 0.08 + twinkle * 0.85;
    const scale = 0.6 + twinkle * 0.6;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = star.size * 6;

    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size * scale, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawOuterGlow(
  ctx: CanvasRenderingContext2D,
  bassAvg: number,
  midAvg: number
): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150 + midAvg * 100;
  const outerGlowRadius = orbRadius + 80;

  const outerGlow = ctx.createRadialGradient(
    centerX,
    centerY,
    orbRadius * 0.5,
    centerX,
    centerY,
    outerGlowRadius
  );
  outerGlow.addColorStop(0, withAlpha('#ffffff', 0.1 * bassAvg));
  outerGlow.addColorStop(0.5, withAlpha('#c896ff', 0.15 * bassAvg + 0.03));
  outerGlow.addColorStop(1, 'rgba(150,100,255,0)');

  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, outerGlowRadius, 0, TAU);
  ctx.fill();
}

function drawRings(ctx: CanvasRenderingContext2D, bassAvg: number): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150;

  const numRings = 5;
  for (let i = 0; i < numRings; i += 1) {
    const ringRadius = orbRadius + i * 25 + bassAvg * 30;
    const ringAlpha = (0.15 - i * 0.025) * (1 + bassAvg);

    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, TAU);
    ctx.strokeStyle = withAlpha('#ffc8ff', ringAlpha);
    ctx.lineWidth = 2;
    ctx.shadowColor = withAlpha('#ffc8ff', ringAlpha * 0.8);
    ctx.shadowBlur = 15;
    ctx.stroke();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[]
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.radius * 4;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawSparks(
  ctx: CanvasRenderingContext2D,
  sparks: Spark[]
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const s of sparks) {
    const endX = s.x - Math.cos(s.angle) * s.length;
    const endY = s.y - Math.sin(s.angle) * s.length;

    ctx.save();
    ctx.globalAlpha = s.alpha;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawOrb(
  ctx: CanvasRenderingContext2D,
  bassAvg: number,
  midAvg: number
): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150 + midAvg * 100;
  const orbAlpha = 0.6 + bassAvg * 0.4;

  const orbGradient = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    orbRadius
  );
  orbGradient.addColorStop(0, withAlpha('#ffffff', orbAlpha));
  orbGradient.addColorStop(0.3, withAlpha('#ffc8ff', orbAlpha * 0.9));
  orbGradient.addColorStop(0.6, withAlpha('#c896ff', orbAlpha * 0.6));
  orbGradient.addColorStop(1, 'rgba(150,100,255,0)');

  ctx.beginPath();
  ctx.arc(centerX, centerY, orbRadius, 0, TAU);
  ctx.fillStyle = orbGradient;
  ctx.shadowColor = withAlpha('#ffffff', orbAlpha);
  ctx.shadowBlur = 80 + bassAvg * 60;
  ctx.fill();
}

function drawInnerCore(
  ctx: CanvasRenderingContext2D,
  bassAvg: number,
  midAvg: number
): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150 + midAvg * 100;
  const innerOrbRadius = orbRadius * 0.4;
  const orbAlpha = 0.6 + bassAvg * 0.4;

  const innerGradient = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    innerOrbRadius
  );
  innerGradient.addColorStop(0, withAlpha('#ffffff', 0.9 * orbAlpha));
  innerGradient.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.beginPath();
  ctx.arc(centerX, centerY, innerOrbRadius, 0, TAU);
  ctx.fillStyle = innerGradient;
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 40;
  ctx.fill();
}

function drawTrebleSparkles(
  ctx: CanvasRenderingContext2D,
  trebleAvg: number,
  bassAvg: number,
  time: number
): void {
  if (trebleAvg <= 0.4) {
    return;
  }

  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;
  const baseOrbRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.25;
  const orbRadius = baseOrbRadius + bassAvg * 150;
  const numSparkles = Math.floor(trebleAvg * 30);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < numSparkles; i += 1) {
    const angle = pseudoRandom(time * 1000 + i * 17) * TAU;
    const distance = pseudoRandom(time * 1400 + i * 29) * orbRadius;
    const x = centerX + Math.cos(angle) * distance;
    const y = centerY + Math.sin(angle) * distance;
    const size = pseudoRandom(time * 1700 + i * 37) * 3 + 1;
    const alpha = 0.2 + pseudoRandom(time * 2200 + i * 41) * 0.8;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.restore();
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
      out[i] = 0.12 + 0.08 * Math.sin(time * 1.6 + i * 0.21);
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

function pickRainbowColor(seed: number): string {
  return RAINBOW_COLORS[Math.abs(seed) % RAINBOW_COLORS.length] ?? '#ffffff';
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453123;
  return x - Math.floor(x);
}

export const unicornMagicVisualizer: VisualizerModule = {
  id: 'unicorn-magic',
  name: 'Unicorn Magic',
  tags: ['fantasy', 'orb', 'rainbow', 'particles', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new UnicornMagicVisualizer(canvas)
};
