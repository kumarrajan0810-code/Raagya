import { EqPreset } from '../types/music';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Studio Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'club', name: 'Club Punch', gains: [5, 4, 2, 0, -1, 0, 2, 4, 5, 4] },
  { id: 'warmth', name: 'Acoustic Warmth', gains: [2, 3, 2, 1, 2, 3, 2, 1, 0, -1] },
  { id: 'bass-boost', name: 'Sub Bass', gains: [7, 6, 4, 1, -1, 0, 1, 2, 2, 1] },
  { id: 'vocal-air', name: 'Vocal Clarity', gains: [-2, -1, 0, 1, 3, 5, 4, 3, 2, 1] },
  { id: 'late-night', name: 'Late Night', gains: [3, 2, 0, -1, -2, 0, 1, 2, 1, 0] },
];
