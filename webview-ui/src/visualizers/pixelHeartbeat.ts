import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const HEART_COUNT = 15;
const TAU = Math.PI * 2;

const HEART_PIXELS = [
  [0, 1, 1, 0, 0, 0, 1, 1, 0],
  [1, 1, 1, 1, 0, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
  [0, 1, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 1, 1, 1, 1, 1, 0, 0],
  [0, 0, 0, 1, 1, 1, 0, 0, 0],
  [0, 0, 0, 0, 1, 0, 0, 0, 0]
];

class PixelHeart {
  public readonly pulsePhase = Math.random() * TAU;
  public readonly rotationSpeed = (Math.random() - 0.5) * 0.02;
  public rotation = 0;
  public floatOffset = Math.random() * TAU;

  public constructor(
    public x: number,
    public y: number,
    public readonly baseSize: number,
    public readonly colorHue: number
  ) {}

  public update(): void {
    this.floatOffset += 0.04;
    this.rotation += this.rotationSpeed;
  }

  public draw(ctx: CanvasRenderingContext2D, audioLevel: number): void {
    ctx.save();
    ctx.translate(this.x, this.y + Math.sin(this.floatOffset) * 8);
    ctx.rotate(this.rotation);

    const pulse = 1 + audioLevel * 0.5;
    const currentSize = this.baseSize * pulse;
    const pixelSize = currentSize / 9;

    for (let row = 0; row < HEART_PIXELS.length; row += 1) {
      for (let column = 0; column < HEART_PIXELS[row].length; column += 1) {
        if (HEART_PIXELS[row][column] !== 1) {
          continue;
        }

        const hue = (this.colorHue + audioLevel * 30) % 360;
        const brightness = 50 + audioLevel * 30;
        ctx.fillStyle = `hsl(${hue}, 100%, ${brightness}%)`;

        const px = (column - 4.5) * pixelSize;
        const py = (row - 4) * pixelSize;

        if (audioLevel > 0.3) {
          ctx.shadowColor = `hsl(${hue}, 100%, 50%)`;
          ctx.shadowBlur = 20 * audioLevel;
        }

        ctx.fillRect(px, py, pixelSize, pixelSize);
      }
    }

    ctx.restore();
  }
}

class HeartParticle {
  public life = 1;
  public readonly size = 3;

  public constructor(
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    public readonly color: string
  ) {}

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.02;
    this.vy += 0.1;
    return this.life > 0;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.size, this.size);
    ctx.restore();
  }
}

class PixelHeartbeatVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly hearts = Array.from({ length: HEART_COUNT }, (_, index) =>
    new PixelHeart(
      (SCENE_WIDTH / (HEART_COUNT + 1)) * (index + 1),
      SCENE_HEIGHT * 0.5 + (Math.random() - 0.5) * 200,
      40 + Math.random() * 60,
      (360 / HEART_COUNT) * index + 300
    )
  );
  private readonly centerHeart = new PixelHeart(SCENE_WIDTH * 0.5, SCENE_HEIGHT * 0.5, 150, 330);
  private readonly particles: HeartParticle[] = [];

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
    const { ctx, frequencyData } = frame;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const averageFrequency = average(frequencyData) / 256;
    const bassLevel = average(frequencyData.subarray(0, Math.min(10, frequencyData.length))) / 256;
    const leftLevel = average(
      frequencyData.subarray(0, Math.max(1, Math.floor(frequencyData.length * 0.5)))
    ) / 256;
    const rightLevel = average(
      frequencyData.subarray(Math.max(1, Math.floor(frequencyData.length * 0.5)))
    ) / 256;

    if (bassLevel > 0.6 && Math.random() > 0.7) {
      for (let index = 0; index < 5; index += 1) {
        const angle = Math.random() * TAU;
        const speed = 2 + Math.random() * 3;
        this.particles.push(
          new HeartParticle(
            SCENE_WIDTH * 0.5,
            SCENE_HEIGHT * 0.5,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed - 2,
            `hsl(${320 + Math.random() * 60}, 100%, 60%)`
          )
        );
      }
    }

    while (this.particles.length > 240) {
      this.particles.shift();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(26, 10, 31, 0.3)';
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

    const gradient = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    gradient.addColorStop(0, '#1a0a1f');
    gradient.addColorStop(0.5, '#2d0a3d');
    gradient.addColorStop(1, '#1a0a1f');
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    ctx.globalCompositeOperation = 'source-over';

    for (const heart of this.hearts) {
      heart.update();
      heart.draw(ctx, averageFrequency);
    }

    this.centerHeart.update();
    this.centerHeart.draw(ctx, bassLevel);

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.draw(ctx);
      if (!particle.update()) {
        this.particles.splice(index, 1);
      }
    }

    if (averageFrequency > 0.5) {
      ctx.fillStyle = `rgba(255, 20, 147, ${averageFrequency * 0.1})`;
      const gridSize = 20;
      for (let x = 0; x < SCENE_WIDTH; x += gridSize) {
        for (let y = 0; y < SCENE_HEIGHT; y += gridSize) {
          if (Math.random() > 0.95) {
            ctx.fillRect(x, y, gridSize * 0.5, gridSize * 0.5);
          }
        }
      }
    }

    drawLevelMeter(ctx, leftLevel, rightLevel);
    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
  }
}

function drawLevelMeter(ctx: CanvasRenderingContext2D, leftLevel: number, rightLevel: number): void {
  const meterHeight = 60;
  const meterY = SCENE_HEIGHT - meterHeight - 10;
  const meterWidth = SCENE_WIDTH - 100;
  const meterX = 50;
  const blockWidth = 15;
  const blockHeight = 25;
  const blockSpacing = 3;
  const blocksPerChannel = Math.floor(meterWidth / (blockWidth + blockSpacing));

  ctx.fillStyle = '#ff69b4';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('L', meterX - 30, meterY + 15);
  ctx.fillText('R', meterX - 30, meterY + 45);

  drawMeterRow(ctx, meterX, meterY, blocksPerChannel, blockWidth, blockHeight, blockSpacing, leftLevel);
  drawMeterRow(
    ctx,
    meterX,
    meterY + 30,
    blocksPerChannel,
    blockWidth,
    blockHeight,
    blockSpacing,
    rightLevel
  );

  ctx.strokeStyle = '#ff69b4';
  ctx.lineWidth = 2;
  ctx.strokeRect(meterX - 5, meterY - 5, meterWidth + 10, meterHeight + 10);
}

function drawMeterRow(
  ctx: CanvasRenderingContext2D,
  meterX: number,
  meterY: number,
  blocksPerChannel: number,
  blockWidth: number,
  blockHeight: number,
  blockSpacing: number,
  level: number
): void {
  for (let index = 0; index < blocksPerChannel; index += 1) {
    const x = meterX + index * (blockWidth + blockSpacing);
    const filled = index < level * blocksPerChannel;

    if (filled) {
      const ratio = index / blocksPerChannel;
      const hue = ratio < 0.6 ? 120 : ratio < 0.85 ? 60 : 0;
      ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
      ctx.fillRect(x, meterY, blockWidth, blockHeight);
      ctx.strokeStyle = `hsl(${hue}, 100%, 70%)`;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, meterY, blockWidth, blockHeight);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(x, meterY, blockWidth, blockHeight);
    }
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

export const pixelHeartbeatVisualizer: VisualizerModule = {
  id: 'pixel-heartbeat',
  name: 'Pixel Heartbeat',
  tags: ['pixel-art', 'hearts', 'retro', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new PixelHeartbeatVisualizer(canvas)
};
