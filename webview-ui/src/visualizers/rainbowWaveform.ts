import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;

interface Sparkle {
  x: number;
  y: number;
  size: number;
  alpha: number;
  hue: number;
}

class RainbowWaveformVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly sparkles: Sparkle[] = [];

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
    const { ctx, frequencyData, timeData, isPlaying, time } = frame;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const avgEnergy = average(frequencyData) / 255;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawRainbowBackdrop(ctx, time, avgEnergy);
    drawLightBeams(ctx, frequencyData, time, avgEnergy);
    drawWaveform(ctx, timeData, time, avgEnergy);
    this.updateSparkles(timeData, isPlaying, time, avgEnergy);
    drawSparkles(ctx, this.sparkles);

    ctx.restore();
  }

  public dispose(): void {
    this.sparkles.length = 0;
  }

  private updateSparkles(timeData: Uint8Array, isPlaying: boolean, time: number, avgEnergy: number): void {
    if (isPlaying) {
      const sliceWidth = SCENE_WIDTH / Math.max(1, timeData.length - 1);
      for (let index = 0; index < timeData.length; index += 14) {
        const normalized = (timeData[index] - 128) / 128;
        const amplitude = Math.abs(normalized);
        if (amplitude > 0.18 && Math.random() > 0.58 - avgEnergy * 0.18) {
          this.sparkles.push({
            x: index * sliceWidth,
            y: SCENE_HEIGHT * 0.5 + normalized * (SCENE_HEIGHT * 0.29),
            size: 2.5 + amplitude * 7,
            alpha: 0.42 + amplitude * 0.7,
            hue: ((index / timeData.length) * 360 + time * 0.07) % 360
          });
        }
      }
    }

    for (let index = this.sparkles.length - 1; index >= 0; index -= 1) {
      this.sparkles[index].alpha *= 0.93;
      this.sparkles[index].size *= 0.99;
      if (this.sparkles[index].alpha < 0.06) {
        this.sparkles.splice(index, 1);
      }
    }
  }
}

function drawRainbowBackdrop(ctx: CanvasRenderingContext2D, time: number, avgEnergy: number): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const glow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.58
  );
  glow.addColorStop(0, `hsla(${(time * 0.045) % 360}, 100%, 62%, ${0.12 + avgEnergy * 0.18})`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawLightBeams(
  ctx: CanvasRenderingContext2D,
  frequencyData: Uint8Array,
  time: number,
  avgEnergy: number
): void {
  const centerY = SCENE_HEIGHT * 0.5;
  const barCount = 86;
  const barWidth = SCENE_WIDTH / barCount;

  for (let index = 0; index < barCount; index += 1) {
    const sampleIndex = Math.floor((index / barCount) * frequencyData.length);
    const level = (frequencyData[sampleIndex] ?? 0) / 255;
    const hue = ((index / barCount) * 360 + time * 0.055) % 360;
    const beamHeight = 36 + level * SCENE_HEIGHT * (0.88 + avgEnergy * 0.2);
    const beamTop = centerY - beamHeight * 0.5;
    const x = index * barWidth;

    const beamGradient = ctx.createLinearGradient(x, beamTop, x, beamTop + beamHeight);
    beamGradient.addColorStop(0, `hsla(${hue}, 100%, 58%, 0.1)`);
    beamGradient.addColorStop(0.5, `hsla(${hue}, 100%, 64%, ${0.28 + level * 0.66})`);
    beamGradient.addColorStop(1, `hsla(${hue}, 100%, 58%, 0.1)`);

    ctx.fillStyle = beamGradient;
    ctx.fillRect(x, beamTop, Math.max(2, barWidth - 3), beamHeight);

    ctx.shadowBlur = 26 + level * 34;
    ctx.shadowColor = `hsla(${hue}, 100%, 65%, 0.65)`;
    ctx.fillRect(x + barWidth * 0.5 - 1.2, beamTop, 2.4, beamHeight);
  }

  ctx.shadowBlur = 0;
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  timeData: Uint8Array,
  time: number,
  avgEnergy: number
): void {
  if (timeData.length === 0) {
    return;
  }

  const sliceWidth = SCENE_WIDTH / Math.max(1, timeData.length - 1);
  const centerY = SCENE_HEIGHT * 0.5;
  const amplitude = SCENE_HEIGHT * (0.28 + avgEnergy * 0.06);
  const gradient = ctx.createLinearGradient(0, 0, SCENE_WIDTH, 0);

  for (let stop = 0; stop <= 10; stop += 1) {
    const hue = ((stop / 10) * 360 + time * 0.055) % 360;
    gradient.addColorStop(stop / 10, `hsl(${hue}, 100%, 68%)`);
  }

  const buildPath = () => {
    ctx.beginPath();
    for (let index = 0; index < timeData.length; index += 1) {
      const normalized = (timeData[index] - 128) / 128;
      const x = index * sliceWidth;
      const y = centerY + normalized * amplitude;

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
  };

  buildPath();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = gradient;
  ctx.shadowBlur = 36;
  ctx.shadowColor = 'rgba(255,255,255,0.88)';
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.7;
  buildPath();
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.globalAlpha = 0.35;
  buildPath();
  ctx.lineWidth = 22;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowBlur = 0;
}

function drawSparkles(ctx: CanvasRenderingContext2D, sparkles: Sparkle[]): void {
  for (const sparkle of sparkles) {
    ctx.save();
    ctx.globalAlpha = sparkle.alpha;
    ctx.fillStyle = `hsl(${sparkle.hue}, 100%, 76%)`;
    ctx.shadowBlur = 24;
    ctx.shadowColor = `hsl(${sparkle.hue}, 100%, 76%)`;
    ctx.beginPath();
    ctx.arc(sparkle.x, sparkle.y, sparkle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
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

export const rainbowWaveformVisualizer: VisualizerModule = {
  id: 'rainbow-waveform',
  name: 'Rainbow Waveform',
  tags: ['waveform', 'spectrum', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new RainbowWaveformVisualizer(canvas)
};
