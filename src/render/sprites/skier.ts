/**
 * Original placeholder skier sprites (Phase 1). 8 directions are built from
 * 5 authored poses (E, SE, S, NE, N) plus horizontal mirrors.
 *
 * Palette keys: k outline · h hat · f skin · r hair · j jacket · p pants
 *               s ski · o pole · g glove · w white
 */
import { bake, type BakedSprite, mirrorDef, type SpriteDef, type SpritePalette } from './sprite';

const S: SpriteDef = {
  ax: 8, ay: 16,
  rows: [
    '......kkkk......',
    '.....khhhhk.....',
    '....khhwhhhk....',
    '....kkkkkkkk....',
    '....kffffffk....',
    '....kfkffkfk....',
    '....kffffffk....',
    '.....kffffk.....',
    '...kkjjjjjjkk...',
    '..kjjjjjjjjjjk..',
    '.okjkjjjjjjkjko.',
    '.okgkjjjjjjkgko.',
    '.o.kkppppppkk.o.',
    '.o..kppppppk..o.',
    '.o..kpk..kpk..o.',
    '.o..kkk..kkk..o.',
    '....ksk..ksk....',
    '....ksk..ksk....',
    '....kkk..kkk....',
  ],
};

const N: SpriteDef = {
  ax: 8, ay: 16,
  rows: [
    '......kkkk......',
    '.....khhhhk.....',
    '....khhwhhhk....',
    '....kkkkkkkk....',
    '....krrrrrrk....',
    '....krrrrrrk....',
    '....krrrrrrk....',
    '.....kffffk.....',
    '...kkjjjjjjkk...',
    '..kjjjjjjjjjjk..',
    '.okjkwwwwwwkjko.',
    '.okgkjjjjjjkgko.',
    '.o.kkppppppkk.o.',
    '.o..kppppppk..o.',
    '.o..kpk..kpk..o.',
    '.o..kkk..kkk..o.',
    '....ksk..ksk....',
    '....ksk..ksk....',
    '....kkk..kkk....',
  ],
};

const E: SpriteDef = {
  ax: 8, ay: 16,
  rows: [
    '......kkkk......',
    '.....khhhhk.....',
    '....khhhwhhk....',
    '....kkkkkkkkk...',
    '.....krrfffk....',
    '.....krffkfk....',
    '.....kfffffk....',
    '......kfffk.....',
    '.....kjjjjk.....',
    '....kjjjjjjk....',
    '....kjjjkjjk....',
    '....kjjjjkgko...',
    '.....kjjjjkk.o..',
    '.....kppppk...o.',
    '.....kppppk.....',
    '....kpk.kpk.....',
    '...kkkkkkkkkk.kk',
    '..kssssssssssssk',
    '...kkkkkkkkkkkk.',
  ],
};

const SE: SpriteDef = {
  ax: 8, ay: 16,
  rows: [
    '......kkkk......',
    '.....khhhhk.....',
    '....khhhwhhk....',
    '....kkkkkkkk....',
    '....kfffffrk....',
    '....kffkfkfk....',
    '....kffffffk....',
    '.....kffffk.....',
    '...kkjjjjjjkk...',
    '..kjjjjjjjjjjk..',
    '.okjkjjjjjjkjko.',
    '.okgkjjjjjjkgk.o',
    '..o.kppppppk...o',
    '...okppppppk....',
    '....kpkk.kpkk...',
    '....kkssk.kssk..',
    '.....kssk.kssk..',
    '......kssk.kssk.',
    '.......kk...kkk.',
  ],
};

const NE: SpriteDef = {
  ax: 8, ay: 16,
  rows: [
    '......kkkk...kk.',
    '.....khhhhk.ksk.',
    '....khhwhhhkssk.',
    '....kkkkkkkkssk.',
    '....krrrrrkksk..',
    '....krrrrrrkk...',
    '....krrrrfrk....',
    '.....kffffk.....',
    '...kkjjjjjjkk...',
    '..kjjjjjjjjjjk..',
    '.okjkwwwwwwkjko.',
    '.okgkjjjjjjkgko.',
    '.o..kppppppk..o.',
    '.o..kppppppk..o.',
    '...kkpk.kkpk....',
    '..kssk.kssk.....',
    '.kssk.kssk......',
    'kssk.kssk.......',
    '.kk..kkk........',
  ],
};

const CRASH: SpriteDef = {
  ax: 8, ay: 14,
  rows: [
    '..k.........k...',
    '..sk.......ks...',
    '...sk.....ks....',
    '....sk...ks.....',
    '.....sk.ks......',
    '......sks.......',
    '.....ks.sk......',
    '..kkk.kkkkk.....',
    '.khhhkjjjjjkkkk.',
    '.kwhkkjjjjjjpppk',
    '.kffkgjjjjjjpppk',
    '.kfkfkjjjjjkkkk.',
    '..kkk.kkkkk.....',
    '.....ks...sk....',
    '....ks.....sk...',
  ],
};

export interface SkierLook {
  hat: string;
  jacket: string;
  pants: string;
  skis: string;
  hair: string;
  skin: string;
}

export const DEFAULT_LOOK: SkierLook = {
  hat: '#e8202a',
  jacket: '#3858e8',
  pants: '#e8202a',
  skis: '#f8d800',
  hair: '#8b4a1c',
  skin: '#f8c8a0',
};

export interface SkierSprites {
  /** Indexed by facing8: 0=E,1=SE,2=S,3=SW,4=W,5=NW,6=N,7=NE. */
  dirs: BakedSprite[];
  crash: BakedSprite;
}

export function buildSkierSprites(look: SkierLook = DEFAULT_LOOK): SkierSprites {
  const pal: SpritePalette = {
    k: '#000000',
    h: look.hat,
    f: look.skin,
    r: look.hair,
    j: look.jacket,
    p: look.pants,
    s: look.skis,
    o: '#808080',
    g: '#303030',
    w: '#ffffff',
  };
  const defs = [E, SE, S, mirrorDef(SE), mirrorDef(E), mirrorDef(NE), N, NE];
  return { dirs: defs.map((d) => bake(d, pal)), crash: bake(CRASH, pal) };
}
