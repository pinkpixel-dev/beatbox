import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const PARTICLE_COUNT = 170;
const BUBBLE_COUNT = 26;
const CORE_X = SCENE_WIDTH * 0.5;
const CORE_Y = SCENE_HEIGHT * 0.53;
const CONFETTI_COLORS = ['#ff4fa3', '#ffd84d', '#4df0ff', '#9c6bff', '#67ff8f', '#ff7f50'];

class ConfettiParticle {
  private angle = Math.random() * Math.PI * 2;
  private radius = 28 + Math.random() * 110;
  private speed = 0.6 + Math.random() * 3.8;
  private size = 3 + Math.random() * 3;
  private hueOffset = Math.random() * 360;
  private spin = Math.random() * Math.PI * 2;
  private spinSpeed = (Math.random() - 0.5) * 0.2;

  public update(ctx: CanvasRenderingContext2D, energy: number, tick: number): void {
    this.radius += this.speed * (0.8 + energy * 1.8);
    this.angle += 0.0015 + energy * 0.008;
    this.spin += this.spinSpeed;

    const x = CORE_X + Math.cos(this.angle) * this.radius;
    const y = CORE_Y + Math.sin(this.angle) * this.radius * 0.72;
    const fill = `hsl(${(this.hueOffset + tick * 0.12) % 360}, 100%, 66%)`;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.spin);
    ctx.shadowBlur = 10 + energy * 18;
    ctx.shadowColor = fill;
    ctx.fillStyle = fill;
    ctx.fillRect(-this.size, -this.size * 0.45, this.size * 2, this.size * 0.9);
    ctx.restore();

    if (this.radius > 120 + energy * 180) {
      this.reset();
    }
  }

  public reset(): void {
    this.angle = Math.random() * Math.PI * 2;
    this.radius = 20 + Math.random() * 110;
    this.speed = 1.2 + Math.random() * 2.1;
    this.size = 3 + Math.random() * 3;
    this.hueOffset = Math.random() * 360;
    this.spin = Math.random() * Math.PI * 2;
    this.spinSpeed = (Math.random() - 0.5) * 0.2;
  }
}

class Bubble {
  private x = CORE_X + randomRange(-620, 620);
  private y = CORE_Y + randomRange(-260, 260);
  private radius = 18 + Math.random() * 44;
  private alpha = 0.14 + Math.random() * 0.24;
  private driftX = randomRange(-0.45, 0.45);
  private driftY = randomRange(-0.3, 0.3);
  private pulseOffset = Math.random() * Math.PI * 2;
  private color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];

  public update(ctx: CanvasRenderingContext2D, energy: number, tick: number): void {
    const pulse = 0.9 + Math.sin(tick * 0.018 + this.pulseOffset) * 0.14;
    const radius = (this.radius + energy * 18) * pulse;

    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 34;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.x += this.driftX + Math.sin(tick * 0.01 + this.pulseOffset) * 0.22;
    this.y += this.driftY + Math.cos(tick * 0.008 + this.pulseOffset) * 0.16;

    if (
      this.x < -90 ||
      this.x > SCENE_WIDTH + 90 ||
      this.y < -90 ||
      this.y > SCENE_HEIGHT + 90
    ) {
      this.reset();
    }
  }

  public reset(): void {
    this.x = CORE_X + randomRange(-620, 620);
    this.y = CORE_Y + randomRange(-260, 260);
    this.radius = 18 + Math.random() * 44;
    this.alpha = 0.14 + Math.random() * 0.24;
    this.driftX = randomRange(-0.45, 0.45);
    this.driftY = randomRange(-0.3, 0.3);
    this.pulseOffset = Math.random() * Math.PI * 2;
    this.color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
  }
}

class ConfettiBlastVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private tick = 0;
  private readonly particles = Array.from({ length: PARTICLE_COUNT }, () => new ConfettiParticle());
  private readonly bubbles = Array.from({ length: BUBBLE_COUNT }, () => new Bubble());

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
    const { ctx, frequencyData, isPlaying } = frame;
    this.tick += 1;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const averageEnergy = average(frequencyData) / 255;
    const bassEnergy = average(frequencyData.subarray(0, 18)) / 255;
    const energy = isPlaying ? averageEnergy : averageEnergy * 0.18;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackdrop(ctx, bassEnergy);
    for (const bubble of this.bubbles) {
      bubble.update(ctx, energy, this.tick);
    }
    drawCoreGlow(ctx, bassEnergy, this.tick);
    for (const particle of this.particles) {
      particle.update(ctx, energy, this.tick);
    }
    drawPerimeterRing(ctx, frequencyData, this.tick);

    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
    this.bubbles.length = 0;
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, bassEnergy: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  bg.addColorStop(0, '#06030f');
  bg.addColorStop(1, '#09061a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const haze = ctx.createRadialGradient(CORE_X, CORE_Y, 0, CORE_X, CORE_Y, 390 + bassEnergy * 140);
  haze.addColorStop(0, `rgba(255,255,255,${0.08 + bassEnergy * 0.1})`);
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawCoreGlow(ctx: CanvasRenderingContext2D, bassEnergy: number, tick: number): void {
  const radius = 120 + bassEnergy * 230;
  const gradient = ctx.createRadialGradient(CORE_X, CORE_Y, 0, CORE_X, CORE_Y, radius);
  gradient.addColorStop(0, `hsla(${(tick * 0.8) % 360}, 100%, 74%, 0.95)`);
  gradient.addColorStop(0.35, `hsla(${(tick * 0.55 + 120) % 360}, 100%, 62%, 0.38)`);
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(CORE_X, CORE_Y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawPerimeterRing(ctx: CanvasRenderingContext2D, frequencyData: Uint8Array, tick: number): void {
  const barCount = 72;
  const baseRadius = 260;

  ctx.save();
  ctx.lineCap = 'round';
  for (let index = 0; index < barCount; index += 1) {
    const sampleIndex = Math.floor((index / barCount) * frequencyData.length);
    const level = (frequencyData[sampleIndex] ?? 0) / 255;
    const angle = (index / barCount) * Math.PI * 2 + tick * 0.0014;
    const innerRadius = baseRadius;
    const outerRadius = innerRadius + 18 + level * 170;
    const hue = (index / barCount) * 360 + tick * 0.5;

    ctx.strokeStyle = `hsla(${hue % 360}, 100%, 68%, ${0.18 + level * 0.65})`;
    ctx.lineWidth = 1.8 + level * 3.6;
    ctx.shadowBlur = 12;
    ctx.shadowColor = `hsla(${hue % 360}, 100%, 68%, 0.42)`;
    ctx.beginPath();
    ctx.moveTo(CORE_X + Math.cos(angle) * innerRadius, CORE_Y + Math.sin(angle) * innerRadius);
    ctx.lineTo(CORE_X + Math.cos(angle) * outerRadius, CORE_Y + Math.sin(angle) * outerRadius);
    ctx.stroke();
  }
  ctx.restore();
}

function average(data: Uint8Array): number {
  if (data.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const value of data) {
    sum += value;
  }
  return sum / data.length;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export const confettiBlastVisualizer: VisualizerModule = {
  id: 'confetti-blast',
  name: 'Confetti Blast',
  tags: ['particles', 'burst', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new ConfettiBlastVisualizer(canvas)
};
