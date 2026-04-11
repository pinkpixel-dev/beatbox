import type { VisualizerModule } from '../types';
import { metallicCandyVisualizer } from './metallicCandy';
import { pixelPartyVisualizer } from './pixelParty';

export const visualizers: VisualizerModule[] = [metallicCandyVisualizer, pixelPartyVisualizer];
