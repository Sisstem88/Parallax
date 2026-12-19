import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

describe('Parallax static site privacy, SEO & accessibility checks', () => {
  it('uses self-hosted fonts and zero external Google Fonts or GitHub API client fetches', async () => {
    const html = await fs.readFile(path.join(ROOT, 'site', 'index.html'), 'utf8');
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
    assert.doesNotMatch(html, /api\.github\.com/);
    assert.match(html, /fonts\/inter-400\.woff2/);
    assert.match(html, /fonts\/jetbrains-mono-400\.woff2/);
    assert.match(html, /fonts\/space-grotesk-700\.woff2/);
  });

  it('includes preview image, social card, JSON-LD, accessible headings, and native button', async () => {
    const html = await fs.readFile(path.join(ROOT, 'site', 'index.html'), 'utf8');
    assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
    assert.match(html, /"@type":\s*"SoftwareApplication"/);
    assert.match(html, /<button type="button"\s+id="parallax-iso-trigger"/);
    assert.doesNotMatch(html, /<div id="parallax-iso-trigger"/);
    assert.doesNotMatch(html, /addEventListener\('mouseenter'/);
    assert.match(html, /assets\/parallax-preview\.png/);
    assert.ok((await fs.stat(path.join(ROOT, 'site', 'og-image.png'))).size > 10000);

    const cipherTags = html.match(/<h[12][^>]*data-cipher=[^>]*>/g) || [];
    assert.ok(cipherTags.length >= 4);
    for (const tag of cipherTags) {
      assert.match(tag, /aria-label="/);
    }
  });
});
