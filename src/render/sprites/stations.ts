/**
 * Original placeholder paint buckets (one per colour) and the eraser station.
 * Palette: k outline · p paint · q paint shade · l bucket · m bucket shade · w highlight · b eraser band
 */
import { SWATCHES } from '../../paint/palette';
import type { PaintStation } from '../../templates/types';
import { bake, type BakedSprite, type SpriteDef } from './sprite';

const BUCKET: SpriteDef = {
  ax: 6, ay: 9,
  rows: [
    '...kkkkkk...',
    '..k......k..',
    '.kkkkkkkkkk.',
    'kppqppppqppk',
    'kkkkkkkkkkkk',
    '.kllllllppk.',
    '.klwllllpmk.',
    '.klwlllllpk.',
    '.kllllllllk.',
    '.kllllllllk.',
    '..kmmmmmmk..',
    '..kkkkkkkk..',
  ],
};

const ERASER: SpriteDef = {
  ax: 6, ay: 6,
  rows: [
    '...kkkkkkkkk',
    '..kppppbbbbk',
    '.kppppbbbbkk',
    'kppppbbbbkmk',
    'kkkkkkkkkmmk',
    'kpppbbbbkmk.',
    'kpppbbbbkk..',
    'kkkkkkkkk...',
  ],
};

export type StationSprites = Record<PaintStation['color'], BakedSprite>;

export function buildStationSprites(): StationSprites {
  const out = {} as StationSprites;
  for (const s of SWATCHES) {
    out[s.name] = bake(BUCKET, {
      k: '#000000', p: s.base, q: s.shade, l: '#c8c8c8', m: '#808080', w: '#ffffff',
    });
  }
  out.eraser = bake(ERASER, { k: '#000000', p: '#f8a0c8', b: '#3858e8', m: '#808080' });
  return out;
}
