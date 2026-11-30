/**
 * Template registry. Every JSON file in ./data is picked up automatically,
 * so adding a picture is a data-only change.
 */
import type { PictureTemplate } from './types';
import { validateTemplate } from './validate';

const modules = import.meta.glob<{ default: PictureTemplate }>('./data/*.json', { eager: true });

export const TEMPLATES: readonly PictureTemplate[] = Object.values(modules)
  .map((m) => validateTemplate(m.default))
  .sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));

export function getTemplate(id: string): PictureTemplate {
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(`No template with id "${id}"`);
  return t;
}
