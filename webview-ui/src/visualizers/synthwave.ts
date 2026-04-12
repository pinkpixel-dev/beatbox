import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;

interface SynthwaveState {
  bass: number;
  mid: number;
  treble: number;
  level: number;
  waveform: number;
  smoothedBass: number;
  smoothedMid: number;
  smoothedTreble: number;
  smoothedLevel: number;
  pulse: number;
}

class SynthwaveVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly state: SynthwaveState = {
    bass: 0,
    mid: 0,
    treble: 0,
    level: 0,
    waveform: 0,
    smoothedBass: 0,
    smoothedMid: 0,
    smoothedTreble: 0,
    smoothedLevel: 0,
    pulse: 0
  };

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
    const { ctx, frequencyData, timeData, time, isPlaying } = frame;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    this.updateAudioState(frequencyData, timeData, isPlaying);

    const horizon = SCENE_HEIGHT * 0.56;
    drawBackground(ctx);
    drawSky(ctx, this.state, time, horizon);
    drawMountains(ctx, this.state, time, horizon);
    drawGrid(ctx, this.state, time, horizon);

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.font = `${Math.max(11, Math.floor(SCENE_HEIGHT * 0.018))}px Inter, system-ui, sans-serif`;
    ctx.fillText('Synthwave Grid', 18, SCENE_HEIGHT - 18);

    ctx.restore();
  }

  public dispose(): void {
    // Nothing persistent to clean up right now.
  }

  private updateAudioState(frequencyData: Uint8Array, timeData: Uint8Array, isPlaying: boolean): void {
    if (!isPlaying || frequencyData.length === 0 || timeData.length === 0) {
      this.state.smoothedBass *= 0.94;
      this.state.smoothedMid *= 0.94;
      this.state.smoothedTreble *= 0.94;
      this.state.smoothedLevel *= 0.94;
      this.state.pulse *= 0.92;
      this.state.bass = 0;
      this.state.mid = 0;
      this.state.treble = 0;
      this.state.level = 0;
      this.state.waveform = 0;
      return;
    }

    let bass = 0;
    let mid = 0;
    let treble = 0;
    let bassCount = 0;
    let midCount = 0;
    let trebleCount = 0;

    const len = frequencyData.length;

    for (let index = 0; index < len; index += 1) {
      const value = frequencyData[index] / 255;
      const t = index / len;

      if (t < 0.12) {
        bass += value;
        bassCount += 1;
      } else if (t < 0.45) {
        mid += value;
        midCount += 1;
      } else {
        treble += value;
        trebleCount += 1;
      }
    }

    bass /= Math.max(1, bassCount);
    mid /= Math.max(1, midCount);
    treble /= Math.max(1, trebleCount);

    let waveform = 0;
    for (let index = 0; index < timeData.length; index += 1) {
      const centered = (timeData[index] - 128) / 128;
      waveform += Math.abs(centered);
    }
    waveform /= timeData.length;

    const level = bass * 0.45 + mid * 0.35 + treble * 0.2;
    const pulse = clamp(bass * 1.6 + waveform * 1.2 + level * 0.5, 0, 1);

    this.state.bass = bass;
    this.state.mid = mid;
    this.state.treble = treble;
    this.state.level = level;
    this.state.waveform = waveform;

    this.state.smoothedBass += (bass - this.state.smoothedBass) * 0.18;
    this.state.smoothedMid += (mid - this.state.smoothedMid) * 0.16;
    this.state.smoothedTreble += (treble - this.state.smoothedTreble) * 0.14;
    this.state.smoothedLevel += (level - this.state.smoothedLevel) * 0.16;
    this.state.pulse += (pulse - this.state.pulse) * 0.22;
  }
}

function drawBackground(ctx: CanvasRenderingContext2D): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  gradient.addColorStop(0, '#090312');
  gradient.addColorStop(0.55, '#070210');
  gradient.addColorStop(1, '#040109');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  state: SynthwaveState,
  time: number,
  horizon: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, horizon);
  gradient.addColorStop(0, '#63189a');
  gradient.addColorStop(0.22, '#9520a3');
  gradient.addColorStop(0.52, '#bf1b7e');
  gradient.addColorStop(0.78, '#ff184f');
  gradient.addColorStop(1, '#ff4a1b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, horizon);

  const starCount = 90;
  for (let index = 0; index < starCount; index += 1) {
    const px = fract(index * 73.13) * SCENE_WIDTH;
    const py = fract((index + 17) * 91.77) * SCENE_HEIGHT * 0.34;
    const twinkle = 0.35 + 0.65 * Math.sin(time * 0.0012 + index * 1.73);
    const radius = 0.4 + state.smoothedTreble * 1.15 * twinkle;

    ctx.fillStyle = `rgba(255,255,255,${0.08 + twinkle * 0.28})`;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const sunX = SCENE_WIDTH * 0.5;
  const baseRadius = Math.max(34, SCENE_HEIGHT * 0.12);
  const sunRadius = baseRadius + state.pulse * SCENE_HEIGHT * 0.035;
  const sunY = horizon - sunRadius * (0.95 + state.smoothedMid * 0.35);

  const glow = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.15, sunX, sunY, sunRadius * 2.8);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  glow.addColorStop(0.28, 'rgba(255, 159, 88, 0.72)');
  glow.addColorStop(0.55, 'rgba(255, 64, 86, 0.42)');
  glow.addColorStop(1, 'rgba(255, 0, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.clip();

  const sunGradient = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
  sunGradient.addColorStop(0, '#e2bf67');
  sunGradient.addColorStop(0.7, '#d3a84b');
  sunGradient.addColorStop(1, '#c99638');
  ctx.fillStyle = sunGradient;
  ctx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

  const bandCount = 4;
  const bandThickness = sunRadius * 0.11;
  const bandSpacing = sunRadius * 0.15;
  const bandStart = sunY + sunRadius * 0.14 + state.smoothedBass * sunRadius * 0.03;

  for (let index = 0; index < bandCount; index += 1) {
    const y = bandStart + index * bandSpacing;
    const widthFactor = 0.55 + index * 0.11;
    const bandWidth = sunRadius * widthFactor * 2;

    ctx.fillStyle =
      index === bandCount - 1
        ? 'rgba(255, 82, 70, 0.98)'
        : 'rgba(255, 92, 72, 0.92)';

    ctx.fillRect(sunX - bandWidth * 0.5, y, bandWidth, bandThickness);
  }

  ctx.restore();

  const horizonFlare = ctx.createLinearGradient(0, horizon - SCENE_HEIGHT * 0.03, 0, horizon + SCENE_HEIGHT * 0.05);
  horizonFlare.addColorStop(0, 'rgba(255, 210, 120, 0)');
  horizonFlare.addColorStop(0.45, `rgba(255, 192, 96, ${0.15 + state.pulse * 0.28})`);
  horizonFlare.addColorStop(1, 'rgba(255, 72, 100, 0)');
  ctx.fillStyle = horizonFlare;
  ctx.fillRect(0, horizon - SCENE_HEIGHT * 0.03, SCENE_WIDTH, SCENE_HEIGHT * 0.08);
}

function drawMountains(
  ctx: CanvasRenderingContext2D,
  state: SynthwaveState,
  time: number,
  horizon: number
): void {
  const segments = 15;
  const peakLift = SCENE_HEIGHT * 0.1 + state.smoothedMid * SCENE_HEIGHT * 0.035;
  const pulseLift = state.pulse * SCENE_HEIGHT * 0.02;

  for (let layer = 0; layer < 2; layer += 1) {
    const baseY = horizon + layer * SCENE_HEIGHT * 0.015;
    const amplitude = peakLift * (layer === 0 ? 1 : 0.8) + pulseLift * (layer === 0 ? 1 : 0.6);

    ctx.beginPath();
    ctx.moveTo(-SCENE_WIDTH * 0.08, SCENE_HEIGHT);

    for (let index = -1; index <= segments + 1; index += 1) {
      const x = (index / segments) * SCENE_WIDTH;
      const jitter = Math.sin(index * 1.91 + time * 0.00055 + layer) * SCENE_WIDTH * 0.018;
      const peak = Math.sin(index * 1.23 + layer * 0.7) * 0.5 + 0.5;
      const y =
        baseY -
        amplitude * (0.25 + peak * 0.95) -
        Math.abs(Math.cos(index * 2.37 + layer)) * SCENE_HEIGHT * 0.02;

      ctx.lineTo(x + jitter, y);
    }

    ctx.lineTo(SCENE_WIDTH * 1.08, SCENE_HEIGHT);
    ctx.closePath();

    const fill = ctx.createLinearGradient(0, baseY - amplitude, 0, SCENE_HEIGHT);
    if (layer === 0) {
      fill.addColorStop(0, 'rgba(82, 0, 79, 0.9)');
      fill.addColorStop(1, 'rgba(24, 0, 40, 1)');
    } else {
      fill.addColorStop(0, 'rgba(112, 0, 98, 0.68)');
      fill.addColorStop(1, 'rgba(36, 0, 52, 0.82)');
    }

    ctx.fillStyle = fill;
    ctx.fill();

    ctx.strokeStyle =
      layer === 0
        ? `rgba(255, 60, 190, ${0.48 + state.smoothedTreble * 0.18})`
        : `rgba(255, 80, 150, ${0.2 + state.smoothedTreble * 0.12})`;
    ctx.lineWidth = layer === 0 ? 1.5 : 1;
    ctx.stroke();
  }
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  state: SynthwaveState,
  time: number,
  horizon: number
): void {
  const gridHeight = SCENE_HEIGHT - horizon;

  const horizonGlow = ctx.createLinearGradient(0, horizon - SCENE_HEIGHT * 0.08, 0, horizon + SCENE_HEIGHT * 0.26);
  horizonGlow.addColorStop(0, `rgba(255, 70, 160, ${0.18 + state.pulse * 0.15})`);
  horizonGlow.addColorStop(0.6, 'rgba(120, 16, 90, 0.18)');
  horizonGlow.addColorStop(1, 'rgba(20, 0, 30, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, horizon - SCENE_HEIGHT * 0.08, SCENE_WIDTH, SCENE_HEIGHT * 0.28);

  ctx.fillStyle = '#180028';
  ctx.fillRect(0, horizon, SCENE_WIDTH, SCENE_HEIGHT - horizon);

  const lineBoost = 1 + state.pulse * 1.35 + state.smoothedBass * 0.8;

  const verticalLines = 14;
  ctx.lineWidth = 1.2 + state.pulse * 0.9;
  ctx.strokeStyle = `rgba(231, 72, 255, ${0.28 + state.pulse * 0.22})`;

  for (let index = -verticalLines; index <= verticalLines; index += 1) {
    const spread = index / verticalLines;
    const x1 = SCENE_WIDTH * 0.5 + spread * SCENE_WIDTH * 0.06;
    const x2 = SCENE_WIDTH * 0.5 + spread * SCENE_WIDTH * 0.98;

    ctx.beginPath();
    ctx.moveTo(x1, horizon);
    ctx.lineTo(x2, SCENE_HEIGHT);
    ctx.stroke();
  }

  const speed = 0.2 + state.smoothedLevel * 0.9 + state.pulse * 0.5;
  const rows = 30;

  for (let index = 0; index < rows; index += 1) {
    const z = (index + time * 0.001 * speed * 24) % rows;
    const depth = z / rows;
    const y = horizon + Math.pow(depth, 1.55) * gridHeight;

    const wave =
      Math.sin(index * 0.6 + time * 0.0022) * 10 * state.smoothedMid +
      Math.sin(index * 0.24 + time * 0.0015) * 18 * state.smoothedBass +
      Math.sin(index * 1.1 + time * 0.0031) * 8 * state.waveform;

    const alpha = 0.08 + depth * 0.38 + state.pulse * 0.16;
    ctx.strokeStyle = `rgba(255, 55, 205, ${alpha})`;
    ctx.lineWidth = 1 + depth * 1.1 * lineBoost;

    ctx.beginPath();
    ctx.moveTo(0, y + wave);
    ctx.lineTo(SCENE_WIDTH, y - wave * 0.45);
    ctx.stroke();
  }

  ctx.strokeStyle = `rgba(255, 120, 255, ${0.78 + state.pulse * 0.2})`;
  ctx.lineWidth = 2 + state.pulse * 2.2;
  ctx.beginPath();

  for (let x = 0; x <= SCENE_WIDTH; x += 5) {
    const nx = x / SCENE_WIDTH;
    const y =
      horizon +
      Math.sin(nx * 8 + time * 0.0018) * 14 * state.smoothedBass +
      Math.sin(nx * 21 + time * 0.0034) * 8 * state.waveform +
      Math.sin(nx * 42 + time * 0.0046) * 5 * state.pulse;

    if (x === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.stroke();

  const centerFlashAlpha = 0.08 + state.pulse * 0.22;
  const roadGlow = ctx.createLinearGradient(SCENE_WIDTH * 0.5, horizon, SCENE_WIDTH * 0.5, SCENE_HEIGHT);
  roadGlow.addColorStop(0, `rgba(255, 170, 90, ${centerFlashAlpha})`);
  roadGlow.addColorStop(0.25, `rgba(255, 90, 180, ${centerFlashAlpha * 0.7})`);
  roadGlow.addColorStop(1, 'rgba(255, 80, 220, 0)');

  ctx.fillStyle = roadGlow;
  ctx.beginPath();
  ctx.moveTo(SCENE_WIDTH * 0.47, horizon);
  ctx.lineTo(SCENE_WIDTH * 0.53, horizon);
  ctx.lineTo(SCENE_WIDTH * 0.65, SCENE_HEIGHT);
  ctx.lineTo(SCENE_WIDTH * 0.35, SCENE_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fract(value: number): number {
  return value - Math.floor(value);
}

export const synthwaveVisualizer: VisualizerModule = {
  id: 'synthwave',
  name: 'Synthwave',
  tags: ['synthwave', 'grid', 'retro', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new SynthwaveVisualizer(canvas)
};
