import type { VisualizerModule } from '../types';
import { confettiBlastVisualizer } from './confettiBlast';
import { lumenadeVisualizer } from './lumenade';
import { metallicCandyVisualizer } from './metallicCandy';
import { pixelPartyVisualizer } from './pixelParty';
import { rainbowWaveformVisualizer } from './rainbowWaveform';
import{ bubblegumBlissVisualizer } from './bubblegumBliss';
import { synthwaveVisualizer } from './synthwave';
import { sonicCandyVisualizer } from './sonicCandy';
import { cosmicNebulaVisualizer } from './cosmicNebula';
import { starfieldVisualizer } from './starfield';
import { unicornMagicVisualizer } from './unicornMagic';
import { liquidCrystalVisualizer } from './liquidCrystal';
import { kaleidoscopeVisualizer } from './kaleidoscope';

export const visualizers: VisualizerModule[] = [
  metallicCandyVisualizer,
  synthwaveVisualizer,
  sonicCandyVisualizer,
  starfieldVisualizer,
  pixelPartyVisualizer,
  confettiBlastVisualizer,
  lumenadeVisualizer,
  rainbowWaveformVisualizer,
  bubblegumBlissVisualizer,
  cosmicNebulaVisualizer,
  liquidCrystalVisualizer,
  unicornMagicVisualizer,
  pixelPartyVisualizer,
  kaleidoscopeVisualizer
];
