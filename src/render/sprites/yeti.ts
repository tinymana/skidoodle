/**
 * Original placeholder yeti (comedic, early-90s PC style): white fur, black
 * outline, grumpy blue-grey face. Two walk frames + a roar frame, facing right;
 * mirrored for left.
 * Palette: k outline · w fur · s fur shade · f face · m mouth · t teeth
 */
import { bake, type BakedSprite, mirrorDef, type SpriteDef } from './sprite';

const WALK_A: SpriteDef = {
  ax: 11, ay: 25,
  rows: [
    '......kkkkkkk.........',
    '.....kwwwwwwwk........',
    '....kwwwwwwwwwk.......',
    '....kwwffffffwk.......',
    '....kwfkfffkffk.......',
    '....kwffffffffk.......',
    '....kwfmmmmmmfk.......',
    '....kwfmttttmfk.......',
    '...kkwwffffffwkk......',
    '..kwwwwwwwwwwwwwk.....',
    '.kwwwkwwwwwwwwkwwk....',
    'kwwwk.kwwwwwwwk.kwwk..',
    'kwwk..kwwwwwwsk..kwwk.',
    'kwwk..kwwwwwssk..kwwk.',
    'kkkk..kwwwwwwsk..kkkk.',
    'kwk...kwwwwwwsk...kwk.',
    '......kwwwwwwsk.......',
    '......kwwwkwwsk.......',
    '.....kwwwk.kwwsk......',
    '.....kwwk...kwwk......',
    '....kwwk.....kwwk.....',
    '....kwwk.....kwwk.....',
    '...kwwwk.....kwwwk....',
    '...kkkkk.....kkkkk....',
    '......................',
    '......................',
  ],
};

const WALK_B: SpriteDef = {
  ax: 11, ay: 25,
  rows: [
    '......................',
    '......kkkkkkk.........',
    '.....kwwwwwwwk........',
    '....kwwwwwwwwwk.......',
    '....kwwffffffwk.......',
    '....kwfkfffkffk.......',
    '....kwffffffffk.......',
    '....kwfmmmmmmfk.......',
    '....kwfmttttmfk.......',
    '...kkwwffffffwkk......',
    '..kwwwwwwwwwwwwwk.....',
    '.kwwwkwwwwwwwwkwwk....',
    'kwwk..kwwwwwwwk.kwwk..',
    'kwwk..kwwwwwwsk..kwwk.',
    'kkkk..kwwwwwssk..kkkk.',
    'kwk...kwwwwwwsk...kwk.',
    '......kwwwwwwsk.......',
    '......kwwwkwwsk.......',
    '......kwwk.kwwk.......',
    '......kwwk.kwwk.......',
    '......kwwk.kwwk.......',
    '.....kwwwk.kwwwk......',
    '.....kkkkk.kkkkk......',
    '......................',
    '......................',
    '......................',
  ],
};

const ROAR: SpriteDef = {
  ax: 11, ay: 25,
  rows: [
    '.k....kkkkkkk.....k...',
    'kwk..kwwwwwwwk...kwk..',
    'kwwk.kwwwwwwwwk.kwwk..',
    '.kwwkwwffffffwkkwwk...',
    '..kwwwfkkffkkfwwwk....',
    '...kwwffffffffwwk.....',
    '....kwmmmmmmmmfk......',
    '....kwmttttttmfk......',
    '....kwmmmmmmmmfk......',
    '...kkwmttttttmwkk.....',
    '..kwwwfmmmmmmfwwwk....',
    '..kwwwwwwwwwwwwwwk....',
    '...kwwwwwwwwwwwwk.....',
    '....kwwwwwwwwwsk......',
    '....kwwwwwwwwssk......',
    '....kwwwwwwwwwsk......',
    '.....kwwwwwwwsk.......',
    '.....kwwwkwwwsk.......',
    '.....kwwwk.kwwsk......',
    '.....kwwk...kwwk......',
    '....kwwk.....kwwk.....',
    '....kwwk.....kwwk.....',
    '...kwwwk.....kwwwk....',
    '...kkkkk.....kkkkk....',
    '......................',
    '......................',
  ],
};

const PAL = {
  k: '#000000',
  w: '#ffffff',
  s: '#c8d0e0',
  f: '#8898c0',
  m: '#a01020',
  t: '#ffffff',
};

export interface YetiSprites {
  right: [BakedSprite, BakedSprite];
  left: [BakedSprite, BakedSprite];
  roarRight: BakedSprite;
  roarLeft: BakedSprite;
}

export function buildYetiSprites(): YetiSprites {
  return {
    right: [bake(WALK_A, PAL), bake(WALK_B, PAL)],
    left: [bake(mirrorDef(WALK_A), PAL), bake(mirrorDef(WALK_B), PAL)],
    roarRight: bake(ROAR, PAL),
    roarLeft: bake(mirrorDef(ROAR), PAL),
  };
}
