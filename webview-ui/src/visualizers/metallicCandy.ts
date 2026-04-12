import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const SMOOTHING = 0.18;

class MetallicCandyVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly peaks = new Float32Array(128);
  private readonly levels = new Float32Array(128);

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

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    const scale = Math.min(
      this.width / SCENE_WIDTH,
      this.height / SCENE_HEIGHT
    );
    const scaledSceneWidth = SCENE_WIDTH * scale;
    const scaledSceneHeight = SCENE_HEIGHT * scale;
    const offsetX = (this.width - scaledSceneWidth) / 2;
    const offsetY = (this.height - scaledSceneHeight) / 2;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackdrop(ctx);
    drawSheen(ctx);
    drawBars(ctx, frequencyData, this.levels, this.peaks, isPlaying);
    drawFloorGlow(ctx);

    ctx.restore();
  }

  public dispose(): void {
    this.peaks.fill(0);
    this.levels.fill(0);
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D): void {
  const width = SCENE_WIDTH;
  const height = SCENE_HEIGHT;

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0a0014');
  bg.addColorStop(1, '#130027');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const nebulaA = ctx.createRadialGradient(width * 0.7, height * 0.2, 0, width * 0.7, height * 0.2, width * 0.46);
  nebulaA.addColorStop(0, 'rgba(26, 0, 55, 0.95)');
  nebulaA.addColorStop(0.4, 'rgba(26, 0, 55, 0.24)');
  nebulaA.addColorStop(1, 'rgba(26, 0, 55, 0)');
  ctx.fillStyle = nebulaA;
  ctx.fillRect(0, 0, width, height);

  const nebulaB = ctx.createRadialGradient(width * 0.2, height * 0.8, 0, width * 0.2, height * 0.8, width * 0.42);
  nebulaB.addColorStop(0, 'rgba(0, 40, 58, 0.84)');
  nebulaB.addColorStop(0.45, 'rgba(0, 40, 58, 0.16)');
  nebulaB.addColorStop(1, 'rgba(0, 40, 58, 0)');
  ctx.fillStyle = nebulaB;
  ctx.fillRect(0, 0, width, height);
}

function drawSheen(ctx: CanvasRenderingContext2D): void {
  const width = SCENE_WIDTH;
  const height = SCENE_HEIGHT;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(255,255,255,0.06)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  frequencyData: Uint8Array,
  levels: Float32Array,
  peaks: Float32Array,
  isPlaying: boolean
): void {
  const width = SCENE_WIDTH;
  const height = SCENE_HEIGHT;
  const barCount = 64;
  const gap = Math.max(4, width * 0.003);
  const barWidth = (width - gap * (barCount - 1)) / barCount;
  const maxBarHeight = height * 0.82;
  const baselineY = height - 18;
  const bands = makeLogBands(barCount, frequencyData.length);
  const rainbow = makeRainbowGradient(ctx, width);

  for (let index = 0; index < barCount; index += 1) {
    const [lo, hi] = bands[index];
    let sum = 0;
    let count = 0;
    for (let bin = lo; bin <= hi; bin += 1) {
      sum += frequencyData[bin] ?? 0;
      count += 1;
    }

    const level = count > 0 ? (sum / count) / 255 : 0;
    const targetLevel = isPlaying ? level : 0;
    levels[index] += (targetLevel - levels[index]) * SMOOTHING;
    const visualLevel = levels[index];
    if (visualLevel > peaks[index]) {
      peaks[index] = visualLevel;
    } else {
      peaks[index] = Math.max(0, peaks[index] - 0.0075);
    }

    const barHeight = Math.max(4, visualLevel * maxBarHeight);
    const x = index * (barWidth + gap);
    const y = baselineY - barHeight;

    ctx.save();
    ctx.fillStyle = rainbow;
    ctx.shadowColor = 'rgba(255, 0, 200, 0.18)';
    ctx.shadowBlur = 8;
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#ffffff';
    const stripeHeight = 10;
    for (let stripeY = y; stripeY < y + barHeight; stripeY += stripeHeight * 2) {
      ctx.fillRect(x, stripeY, barWidth, stripeHeight);
    }
    ctx.globalAlpha = 1;

    const peakY = baselineY - peaks[index] * maxBarHeight - 4;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.shadowColor = 'rgba(0, 220, 255, 0.22)';
    ctx.shadowBlur = 4;
    ctx.fillRect(x, Math.min(peakY, y), barWidth, 2);
    ctx.restore();
  }
}

function drawFloorGlow(ctx: CanvasRenderingContext2D): void {
  const width = SCENE_WIDTH;
  const height = SCENE_HEIGHT;
  const floor = ctx.createLinearGradient(0, height - 12, 0, height);
  floor.addColorStop(0, 'rgba(255,255,255,0.45)');
  floor.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, height - 12, width, 12);
}

function makeRainbowGradient(ctx: CanvasRenderingContext2D, width: number): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  const stops = ['#ff0077', '#ff8a00', '#ffee00', '#21ff00', '#00ffc8', '#0090ff', '#b400ff', '#ff0077'];
  stops.forEach((color, index) => {
    gradient.addColorStop(index / (stops.length - 1), color);
  });
  return gradient;
}

function makeLogBands(nBars: number, nBins: number): Array<[number, number]> {
  const bands: Array<[number, number]> = [];
  const minIndex = 2;
  const maxIndex = nBins - 1;
  const minLog = Math.log10(minIndex + 1);
  const maxLog = Math.log10(maxIndex + 1);

  for (let index = 0; index < nBars; index += 1) {
    const t0 = index / nBars;
    const t1 = (index + 1) / nBars;
    const lo = Math.floor(Math.pow(10, minLog + (maxLog - minLog) * t0)) - 1;
    const hi = Math.floor(Math.pow(10, minLog + (maxLog - minLog) * t1)) - 1;
    bands.push([Math.max(minIndex, lo), Math.min(maxIndex, Math.max(lo + 1, hi))]);
  }

  return bands;
}

export const metallicCandyVisualizer: VisualizerModule = {
  id: 'metallic-candy',
  name: 'Metallic Candy',
  tags: ['meter', 'neon', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new MetallicCandyVisualizer(canvas)
};
