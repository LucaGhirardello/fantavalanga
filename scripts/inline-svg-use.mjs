// Replaces every <use> of an SVG with a copy of the element it points to. iPhones draw the
// app's flags with Apple's own SVG renderer, which ignores <use>: flags drawn as "half and
// its mirror image" (Albania's eagle, Portugal, China, Korea…) showed only one half
// (Luca, 02/12/2026). Called by build-flags.mjs; on its own:
//   node scripts/inline-svg-use.mjs file.svg [more.svg …]
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const XLINK = 'http://www.w3.org/1999/xlink';
/** Attributes of <use> that only say where and how big: everything else (fill…) goes on the copy. */
const PLACEMENT = new Set(['href', 'xlink:href', 'x', 'y', 'width', 'height', 'transform']);

function stripIds(node) {
  if (node.nodeType !== 1) return;
  node.removeAttribute('id');
  for (let c = node.firstChild; c; c = c.nextSibling) stripIds(c);
}

/** The SVG text with no <use> left (an unknown reference is dropped). */
export function inlineUses(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const byId = (id) => Array.from(doc.getElementsByTagName('*')).find((e) => e.getAttribute('id') === id);
  // A copied element can hold <use> of its own: repeat (with a limit, against loops).
  for (let pass = 0; pass < 10; pass++) {
    const uses = Array.from(doc.getElementsByTagName('use'));
    if (uses.length === 0) break;
    for (const use of uses) {
      const href = use.getAttributeNS(XLINK, 'href') || use.getAttribute('xlink:href') || use.getAttribute('href') || '';
      const target = href.startsWith('#') ? byId(href.slice(1)) : undefined;
      if (!target) {
        use.parentNode.removeChild(use);
        continue;
      }
      const copy = target.cloneNode(true);
      stripIds(copy);
      const g = doc.createElementNS(use.namespaceURI, 'g');
      // As the SVG spec says: the use's transform, then a move by its x and y.
      const x = Number(use.getAttribute('x') || 0);
      const y = Number(use.getAttribute('y') || 0);
      const transform = [use.getAttribute('transform'), x || y ? `translate(${x} ${y})` : ''].filter(Boolean).join(' ');
      if (transform) g.setAttribute('transform', transform);
      for (const a of Array.from(use.attributes)) if (!PLACEMENT.has(a.name)) g.setAttribute(a.name, a.value);
      g.appendChild(copy);
      use.parentNode.replaceChild(g, use);
    }
  }
  return new XMLSerializer().serializeToString(doc);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let changed = 0;
  for (const file of process.argv.slice(2)) {
    const before = readFileSync(file, 'utf8');
    if (!/<use[\s>]/.test(before)) continue;
    writeFileSync(file, inlineUses(before));
    changed++;
  }
  console.log(`${changed} file(s) without <use> now`);
}
