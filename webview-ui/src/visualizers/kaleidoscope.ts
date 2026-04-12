import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const SIDES = 12;
const TRAIL_ALPHA = 0.1;
const LEVEL_SMOOTHING = 0.14;
const ROTATION_SPEED = 0.00005;
const HUE_SPEED = 0.02;

class KaleidoscopeVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly smoothedBins = new Float32Array(256);
  private smoothedAmplitude = 0;
  private animationTime = 0;
  private lastNow = 0;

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

    const now =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();

    if (this.lastNow === 0) {
      this.lastNow = now;
    }

    const deltaMs = Math.min(50, Math.max(0, now - this.lastNow));
    this.lastNow = now;
    this.animationTime += deltaMs;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    ctx.setTransform(
      this.dpr,
      0,
      0,
      this.dpr,
      offsetX * this.dpr,
      offsetY * this.dpr
    );
    ctx.scale(scale, scale);

    drawTrailBackground(ctx);
    drawVignette(ctx);

    const avgAmplitude = getAverageAmplitude(frequencyData);
    const targetAmplitude = isPlaying ? avgAmplitude : 0;
    this.smoothedAmplitude += (targetAmplitude - this.smoothedAmplitude) * 0.08;

    smoothFrequencyBins(frequencyData, this.smoothedBins, isPlaying);

    drawKaleidoscope(
      ctx,
      this.smoothedBins,
      this.smoothedAmplitude,
      this.animationTime
    );

    ctx.restore();
  }

  public dispose(): void {
    this.smoothedBins.fill(0);
    this.smoothedAmplitude = 0;
    this.animationTime = 0;
    this.lastNow = 0;
  }
}

function drawTrailBackground(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = `rgba(13, 13, 26, ${TRAIL_ALPHA})`;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_HEIGHT * 0.12,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.7
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.7, 'rgba(0, 0, 0, 0.08)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawKaleidoscope(
  ctx: CanvasRenderingContext2D,
  smoothedBins: Float32Array,
  smoothedAmplitude: number,
  time: number
): void {
  const centerX = SCENE_WIDTH / 2;
  const centerY = SCENE_HEIGHT / 2;
  const maxDimension = Math.max(SCENE_WIDTH, SCENE_HEIGHT);

  const baseRadius = 50 + smoothedAmplitude * 50;
  const dynamicScale = 1 + smoothedAmplitude * 0.1;
  const rotationAngle = (Math.PI * 2) / SIDES;
  const visualBufferLength = Math.min(
    Math.floor(smoothedBins.length / 3),
    smoothedBins.length
  );

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(time * ROTATION_SPEED);
  ctx.scale(dynamicScale, dynamicScale);

  for (let side = 0; side < SIDES; side += 1) {
    ctx.rotate(rotationAngle);

    const hue = (side * (360 / SIDES) + time * HUE_SPEED) % 360;
    const stroke = `hsl(${hue}, 90%, 65%)`;
    const glow = `hsla(${hue}, 100%, 50%, 0.95)`;

    drawSegment(
      ctx,
      smoothedBins,
      visualBufferLength,
      baseRadius,
      maxDimension,
      stroke,
      glow
    );

    ctx.save();
    ctx.scale(1, -1);
    drawSegment(
      ctx,
      smoothedBins,
      visualBufferLength,
      baseRadius,
      maxDimension,
      stroke,
      glow
    );
    ctx.restore();
  }

  ctx.restore();
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  smoothedBins: Float32Array,
  visualBufferLength: number,
  baseRadius: number,
  maxDimension: number,
  strokeStyle: string,
  shadowColor: string
): void {
  ctx.beginPath();
  ctx.moveTo(baseRadius, 0);

  for (let i = 0; i < visualBufferLength; i += 1) {
    const value = smoothedBins[i] ?? 0;
    const barHeight = value * 510;
    const angle = (Math.PI / visualBufferLength) * i;
    const radius =
      baseRadius + barHeight + (i / visualBufferLength) * (maxDimension / 2);

    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.5;

    ctx.lineTo(x, y);
  }

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 3;
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = 15;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function smoothFrequencyBins(
  frequencyData: Uint8Array,
  smoothedBins: Float32Array,
  isPlaying: boolean
): void {
  const length = Math.min(smoothedBins.length, frequencyData.length);

  for (let i = 0; i < length; i += 1) {
    const target = isPlaying ? (frequencyData[i] ?? 0) / 255 : 0;
    smoothedBins[i] += (target - smoothedBins[i]) * LEVEL_SMOOTHING;
  }

  for (let i = length; i < smoothedBins.length; i += 1) {
    smoothedBins[i] += (0 - smoothedBins[i]) * LEVEL_SMOOTHING;
  }
}

function getAverageAmplitude(frequencyData: Uint8Array): number {
  if (frequencyData.length === 0) {
    return 0;
  }

  let sum = 0;
  for (let i = 0; i < frequencyData.length; i += 1) {
    sum += frequencyData[i] ?? 0;
  }

  return (sum / frequencyData.length) / 255;
}

export const kaleidoscopeVisualizer: VisualizerModule = {
  id: 'kaleidoscope',
  name: 'Kaleidoscope',
  tags: ['kaleidoscope', 'neon', 'canvas-2d', 'psychedelic'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new KaleidoscopeVisualizer(canvas)
};
