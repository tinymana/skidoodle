/** Original placeholder environment sprites: evergreen trees and rocks. */
import type { ObstacleKind } from '../../ski/collision';
import { bake, type BakedSprite, type SpriteDef } from './sprite';

const TREE: SpriteDef = {
  ax: 7, ay: 19,
  rows: [
    '.......k.......',
    '......kgk......',
    '.....kgggk.....',
    '....kgggwdk....',
    '...kgwgggddk...',
    '....kkgggkk....',
    '....kgggggk....',
    '...kggwgggdk...',
    '..kgggggwgddk..',
    '...kkkgggkkk...',
    '...kgggggggk...',
    '..kgwggggwgdk..',
    '.kggggggggwddk.',
    'kgwgggwgggggddk',
    '.kkkkkkkkkkkkk.',
    '......ktk......',
    '......ktk......',
    '......ktk......',
    '......kkk......',
    '...............',
  ],
};

const SMALL_TREE: SpriteDef = {
  ax: 5, ay: 13,
  rows: [
    '.....k.....',
    '....kgk....',
    '...kgwdk...',
    '..kgggddk..',
    '...kkgkk...',
    '..kgwggdk..',
    '.kgggwgddk.',
    'kgwggggggdk',
    '.kkkkkkkkk.',
    '....ktk....',
    '....ktk....',
    '....kkk....',
    '...........',
  ],
};

const ROCK: SpriteDef = {
  ax: 7, ay: 6,
  rows: [
    '....kkkkkk....',
    '..kkllwllllk..',
    '.kllwlllllllk.',
    '.klllllllllmmk',
    'kllllllllmmmmk',
    'kkkkkkkkkkkkkk',
  ],
};

const PAL = {
  k: '#000000',
  g: '#209030',
  d: '#106020',
  w: '#ffffff',
  t: '#8b4a1c',
  l: '#a8a8a8',
  m: '#707070',
};

export function buildPropSprites(): Record<ObstacleKind, BakedSprite> {
  return { tree: bake(TREE, PAL), smalltree: bake(SMALL_TREE, PAL), rock: bake(ROCK, PAL) };
}
