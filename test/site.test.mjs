// Static checks on the page: local files and in-page links resolve, images are described and sized, the share-card
// image matches its meta tags, and the palette keeps its contrast. Run with `node --test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { supportCase } from '../case.js';

const root = new URL('../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');
const html = read('index.html'), css = read('style.css'), js = read('app.js');
const all = (re) => [...html.matchAll(re)].map((m) => m[1]);

// Width and height from a JPEG's SOF segment, or a WebP's first chunk.
function imageSize(path) {
  const buf = fs.readFileSync(new URL(path, root));
  if (buf.toString('latin1', 8, 12) === 'WEBP') {
    const kind = buf.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    throw new Error(`${path}: ${kind} WebP`);
  }
  let i = 2;
  while (i + 9 <= buf.length) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error(`${path}: no SOF segment`);
}

test('every local src and href points to a file in the repo', () => {
  const local = all(/(?:src|href)="([^"#$][^"]*)"/g).filter((u) => !/^(https?:|mailto:|tel:|data:)/.test(u));
  assert.ok(local.length > 0);
  const styled = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  for (const path of [...local, ...styled]) assert.ok(fs.existsSync(new URL(path, root)), `${path} is missing`);
});

test('every in-page link has a target, and ids are unique', () => {
  const ids = all(/\sid="([^"]+)"/g);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const hash of all(/href="#([^"]+)"/g)) assert.ok(ids.includes(hash), `#${hash} has no element`);
});

test('images have alt text and the right width and height', () => {
  const imgs = html.match(/<img\b[^>]*>/g) ?? [];
  assert.ok(imgs.length > 0);
  for (const tag of imgs) {
    const attr = (name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
    // An empty alt is only for project pictures whose link is hidden from screen readers and repeated in words below.
    assert.ok(attr('alt')?.trim() || ['images/eagle.webp', 'images/hall-of-fame.webp'].includes(attr('src')), `${tag} has no alt text`);
    // width/height reserve the space before the image loads; they must match its aspect ratio.
    const { w, h } = imageSize(attr('src'));
    assert.ok(Math.abs(w / h - attr('width') / attr('height')) < 0.01, `${attr('src')} is ${w}x${h}`);
  }
});

test('the share-card image exists at the size the meta tags give', () => {
  const meta = (p) => html.match(new RegExp(`property="${p}" content="([^"]+)"`))?.[1];
  const path = meta('og:image').replace('https://carsoreo.github.io/', '');
  assert.deepEqual(imageSize(path), { w: Number(meta('og:image:width')), h: Number(meta('og:image:height')) });
});

test('every terminal shortcut button runs a command that exists', () => {
  const shortcuts = all(/data-cmd="(\w+)/g);
  assert.ok(shortcuts.length > 0);
  const tools = supportCase().tools;
  for (const cmd of shortcuts) assert.ok(tools.includes(cmd) || js.includes(`\n  ${cmd}: `), `no "${cmd}" command`);
  for (const tool of tools) assert.ok(shortcuts.includes(tool), `no button for "${tool}"`);
});

test('the search data parses and names only profiles the page links to', () => {
  const person = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(person['@type'], 'Person');
  for (const url of person.sameAs) assert.ok(html.includes(`href="${url}"`), `${url} is not linked on the page`);
});

test('the page declares its language and has a title', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>[^<]+<\/title>/);
});

test('every id the scripts look up is on the page', () => {
  const ids = new Set(all(/\sid="([^"]+)"/g));
  for (const [, id] of js.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.has(id), `#${id} is not on the page`);
});

// The pairs text is actually set in. 4.5 is the WCAG AA minimum for body text, 3 for large text.
test('the palette keeps its contrast', () => {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const pool = Object.fromEntries([...css.matchAll(/--pool-(base|line): light-dark\((#\w{6}), (#\w{6})\)/g)].map((m) => [m[1], [m[2], m[3]]]));
  const [paper, ink, lemon, sage, blue] = ['#FBF8EF', '#0D2B33', '#FFEFAE', '#96D1AA', '#007190'];
  const pairs = [[ink, paper], ['#4A5F63', paper], ['#E8F0EC', ink], ['#A9C4C0', ink], [ink, sage], [ink, lemon], [paper, blue], ['#7F9C9C', ink], [ink, '#A9CFDA'], ['#E8F0EC', '#1F5566'], [ink, '#7CC3D8'], ['#A9C4C0', '#12363F'],
    ...pool.base.map((c) => [paper, c])];
  for (const [a, b] of pairs) assert.ok(ratio(a, b) >= 4.5, `${a} on ${b} is ${ratio(a, b).toFixed(2)}`);
  for (const c of [...pool.base, ...pool.line]) assert.ok(ratio(lemon, c) >= 3, `the name on ${c} is ${ratio(lemon, c).toFixed(2)}`);
});

test('the support case can only be solved by finding the cause first', () => {
  const run = (...tools) => { const c = supportCase(); const said = tools.map((t) => c.use(t).join('\n')); return { done: c.done, said }; };
  assert.equal(run('restart', 'status').done, false, 'a restart must not solve it');
  assert.equal(run('sync', 'status').done, false, 'the fix must not work before the clock is checked');
  const solved = run('logs', 'clock', 'sync', 'status');
  assert.equal(solved.done, true);
  assert.match(solved.said.at(-1), /Solved in 4 steps/);
});

test('the security policy allows exactly the inline script on the page', () => {
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const inline = [...html.replaceAll('\r\n', '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  assert.deepEqual(csp.match(/'sha256-[^']+'/g), inline, `script-src should list ${inline.join(' ')}`);
  assert.doesNotMatch(csp.match(/script-src[^;]*/)[0], /unsafe/);
  assert.doesNotMatch(html, /<[^>]+\son\w+="/, 'inline handlers are blocked by the policy');
});
