/** Paint colours. Index 0 means "no paint". Indices are part of the data format. */
export const PAINT_COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'black'] as const;
export type PaintColorName = (typeof PAINT_COLORS)[number];

export interface PaintSwatch {
  name: PaintColorName;
  label: string;
  /** Main crayon colour. */
  base: string;
  /** Occasional texture pixel, for the crayon look. */
  shade: string;
  /** Pale tint used for the target guide. */
  guide: string;
}

export const SWATCHES: readonly PaintSwatch[] = [
  { name: 'red', label: 'Red', base: '#e8202a', shade: '#b0101a', guide: '#f8c0c0' },
  { name: 'blue', label: 'Blue', base: '#3858e8', shade: '#2030b8', guide: '#c0ccf8' },
  { name: 'green', label: 'Green', base: '#20a838', shade: '#107020', guide: '#b8e8c0' },
  { name: 'yellow', label: 'Yellow', base: '#f8d800', shade: '#d8a800', guide: '#f8f0a8' },
  { name: 'orange', label: 'Orange', base: '#f88010', shade: '#c85800', guide: '#f8d0a8' },
  { name: 'purple', label: 'Purple', base: '#9038d8', shade: '#6018a0', guide: '#e0c8f8' },
  { name: 'pink', label: 'Pink', base: '#f860c0', shade: '#d03090', guide: '#f8d0e8' },
  { name: 'black', label: 'Black', base: '#202020', shade: '#000000', guide: '#c8c8c8' },
];

/** Colour index (1-based) for a colour name. */
export function colorIndex(name: PaintColorName): number {
  const i = PAINT_COLORS.indexOf(name);
  if (i < 0) throw new Error(`Unknown paint colour: ${name}`);
  return i + 1;
}

export function swatch(index: number): PaintSwatch {
  return SWATCHES[index - 1];
}

/** Display info for the current brush, including the eraser (index 0). */
export function brushSwatch(index: number): { label: string; base: string } {
  return index === 0 ? { label: 'Eraser', base: '#f878b8' } : swatch(index);
}
