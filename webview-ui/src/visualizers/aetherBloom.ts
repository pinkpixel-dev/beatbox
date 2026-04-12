import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const BLOOM_SEGMENTS = 192;

class AetherBloomVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private drift = 0;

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
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const centerX = SCENE_WIDTH * 0.5;
    const centerY = SCENE_HEIGHT * 0.5;
    const timeSeconds = time * 0.001;
    const overallEnergy = average(frequencyData.subarray(0, Math.min(64, frequencyData.length))) / 255;
    const bassEnergy = average(frequencyData.subarray(0, Math.min(18, frequencyData.length))) / 255;
    const motionEnergy = isPlaying ? overallEnergy : overallEnergy * 0.22;

    // Bigger overall footprint so the visual fills more of the webview.
    const baseRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.19;
    const radiusScale = baseRadius + motionEnergy * baseRadius * 0.8;

    this.drift += 0.003 + motionEnergy * 0.03;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackdrop(ctx, centerX, centerY, bassEnergy, timeSeconds);

    ctx.fillStyle = `rgba(3, 4, 26, ${isPlaying ? 0.08 : 0.22})`;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    drawCentralGlow(ctx, centerX, centerY, baseRadius, motionEnergy, timeSeconds);
    drawBloomLines(ctx, frequencyData, centerX, centerY, radiusScale, timeSeconds, this.drift, isPlaying);

    ctx.restore();
  }

  public dispose(): void {}
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  bassEnergy: number,
  timeSeconds: number
): void {
  const background = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  background.addColorStop(0, '#020316');
  background.addColorStop(1, '#060928');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  for (let index = 0; index < 4; index += 1) {
    const radius = 220 + index * 145 + bassEnergy * 190;
    const x = centerX + Math.sin(timeSeconds * (0.14 + index * 0.03) + index) * 180;
    const y = centerY + Math.cos(timeSeconds * (0.11 + index * 0.025) + index * 1.7) * 120;
    const hue = 220 + index * 20;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, `hsla(${hue}, 96%, 70%, ${0.12 + bassEnergy * 0.16})`);
    halo.addColorStop(1, 'rgba(3, 4, 26, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  }
}

function drawCentralGlow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  baseRadius: number,
  overallEnergy: number,
  timeSeconds: number
): void {
  const innerGlowRadius = baseRadius * 0.34;
  const outerGlowRadius = baseRadius * (1.7 + overallEnergy * 0.38);
  const gradient = ctx.createRadialGradient(centerX, centerY, innerGlowRadius, centerX, centerY, outerGlowRadius);

  gradient.addColorStop(0, `rgba(210, 226, 255, ${0.55 + overallEnergy * 0.3})`);
  gradient.addColorStop(0.28, `rgba(156, 186, 255, ${0.34 + overallEnergy * 0.28})`);
  gradient.addColorStop(0.55, `rgba(98, 132, 255, ${0.24 + overallEnergy * 0.32})`);
  gradient.addColorStop(1, 'rgba(3, 4, 26, 0)');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(centerX, centerY, outerGlowRadius, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = `rgba(182, 205, 255, ${0.58 + overallEnergy * 0.28})`;
  ctx.lineWidth = 1.8 + overallEnergy * 2.8;
  ctx.shadowBlur = 24;
  ctx.shadowColor = 'rgba(150, 188, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(centerX, centerY, baseRadius * (0.97 + Math.sin(timeSeconds * 1.8) * 0.04), 0, TAU);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawBloomLines(
  ctx: CanvasRenderingContext2D,
  frequencyData: Uint8Array,
  centerX: number,
  centerY: number,
  radiusScale: number,
  timeSeconds: number,
  drift: number,
  isPlaying: boolean
): void {
  const maxExtension = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.30;
  const segmentCount = Math.max(BLOOM_SEGMENTS, frequencyData.length || BLOOM_SEGMENTS);
  const angleStep = TAU / segmentCount;

  ctx.save();
  ctx.lineCap = 'round';

  for (let index = 0; index < segmentCount; index += 1) {
    const sampleIndex = frequencyData.length > 0 ? Math.floor((index / segmentCount) * frequencyData.length) : 0;
    const amplitude = (frequencyData[sampleIndex] ?? 0) / 255;
    const normalizedAmp = isPlaying ? amplitude : amplitude * 0.3;
    const wobble = Math.sin(timeSeconds * 0.8 + index * 0.17 + drift) * 10;
    const angle = angleStep * index + drift * 0.3;
    const distance = radiusScale + normalizedAmp * maxExtension + wobble;

    const hue = 220 + (index / segmentCount) * 100;
    const saturation = 76 + normalizedAmp * 22;
    const lightness = 64 + normalizedAmp * 24;
    const alpha = 0.34 + normalizedAmp * 0.78;

    const startX = centerX + Math.cos(angle) * radiusScale;
    const startY = centerY + Math.sin(angle) * radiusScale;
    const endX = centerX + Math.cos(angle) * distance;
    const endY = centerY + Math.sin(angle) * distance;

    ctx.strokeStyle = `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
    ctx.shadowColor = `hsla(${hue}, 95%, 76%, ${0.42 + normalizedAmp * 0.42})`;
    ctx.shadowBlur = 9 + normalizedAmp * 16;
    ctx.lineWidth = 1.1 + normalizedAmp * 2.6;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    if (normalizedAmp > 0.4) {
      ctx.fillStyle = `hsla(${(hue + 18) % 360}, 100%, 86%, ${0.45 + normalizedAmp * 0.5})`;
      ctx.beginPath();
      ctx.arc(endX, endY, 1.5 + normalizedAmp * 3.1, 0, TAU);
      ctx.fill();
    }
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

export const aetherBloomVisualizer: VisualizerModule = {
  id: 'aether-bloom',
  name: 'Aether Bloom',
  tags: ['radial', 'ethereal', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new AetherBloomVisualizer(canvas)
};
