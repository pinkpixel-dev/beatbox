import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const MAX_SPLOTS = 30;

interface Splot {
  x: number;
  y: number;
  radius: number;
  velocityX: number;
  velocityY: number;
  hue: number;
  alpha: number;
  life: number;
}

class LumenadeVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private hueOffset = 0;
  private readonly splots: Splot[] = [];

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
    const avgEnergy = average(frequencyData) / 255;
    const bassEnergy = average(frequencyData.subarray(0, 20)) / 255;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    this.hueOffset = (this.hueOffset + (isPlaying ? 0.55 : 0.3)) % 360;

    if (isPlaying && frequencyData.length > 0) {
      const emissionCount = Math.floor(avgEnergy * 3 + bassEnergy * 2);

      for (let index = 0; index < emissionCount; index += 1) {
        const freqIndex = Math.floor(Math.random() * frequencyData.length);
        const freqValue = frequencyData[freqIndex] ?? 0;

        if (freqValue > 50) {
          this.spawnSplot(freqValue / 255, freqIndex);
        }
      }

      // Occasional random bursts for more chaotic flashing

    } else if (Math.random() > 0.7) {
      this.spawnSplot(0.35 + Math.random() * 0.25, Math.floor(Math.random() * 128));
    }

    while (this.splots.length > MAX_SPLOTS) {
      this.splots.shift();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackdrop(ctx);
    drawSoftHaze(ctx, this.hueOffset, bassEnergy, time);
    drawSplots(ctx, this.splots);

    ctx.restore();
  }

  public dispose(): void {
    this.splots.length = 0;
  }

  private spawnSplot(intensity: number, freqIndex: number): void {
    const spread = 400 + intensity * 800;

    this.splots.push({
      x: randomRange(SCENE_WIDTH * 0.5 - spread, SCENE_WIDTH * 0.5 + spread),
      y: randomRange(SCENE_HEIGHT * 0.5 - spread, SCENE_HEIGHT * 0.5 + spread),
      radius: randomRange(30, 100) * Math.max(0.45, intensity),
      velocityX: randomRange(-0.7, 0.7),
      velocityY: randomRange(-0.7, 0.7),
      hue: (this.hueOffset + freqIndex * 3 + randomRange(-30, 30) + 360) % 360,
      alpha: randomRange(0.35, 0.7),
      life: 1
    });
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  bg.addColorStop(0, '#151110');
  bg.addColorStop(1, '#0e0b0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawSoftHaze(ctx: CanvasRenderingContext2D, hueOffset: number, bassEnergy: number, time: number): void {
  const hazeCount = 4;

  for (let index = 0; index < hazeCount; index += 1) {
    const radius = 240 + index * 110 + bassEnergy * 120;
    const x = SCENE_WIDTH * 0.5 + Math.sin(time * 0.00022 + index * 1.7) * 220;
    const y = SCENE_HEIGHT * 0.5 + Math.cos(time * 0.00018 + index * 2.1) * 150;
    const hue = (hueOffset + index * 68) % 360;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, `hsla(${hue}, 78%, 45%, ${0.07 + bassEnergy * 0.12})`);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  }
}

function drawSplots(ctx: CanvasRenderingContext2D, splots: Splot[]): void {
  ctx.globalCompositeOperation = 'lighter';

  for (let index = splots.length - 1; index >= 0; index -= 1) {
    const splot = splots[index];
    const saturation = 75 + Math.random() * 25;
    const lightness = 50 + Math.random() * 20;

    ctx.fillStyle = `hsla(${splot.hue}, ${saturation}%, ${lightness}%, ${splot.alpha * splot.life})`;
    ctx.shadowBlur = 68;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
    ctx.shadowColor = `hsla(${(splot.hue + 27) % 360}, 80%, 60%, ${0.5 * splot.life})`;

    ctx.beginPath();
    ctx.arc(splot.x, splot.y, splot.radius, 0, Math.PI * 2);
    ctx.fill();

    splot.x += splot.velocityX;
    splot.y += splot.velocityY;
    splot.radius *= 0.96;
    splot.hue = (splot.hue + 0.5) % 360;
    splot.life *= 0.975;

    if (splot.radius < 10 || splot.life < 0.12) {
      splots.splice(index, 1);
    }
  }

  ctx.globalCompositeOperation = 'source-over';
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

export const lumenadeVisualizer: VisualizerModule = {
  id: 'lumenade',
  name: 'Lumenade',
  tags: ['ambient', 'glow', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new LumenadeVisualizer(canvas)
};
