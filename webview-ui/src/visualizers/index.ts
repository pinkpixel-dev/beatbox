import type { VisualizerModule } from '../types';
import { confettiBlastVisualizer } from './confettiBlast';
import { lumenadeVisualizer } from './lumenade';
import { metallicCandyVisualizer } from './metallicCandy';
import { pixelPartyVisualizer } from './pixelParty';
import { rainbowWaveformVisualizer } from './rainbowWaveform';

export const visualizers: VisualizerModule[] = [
  metallicCandyVisualizer,
  pixelPartyVisualizer,
  confettiBlastVisualizer,
  lumenadeVisualizer,
  rainbowWaveformVisualizer
];
