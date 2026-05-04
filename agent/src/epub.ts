import JSZip from 'jszip';
import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { GeneratedChapter, Toc } from './types.ts';

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function chapterFilename(index: number): string {
  return `chapter-${String(index + 1).padStart(3, '0')}.xhtml`;
}

const CONTAINER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;

const STYLESHEET = `body { font-family: Georgia, serif; line-height: 1.5; margin: 0 1em; }
h1 { font-size: 1.8em; margin-top: 1em; }
h2 { font-size: 1.4em; margin-top: 1em; }
h3 { font-size: 1.15em; }
pre { background: #f4f4f4; padding: 0.75em; overflow-x: auto; font-size: 0.9em; }
code { font-family: Menlo, Consolas, monospace; }
p code { background: #f4f4f4; padding: 0 0.2em; }
.toc-list { list-style: none; padding-left: 0; }
.toc-list li { margin: 0.4em 0; }
`;

function wrapXhtml(title: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
  <head>
    <title>${escapeXml(title)}</title>
    <link rel="stylesheet" type="text/css" href="style.css"/>
  </head>
  <body>
${body}
  </body>
</html>
`;
}

function buildTitlePage(toc: Toc): string {
  const subtitle = toc.subtitle
    ? `    <h2 style="font-style: italic; font-weight: normal;">${escapeXml(toc.subtitle)}</h2>\n`
    : '';
  return wrapXhtml(
    toc.title,
    `    <div style="text-align: center; padding-top: 4em;">
      <h1>${escapeXml(toc.title)}</h1>
${subtitle}      <p style="margin-top: 4em;">${escapeXml(toc.author)}</p>
    </div>`,
  );
}

function buildTocPage(toc: Toc): string {
  const items = toc.chapters
    .map(
      (ch, i) =>
        `      <li><a href="${chapterFilename(i)}">${escapeXml(ch.title)}</a></li>`,
    )
    .join('\n');
  return wrapXhtml(
    'Table of Contents',
    `    <h1>Contents</h1>
    <ul class="toc-list">
${items}
    </ul>`,
  );
}

function buildOpf(toc: Toc, chapterCount: number, bookId: string): string {
  const manifestItems: string[] = [
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="style" href="style.css" media-type="text/css"/>`,
    `<item id="title-page" href="title-page.xhtml" media-type="application/xhtml+xml"/>`,
    `<item id="toc-page" href="toc-page.xhtml" media-type="application/xhtml+xml"/>`,
  ];
  const spineItems: string[] = [
    `<itemref idref="title-page"/>`,
    `<itemref idref="toc-page"/>`,
  ];
  for (let i = 0; i < chapterCount; i++) {
    const id = `chapter-${i + 1}`;
    manifestItems.push(
      `<item id="${id}" href="${chapterFilename(i)}" media-type="application/xhtml+xml"/>`,
    );
    spineItems.push(`<itemref idref="${id}"/>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">urn:uuid:${bookId}</dc:identifier>
    <dc:title>${escapeXml(toc.title)}</dc:title>
    <dc:creator>${escapeXml(toc.author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:description>${escapeXml(toc.description)}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>
`;
}

function buildNcx(toc: Toc, bookId: string): string {
  const navPoints = toc.chapters
    .map(
      (ch, i) => `    <navPoint id="navPoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${escapeXml(ch.title)}</text></navLabel>
      <content src="${chapterFilename(i)}"/>
    </navPoint>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${bookId}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escapeXml(toc.title)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>
`;
}

function buildNav(toc: Toc): string {
  const items = toc.chapters
    .map(
      (ch, i) =>
        `        <li><a href="${chapterFilename(i)}">${escapeXml(ch.title)}</a></li>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">
  <head>
    <title>Navigation</title>
  </head>
  <body>
    <nav epub:type="toc" id="toc">
      <h1>Contents</h1>
      <ol>
${items}
      </ol>
    </nav>
  </body>
</html>
`;
}

export async function writeEpub(
  toc: Toc,
  chapters: GeneratedChapter[],
  outputPath: string,
): Promise<void> {
  const zip = new JSZip();
  const bookId = randomUUID();

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', CONTAINER_XML);

  const oebps = zip.folder('OEBPS');
  if (!oebps) throw new Error('Failed to create OEBPS folder');

  oebps.file('style.css', STYLESHEET);
  oebps.file('content.opf', buildOpf(toc, chapters.length, bookId));
  oebps.file('toc.ncx', buildNcx(toc, bookId));
  oebps.file('nav.xhtml', buildNav(toc));
  oebps.file('title-page.xhtml', buildTitlePage(toc));
  oebps.file('toc-page.xhtml', buildTocPage(toc));

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    oebps.file(chapterFilename(i), wrapXhtml(ch.title, ch.html));
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  await writeFile(outputPath, buffer);
}
