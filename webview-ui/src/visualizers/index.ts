import type { VisualizerModule } from '../types';
import { confettiBlastVisualizer } from './confettiBlast';
import { lumenadeVisualizer } from './lumenade';
import { metallicCandyVisualizer } from './metallicCandy';
import { pixelPartyVisualizer } from './pixelParty';
import { rainbowWaveformVisualizer } from './rainbowWaveform';
import{ bubblegumBlissVisualizer } from './bubblegumBliss';
import { synthwaveVisualizer } from './synthwave';

export const visualizers: VisualizerModule[] = [
  metallicCandyVisualizer,
  synthwaveVisualizer,
  pixelPartyVisualizer,
  confettiBlastVisualizer,
  lumenadeVisualizer,
  rainbowWaveformVisualizer,
  bubblegumBlissVisualizer
];
