import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const PLASMA_SCALE = 0.25;
const BAR_COUNT = 64;
const ASCII_COLS = 120;
const ASCII_ROWS = 34;
const SMOOTHING = 0.16;

class SynthBoardVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private time = 0;
  private lastNow = 0;

  private readonly peaks = new Float32Array(BAR_COUNT);
  private readonly levels = new Float32Array(BAR_COUNT);
  private readonly waveform = new Float32Array(ASCII_COLS);
  private readonly smoothedFrequency = new Float32Array(256);

  private readonly plasmaCanvas: HTMLCanvasElement;
  private readonly plasmaCtx: CanvasRenderingContext2D;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.plasmaCanvas = document.createElement('canvas');
    const ctx = this.plasmaCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not create offscreen plasma context.');
    }
    this.plasmaCtx = ctx;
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
    const { ctx, frequencyData, isPlaying } = frame;
    const timeDomainData =
      (frame as VisualizerFrame & { timeDomainData?: Uint8Array }).timeDomainData;

    const now =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();

    if (this.lastNow === 0) {
      this.lastNow = now;
    }

    const deltaMs = Math.min(50, Math.max(0, now - this.lastNow));
    this.lastNow = now;
    this.time += deltaMs;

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
    ctx.setTransform(
      this.dpr,
      0,
      0,
      this.dpr,
      offsetX * this.dpr,
      offsetY * this.dpr
    );
    ctx.scale(scale, scale);

    drawBackground(ctx);
    drawPlasma(ctx, this.plasmaCanvas, this.plasmaCtx, this.time);
    drawGrid(ctx);

    smoothFrequencyData(frequencyData, this.smoothedFrequency, isPlaying);
    updateBars(frequencyData, this.levels, this.peaks, isPlaying);
    updateWaveform(timeDomainData, this.waveform, this.time, isPlaying);

    drawTunnel(ctx, this.smoothedFrequency, this.time, isPlaying);
    drawBars(ctx, this.levels, this.peaks, this.time);
    drawAsciiWave(ctx, this.waveform, this.time);
    drawGlow(ctx);
    drawScanlines(ctx);
    drawVignette(ctx);

    ctx.restore();
  }

  public dispose(): void {
    this.peaks.fill(0);
    this.levels.fill(0);
    this.waveform.fill(0);
    this.smoothedFrequency.fill(0);
    this.time = 0;
    this.lastNow = 0;
  }
}

function drawBackground(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  bg.addColorStop(0, '#05060a');
  bg.addColorStop(1, '#02040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawPlasma(
  ctx: CanvasRenderingContext2D,
  plasmaCanvas: HTMLCanvasElement,
  plasmaCtx: CanvasRenderingContext2D,
  time: number
): void {
  const pw = Math.max(1, Math.floor(SCENE_WIDTH * PLASMA_SCALE));
  const ph = Math.max(1, Math.floor(SCENE_HEIGHT * PLASMA_SCALE));
  plasmaCanvas.width = pw;
  plasmaCanvas.height = ph;

  const image = plasmaCtx.createImageData(pw, ph);

  for (let y = 0; y < ph; y += 1) {
    for (let x = 0; x < pw; x += 1) {
      const index = (y * pw + x) * 4;

      const v =
        (
          Math.sin(x * 0.045 + time * 0.0010) +
          Math.sin(x * 0.022 + y * 0.03 + time * 0.00075) +
          Math.sin((x + y) * 0.015 + time * 0.0006)
        ) / 3;

      const n = (v + 1) * 0.5;
      const color = lerpPalette(
        ['#080a12', '#001426', '#012447', '#003a66', '#00a88f', '#b8dede'],
        n
      );

      image.data[index] = color[0];
      image.data[index + 1] = color[1];
      image.data[index + 2] = color[2];
      image.data[index + 3] = 255;
    }
  }

  plasmaCtx.putImageData(image, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 0.32;
  ctx.drawImage(plasmaCanvas, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  // Darken it back down so the motion stays subtle instead of strobing like a maniac.
  ctx.fillStyle = 'rgba(2, 4, 10, 0.42)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();

  const step = 24;
  for (let x = 0; x <= SCENE_WIDTH; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, SCENE_HEIGHT);
  }
  for (let y = 0; y <= SCENE_HEIGHT; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(SCENE_WIDTH, y);
  }

  ctx.stroke();
  ctx.restore();
}

function updateBars(
  frequencyData: Uint8Array,
  levels: Float32Array,
  peaks: Float32Array,
  isPlaying: boolean
): void {
  for (let i = 0; i < BAR_COUNT; i += 1) {
    const startBin = Math.floor((i / BAR_COUNT) * frequencyData.length);
    const endBin = Math.floor(((i + 1) / BAR_COUNT) * frequencyData.length);

    let sum = 0;
    let count = 0;

    // Average neighboring bins so more bars show motion instead of only a few isolated ones.
    for (let bin = Math.max(0, startBin - 1); bin < Math.min(frequencyData.length, endBin + 2); bin += 1) {
      sum += frequencyData[bin] ?? 0;
      count += 1;
    }

    const value = count > 0 ? (sum / count / 255) * (isPlaying ? 1 : 0) : 0;

    levels[i] += (value - levels[i]) * SMOOTHING;

    if (levels[i] > peaks[i]) {
      peaks[i] = levels[i];
    } else {
      peaks[i] = Math.max(0, peaks[i] - 0.010);
    }
  }
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  levels: Float32Array,
  peaks: Float32Array,
  time: number
): void {
  const columnWidth = SCENE_WIDTH / BAR_COUNT;
  const barWidth = columnWidth - 2;
  const maxHeight = SCENE_HEIGHT * 0.9;
  const baseline = SCENE_HEIGHT - 18;

  for (let i = 0; i < BAR_COUNT; i += 1) {
    const level = levels[i];

    // Slight height boost so the bars feel fuller without going totally feral.
    const boostedLevel = Math.min(1, level * 1.28);
    const height = Math.max(4, boostedLevel * maxHeight);

    const x = i * columnWidth + (columnWidth - barWidth) * 0.5;
    const y = baseline - height;
    const hue = 180 + i * 3 + Math.sin(time * 0.002 + i) * 30;

    ctx.save();
    ctx.fillStyle = `hsl(${hue}, 90%, 55%)`;
    ctx.shadowColor = `hsla(${hue}, 100%, 60%, 0.32)`;
    ctx.shadowBlur = 7;
    roundRect(ctx, x, y, barWidth, height, 6);
    ctx.fill();

    const peakY = baseline - Math.min(1, peaks[i] * 1.28) * maxHeight;
    ctx.fillStyle = `hsl(${hue}, 90%, 80%)`;
    ctx.fillRect(x + barWidth * 0.5 - 2.5, peakY - 6, 5, 4);
    ctx.restore();
  }
}

function smoothFrequencyData(
  frequencyData: Uint8Array,
  smoothed: Float32Array,
  isPlaying: boolean
): void {
  const length = Math.min(smoothed.length, frequencyData.length);

  for (let i = 0; i < length; i += 1) {
    const target = isPlaying ? (frequencyData[i] ?? 0) / 255 : 0;
    smoothed[i] += (target - smoothed[i]) * 0.12;
  }

  for (let i = length; i < smoothed.length; i += 1) {
    smoothed[i] += (0 - smoothed[i]) * 0.12;
  }
}

function drawTunnel(
  ctx: CanvasRenderingContext2D,
  smoothedFrequency: Float32Array,
  time: number,
  isPlaying: boolean
): void {
  const cx = SCENE_WIDTH / 2;
  const cy = SCENE_HEIGHT / 2;
  const minDim = Math.min(SCENE_WIDTH, SCENE_HEIGHT);
  const rings = 18;
  const spokes = 48;

  const bass = isPlaying
    ? average(smoothedFrequency, 2, 24)
    : Math.sin(time * 0.003) * 0.5 + 0.5;

  ctx.save();

  for (let r = 0; r < rings; r += 1) {
    const t = r / Math.max(1, rings - 1);
    const radius =
      (minDim * 0.06 + t * minDim * 0.5) *
      (1 + bass * 0.2 * Math.sin(time * 0.005 + r));

    ctx.strokeStyle = `hsla(${200 + r * 8}, 90%, 55%, 0.32)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let s = 0; s < spokes; s += 1) {
    const angle = (s / spokes) * Math.PI * 2 + time * 0.0007;
    const x = cx + Math.cos(angle) * minDim * 0.55;
    const y = cy + Math.sin(angle) * minDim * 0.55;

    ctx.strokeStyle = `hsla(${(angle * 180) / Math.PI + 220}, 90%, 55%, 0.18)`;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  ctx.fillStyle = `hsla(${180 + bass * 180}, 100%, 60%, 0.2)`;
  ctx.beginPath();
  ctx.arc(cx, cy, 40 + bass * 80, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateWaveform(
  timeDomainData: Uint8Array | undefined,
  waveform: Float32Array,
  time: number,
  isPlaying: boolean
): void {
  for (let i = 0; i < ASCII_COLS; i += 1) {
    let target = 0;

    if (isPlaying && timeDomainData && timeDomainData.length > 0) {
      const index = Math.floor((i / ASCII_COLS) * timeDomainData.length);
      target = ((timeDomainData[index] ?? 128) - 128) / 128;
    } else {
      target = Math.sin(i * 0.2 + time * 0.01) * 0.5;
    }

    waveform[i] += (target - waveform[i]) * 0.22;
  }
}

function drawAsciiWave(
  ctx: CanvasRenderingContext2D,
  waveform: Float32Array,
  time: number
): void {
  const cellWidth = Math.floor(SCENE_WIDTH / ASCII_COLS);
  const cellHeight = Math.floor(SCENE_HEIGHT / ASCII_ROWS);
  const midRow = Math.floor(ASCII_ROWS / 2);
  const chars = ['·', '░', '▒', '▓', '█'];

  ctx.save();
  ctx.font = '20px monospace';
  ctx.textBaseline = 'top';
  ctx.globalAlpha = 0.9;

  for (let i = 0; i < ASCII_COLS; i += 1) {
    const y = midRow + Math.floor(waveform[i] * 10);
    const charIndex = Math.abs(Math.floor(((waveform[i] + 1) / 2) * (chars.length - 1)));
    const char = chars[Math.max(0, Math.min(chars.length - 1, charIndex))];
    const hue = 280 + Math.sin(time * 0.002 + i) * 40;

    ctx.fillStyle = `hsl(${hue}, 100%, 70%)`;
    ctx.fillText(char, i * cellWidth + 2, y * cellHeight);
  }

  ctx.restore();
}

function drawGlow(ctx: CanvasRenderingContext2D): void {
  ctx.save();

  const glow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_HEIGHT * 0.08,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.55
  );
  glow.addColorStop(0, 'rgba(0,255,213,0.08)');
  glow.addColorStop(0.55, 'rgba(0,255,213,0.025)');
  glow.addColorStop(1, 'rgba(0,255,213,0)');

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.restore();
}

function drawScanlines(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalAlpha = 0.18;

  for (let y = 0; y < SCENE_HEIGHT; y += 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, SCENE_WIDTH, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y + 2, SCENE_WIDTH, 1);
  }

  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  ctx.save();

  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_HEIGHT * 0.15,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.75
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.7, 'rgba(0,0,0,0.16)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.55)');

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width * 0.5, height * 0.5);

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function average(values: Float32Array, start: number, end: number): number {
  let sum = 0;
  let count = 0;

  for (let i = start; i < end && i < values.length; i += 1) {
    sum += values[i];
    count += 1;
  }

  return count > 0 ? sum / count : 0;
}

function lerpPalette(palette: string[], n: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, n));
  const last = palette.length - 1;
  const index = Math.min(last - 1, Math.floor(clamped * last));
  const a = hexToRgb(palette[index]);
  const b = hexToRgb(palette[index + 1]);
  const f = clamped * last - index;

  return [
    Math.round(a.r + (b.r - a.r) * f),
    Math.round(a.g + (b.g - a.g) * f),
    Math.round(a.b + (b.b - a.b) * f)
  ];
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return { r, g, b };
}

export const synthBoardVisualizer: VisualizerModule = {
  id: 'synth-board',
  name: 'Synth Board',
  tags: ['retro', 'crt', 'neon', 'canvas-2d', 'audio-reactive'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new SynthBoardVisualizer(canvas)
};
