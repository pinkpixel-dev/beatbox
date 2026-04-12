import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const NUM_BARS = 36;
const TAU = Math.PI * 2;
const CHARACTER_VISIBILITY_HEIGHT = 42;

type SpritePixelRow = number[];
type Sprite = SpritePixelRow[];

interface CharacterPalette {
  [index: number]: string;
}

const CHARACTER_SPRITES: Record<string, Sprite> = {
  bunny: [
    [0, 0, 0, 3, 3, 0, 0, 3, 3, 0, 0, 0],
    [0, 0, 0, 3, 3, 0, 0, 3, 3, 0, 0, 0],
    [0, 0, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0],
    [0, 3, 3, 1, 1, 3, 3, 1, 1, 3, 3, 0],
    [0, 3, 1, 1, 1, 3, 3, 1, 1, 1, 3, 0],
    [0, 3, 3, 1, 3, 3, 3, 3, 1, 3, 3, 0],
    [0, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0],
    [0, 0, 3, 3, 2, 2, 2, 2, 3, 3, 0, 0],
    [0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0],
    [0, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 0],
    [0, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 0],
    [0, 0, 0, 2, 2, 0, 0, 2, 2, 0, 0, 0]
  ],
  cat: [
    [0, 3, 3, 0, 0, 0, 0, 0, 0, 3, 3, 0],
    [3, 3, 3, 3, 0, 0, 0, 0, 3, 3, 3, 3],
    [3, 1, 1, 3, 3, 3, 3, 3, 3, 1, 1, 3],
    [3, 1, 1, 1, 3, 3, 3, 3, 1, 1, 1, 3],
    [3, 3, 1, 3, 3, 3, 3, 3, 3, 1, 3, 3],
    [0, 3, 3, 4, 4, 3, 3, 4, 4, 3, 3, 0],
    [0, 3, 3, 4, 4, 3, 3, 4, 4, 3, 3, 0],
    [0, 3, 3, 3, 3, 2, 2, 3, 3, 3, 3, 0],
    [0, 0, 3, 3, 2, 2, 2, 2, 3, 3, 0, 0],
    [0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0],
    [0, 0, 0, 3, 3, 0, 0, 3, 3, 0, 0, 0],
    [0, 0, 3, 3, 0, 0, 0, 0, 3, 3, 0, 0]
  ],
  bear: [
    [0, 0, 3, 3, 0, 0, 0, 0, 3, 3, 0, 0],
    [0, 3, 3, 3, 3, 0, 0, 3, 3, 3, 3, 0],
    [3, 3, 1, 1, 3, 3, 3, 3, 1, 1, 3, 3],
    [3, 3, 1, 1, 3, 3, 3, 3, 1, 1, 3, 3],
    [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    [3, 2, 2, 3, 3, 3, 3, 3, 3, 2, 2, 3],
    [3, 2, 2, 3, 4, 3, 3, 4, 3, 2, 2, 3],
    [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    [0, 3, 3, 5, 5, 5, 5, 5, 5, 3, 3, 0],
    [0, 0, 3, 3, 5, 5, 5, 5, 3, 3, 0, 0],
    [0, 0, 3, 3, 0, 0, 0, 0, 3, 3, 0, 0],
    [0, 3, 3, 0, 0, 0, 0, 0, 0, 3, 3, 0]
  ],
  frog: [
    [0, 0, 6, 6, 6, 0, 0, 6, 6, 6, 0, 0],
    [0, 6, 6, 1, 1, 6, 6, 1, 1, 6, 6, 0],
    [6, 6, 1, 1, 1, 6, 6, 1, 1, 1, 6, 6],
    [6, 1, 1, 4, 4, 1, 1, 4, 4, 1, 1, 6],
    [6, 6, 1, 4, 4, 1, 1, 4, 4, 1, 6, 6],
    [6, 6, 6, 1, 1, 6, 6, 1, 1, 6, 6, 6],
    [0, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 0],
    [0, 0, 6, 6, 2, 2, 2, 2, 6, 6, 0, 0],
    [0, 0, 0, 6, 2, 2, 2, 2, 6, 0, 0, 0],
    [0, 0, 0, 6, 0, 0, 0, 0, 6, 0, 0, 0],
    [0, 0, 6, 0, 0, 0, 0, 0, 0, 6, 0, 0],
    [0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 6, 0]
  ]
};

const COLOR_PALETTES: Record<string, CharacterPalette> = {
  bunny: { 1: '#fff5f5', 2: '#ffc0cb', 3: '#ffb3d9', 4: '#000000' },
  cat: { 1: '#fff5e6', 2: '#ffa64d', 3: '#ff8c1a', 4: '#000000' },
  bear: { 1: '#ffe4cc', 2: '#ffb366', 3: '#d97929', 4: '#000000', 5: '#ff6b6b' },
  frog: { 1: '#e6ffe6', 2: '#80ff80', 4: '#000000', 5: '#ff6b6b', 6: '#4dff4d' }
};

function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  palette: CharacterPalette,
  scale: number
): void {
  for (let row = 0; row < sprite.length; row += 1) {
    for (let column = 0; column < sprite[row].length; column += 1) {
      const pixel = sprite[row][column];
      if (pixel === 0) {
        continue;
      }

      const px = (column - sprite[row].length * 0.5) * scale;
      const py = (row - sprite.length * 0.5) * scale;
      ctx.fillStyle = palette[pixel] ?? '#ffffff';
      ctx.fillRect(px, py, scale, scale);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, scale, scale);
    }
  }
}

class MeterBar {
  public x = 0;
  public width = 0;
  public height = 0;
  public readonly maxHeight = SCENE_HEIGHT * 0.6;
  public readonly baseY = SCENE_HEIGHT * 0.85;
  public readonly characterType: string;
  public readonly characterSprite: Sprite;
  public readonly characterColors: CharacterPalette;
  public characterY = this.baseY;
  public characterBounce = 0;
  public characterRotation = 0;
  public readonly color: string;
  public readonly glowColor: string;
  private readonly characterScale = 5;

  public constructor(index: number, total: number) {
    const types = Object.keys(CHARACTER_SPRITES);
    this.characterType = types[index % types.length] ?? 'bunny';
    this.characterSprite = CHARACTER_SPRITES[this.characterType] ?? CHARACTER_SPRITES.bunny;
    this.characterColors = COLOR_PALETTES[this.characterType] ?? COLOR_PALETTES.bunny;
    const hue = (index / total) * 360;
    this.color = `hsl(${hue}, 80%, 60%)`;
    this.glowColor = `hsl(${hue}, 100%, 70%)`;
  }

  public update(audioValue: number, timeSeconds: number): void {
    const targetHeight = audioValue * this.maxHeight;
    this.height += (targetHeight - this.height) * 0.3;
    this.characterY = this.baseY - this.height - 48;

    if (audioValue > 0.7) {
      this.characterBounce = Math.sin(timeSeconds * 12) * 10;
      this.characterRotation = Math.sin(timeSeconds * 8) * 0.1;
    } else {
      this.characterBounce *= 0.9;
      this.characterRotation *= 0.9;
    }
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.height > 1) {
      const gradient = ctx.createLinearGradient(this.x, this.baseY, this.x, this.baseY - this.height);
      gradient.addColorStop(0, this.color);
      gradient.addColorStop(1, this.glowColor);

      ctx.shadowColor = this.glowColor;
      ctx.shadowBlur = 20;
      ctx.fillStyle = gradient;
      ctx.fillRect(this.x - this.width * 0.5, this.baseY - this.height, this.width, this.height);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(this.x - this.width * 0.5 + 2, this.baseY - this.height, this.width * 0.3, this.height);
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x - this.width * 0.5, this.baseY - this.height, this.width, this.height);
    }

    if (this.height < CHARACTER_VISIBILITY_HEIGHT) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.characterY + this.characterBounce);
    ctx.rotate(this.characterRotation);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      (this.characterSprite.length * this.characterScale) * 0.5 + 8,
      (this.characterSprite[0]?.length ?? 0) * this.characterScale * 0.65,
      6,
      0,
      0,
      TAU
    );
    ctx.fill();

    drawPixelSprite(ctx, this.characterSprite, this.characterColors, this.characterScale);

    ctx.restore();
  }
}

class SideRowCharacter {
  public readonly characterType: string;
  public readonly characterSprite: Sprite;
  public readonly characterColors: CharacterPalette;
  public readonly scale: number;
  public readonly x: number;
  public readonly baseY: number;
  public readonly bobOffset: number;
  public readonly bobSpeed: number;
  public readonly bounceAmount: number;
  public readonly rotationAmount: number;
  public readonly rotationSpeed: number;
  public readonly shadowWidth: number;

public constructor(index: number, total: number) {
  const types = Object.keys(CHARACTER_SPRITES);
  this.characterType = types[index % types.length] ?? 'bunny';
  this.characterSprite = CHARACTER_SPRITES[this.characterType] ?? CHARACTER_SPRITES.bunny;
  this.characterColors = COLOR_PALETTES[this.characterType] ?? COLOR_PALETTES.bunny;

  const bandStart = SCENE_WIDTH * 0.72;
  const bandEnd = SCENE_WIDTH * 0.97;
  const edgePadding = 14;
  const t = total <= 1 ? 0.5 : index / (total - 1);

  this.x = bandStart + edgePadding + (bandEnd - bandStart - edgePadding * 2) * t;
  this.baseY = SCENE_HEIGHT * 0.79;
  this.scale = 4.5;
  this.bobOffset = Math.random() * TAU + index * 0.45;
  this.bobSpeed = 2.2 + Math.random() * 0.8;
  this.bounceAmount = 22 + Math.random() * 14;
  this.rotationAmount = 0.04 + Math.random() * 0.02;
  this.rotationSpeed = 1.6 + Math.random() * 0.6;
  this.shadowWidth = (this.characterSprite[0]?.length ?? 12) * this.scale * 0.58;
}

  public draw(ctx: CanvasRenderingContext2D, timeSeconds: number, energy: number): void {
    const bounce = Math.abs(Math.sin(timeSeconds * this.bobSpeed + this.bobOffset)) * (this.bounceAmount + energy * 10);
    const rotation = Math.sin(timeSeconds * this.rotationSpeed + this.bobOffset) * this.rotationAmount;
    const glowSize = 18 + energy * 18;

    ctx.save();
    ctx.translate(this.x, this.baseY - bounce);
    ctx.rotate(rotation);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, glowSize, 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, this.shadowWidth * 0.38 + 12 + bounce * 0.14, this.shadowWidth, 5, 0, 0, TAU);
    ctx.fill();

    drawPixelSprite(ctx, this.characterSprite, this.characterColors, this.scale);

    ctx.restore();
  }
}

class MusicNote {
  public life = 1;
  public readonly size = 8 + Math.random() * 6;
  public readonly rotationSpeed = (Math.random() - 0.5) * 0.1;
  public rotation = Math.random() * TAU;
  public readonly vx = (Math.random() - 0.5) * 2;
  public readonly vy = -2 - Math.random() * 2;

  public constructor(
    public x: number,
    public y: number
  ) {}

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.rotation += this.rotationSpeed;
    this.life -= 0.02;
    return this.life > 0;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, this.size, 0, TAU);
    ctx.fill();
    ctx.fillRect(this.size * 0.6, -this.size * 2, this.size * 0.3, this.size * 2);
    ctx.restore();
  }
}

class ChibiMeterVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly bars = Array.from({ length: NUM_BARS }, (_, index) => new MeterBar(index, NUM_BARS));
  private readonly notes: MusicNote[] = [];
  private readonly sideRowCharacters = Array.from(
    { length: 6 },
    (_, index) => new SideRowCharacter(index, 6)
);

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.layoutBars();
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
    const { ctx, frequencyData, time } = frame;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const timeSeconds = time * 0.001;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackdrop(ctx, timeSeconds);

    let totalEnergy = 0;

    for (let index = 0; index < this.bars.length; index += 1) {
      const bar = this.bars[index];
      const sampleIndex = frequencyData.length > 0 ? Math.floor((index / this.bars.length) * frequencyData.length) : 0;
      const level =
        frequencyData.length > 0
          ? (frequencyData[sampleIndex] ?? 0) / 256
          : 0.2 + Math.sin(timeSeconds * 3 + index * 0.3) * 0.1;

      totalEnergy += level;
      bar.update(level, timeSeconds);
      bar.draw(ctx);

      if (level > 0.7 && Math.random() > 0.95) {
        this.notes.push(new MusicNote(bar.x, bar.characterY));
      }
    }

    const averageEnergy = this.bars.length > 0 ? totalEnergy / this.bars.length : 0;

    for (const sideRowCharacter of this.sideRowCharacters) {
      sideRowCharacter.draw(ctx, timeSeconds, averageEnergy);
    }

    for (let index = this.notes.length - 1; index >= 0; index -= 1) {
      const note = this.notes[index];
      note.draw(ctx);
      if (!note.update()) {
        this.notes.splice(index, 1);
      }
    }

    ctx.restore();
  }

  public dispose(): void {
    this.notes.length = 0;
  }

  private layoutBars(): void {
    const leftMargin = 56;
    const rightLimit = SCENE_WIDTH * 0.79;
    const usableWidth = rightLimit - leftMargin;
    const spacing = usableWidth / NUM_BARS;
    const width = spacing * 0.92;

    for (let index = 0; index < this.bars.length; index += 1) {
      const bar = this.bars[index];
      bar.x = leftMargin + spacing * (index + 0.5);
      bar.width = width;
    }
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, timeSeconds: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  gradient.addColorStop(0, '#667eea');
  gradient.addColorStop(1, '#764ba2');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let index = 0; index < 5; index += 1) {
    const radius = 110 + index * 50 + Math.sin(timeSeconds * 1.6 + index) * 22;
    ctx.beginPath();
    ctx.arc(SCENE_WIDTH * 0.5, SCENE_HEIGHT * 0.45, radius, 0, TAU);
    ctx.fill();
  }
}

export const chibiMeterVisualizer: VisualizerModule = {
  id: 'chibi-meter',
  name: 'Chibi Meter',
  tags: ['pixel-art', 'cute', 'meters', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new ChibiMeterVisualizer(canvas)
};
