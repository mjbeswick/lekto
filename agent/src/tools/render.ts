import type { Toc } from '../types.ts';

export function renderToc(toc: Toc): string {
  const lines: string[] = [];
  lines.push(`# ${toc.title}`);
  if (toc.subtitle) lines.push(`*${toc.subtitle}*`);
  lines.push(`by ${toc.author}`);
  lines.push('');
  lines.push(toc.description);
  lines.push('');
  toc.chapters.forEach((ch, i) => {
    lines.push(`## ${i + 1}. ${ch.title}`);
    lines.push(`   ${ch.description}`);
    ch.sections.forEach((s, j) => {
      lines.push(`   ${i + 1}.${j + 1} ${s.title} — ${s.description}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}
