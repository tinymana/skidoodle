/**
 * Dev notes viewer for the project website.
 * - Dev log: every Markdown file in /devlog (named YYYY-MM-DD-slug.md), newest first.
 * - Project docs: the governance Markdown files at the repo root.
 * Everything is bundled at build time; adding a note = adding a .md file.
 */
import { marked } from 'marked';
import './site.css';

const logFiles = import.meta.glob('/devlog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const docFiles = import.meta.glob(
  ['/GAME_DESIGN.md', '/ROADMAP.md', '/DECISIONS.md', '/ARCHITECTURE.md', '/ASSET_MANIFEST.md', '/CHANGELOG.md'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

interface Entry {
  kind: 'log' | 'doc';
  id: string;
  title: string;
  date?: string;
  source: string;
}

const fileName = (path: string) => path.split('/').pop()!.replace(/\.md$/, '');
const firstHeading = (md: string) => /^#\s+(.+)$/m.exec(md)?.[1].trim();

const logs: Entry[] = Object.entries(logFiles)
  .map(([path, source]) => {
    const id = fileName(path);
    const date = /^\d{4}-\d{2}-\d{2}/.exec(id)?.[0];
    return { kind: 'log' as const, id, date, source, title: firstHeading(source) ?? id };
  })
  .sort((a, b) => b.id.localeCompare(a.id));

const DOC_ORDER = ['ROADMAP', 'GAME_DESIGN', 'DECISIONS', 'ARCHITECTURE', 'ASSET_MANIFEST', 'CHANGELOG'];
const docs: Entry[] = Object.entries(docFiles)
  .map(([path, source]) => {
    const id = fileName(path);
    const title = (firstHeading(source) ?? id).replace(/^Ski Doodle\s+—\s+/, '');
    return { kind: 'doc' as const, id, source, title };
  })
  .sort((a, b) => DOC_ORDER.indexOf(a.id) - DOC_ORDER.indexOf(b.id));

const sidebar = document.getElementById('sidebar')!;
const docEl = document.getElementById('doc')!;
const REPO = 'https://github.com/tinymana/skidoodle/blob/main/';

function link(e: Entry): string {
  return `#/${e.kind}/${e.id}`;
}

function renderSidebar(active: Entry | undefined): void {
  const item = (e: Entry) =>
    `<li><a href="${link(e)}"${e === active ? ' class="active"' : ''}>${e.date ? `<span class="date">${e.date}</span>` : ''}${escapeHtml(e.title)}</a></li>`;
  sidebar.innerHTML = `
    <h2 class="titlebar">Dev Log</h2>
    <ul>${logs.map(item).join('') || '<li class="empty">No entries yet</li>'}</ul>
    <h2 class="titlebar">Project Docs</h2>
    <ul>${docs.map(item).join('')}</ul>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Point links between docs at the viewer; other repo-relative links at GitHub. */
function fixLinks(root: HTMLElement): void {
  for (const a of root.querySelectorAll('a')) {
    const href = a.getAttribute('href') ?? '';
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    const md = /^(?:\.\/)?([\w-]+)\.md(#.*)?$/.exec(href);
    const target = md && [...docs, ...logs].find((e) => e.id === md[1]);
    a.setAttribute('href', target ? link(target) : REPO + href.replace(/^\.\//, ''));
  }
}

function route(): void {
  const [, kind, id] = /^#\/(log|doc)\/(.+)$/.exec(location.hash) ?? [];
  const entry = [...logs, ...docs].find((e) => e.kind === kind && e.id === decodeURIComponent(id ?? '')) ?? logs[0] ?? docs[0];
  renderSidebar(entry);
  if (!entry) {
    docEl.innerHTML = '<p>No notes yet.</p>';
    return;
  }
  docEl.innerHTML = `<div class="body markdown">${marked.parse(entry.source, { async: false })}</div>`;
  fixLinks(docEl);
  document.title = `${entry.title} — Ski Doodle Dev Notes`;
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
