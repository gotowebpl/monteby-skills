'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const SCRIPTS = path.join(ROOT, 'monteby-site-authoring', 'scripts');

test('B-15: audit-reference-css classifies native 1.6.0 contract controls as contract, not child-theme residual', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-b15-audit-'));
  try {
    const contractPath = path.join(dir, 'contract.json');
    const cssPath = path.join(dir, 'mockup.css');
    fs.writeFileSync(contractPath, JSON.stringify({
      components: [{
        name: 'Container',
        props: [
          'hoverBackgroundColor', 'hoverColor', 'activeBackgroundColor',
          'backgroundLayers', 'sticky', 'stickyTop', 'fontWeight',
          'transitionDuration', 'mixBlendMode', 'inputBorderWidth', 'inputBorderColor',
          'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
          'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
        ],
      }],
      authoring: { blockedProps: [] },
    }));
    fs.writeFileSync(cssPath, [
      '.card:hover { background-color: #111827; color: #ffffff; }',
      '.card:active { background-color: #000000; }',
      '.hero { background: linear-gradient(180deg, #000, #111), radial-gradient(circle at 50% 50%, #fff, transparent); }',
      '.nav { position: sticky; top: 16px; }',
      '.title { font-variation-settings: "wght" 540; }',
      '.fx { transition: all 200ms ease; mix-blend-mode: multiply; }',
      '.input { border-left-color: #cbd5e1; border-right-color: #cbd5e1; }',
    ].join('\n'));

    const raw = execFileSync(process.execPath, [
      path.join(SCRIPTS, 'audit-reference-css.mjs'),
      '--contract', contractPath,
      '--css', cssPath,
      '--json',
    ], { encoding: 'utf8' });
    const plan = JSON.parse(raw);

    assert.equal(plan.summary.residual, 0, `Unexpected residuals: ${JSON.stringify(plan.residual)}`);
    assert.ok(plan.summary.contract >= 10);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('B-15: layout-kit preserves explicit height: "" resets', async () => {
  const { Kit } = await import(path.join(SCRIPTS, 'layout-kit.mjs'));
  const contract = {
    components: [
      { name: 'Section', isCanvas: true, allowedParents: ['ROOT'], props: ['height', 'heightMobile'] },
      { name: 'ImageBlock', isCanvas: false, allowedParents: ['Section'], props: ['src', 'alt', 'height', 'heightTablet', 'heightMobile'] },
    ],
    authoring: { blockedProps: [], nodeMap: { rootComponents: ['Section'] } },
  };
  const kit = new Kit(contract);
  const img = kit.image('https://example.test/photo.jpg', { alt: 'Photo', height: '420px', heightMobile: '' });
  const sec = kit.section({ height: '' }, [img]);
  const map = kit.build([sec]);

  assert.equal(map[sec].props.height, '');
  assert.equal(map[img].props.heightMobile, '');
});

test('B-15: render-monteby-preview supports Section/Container links, backgroundLayers v2, FormBlock steps, and Accordion', () => {
  const { renderDocument } = require(path.join(SCRIPTS, 'render-monteby-preview.js'));
  const map = {
    ROOT: { type: { resolvedName: 'RootCanvas' }, isCanvas: true, props: {}, nodes: ['sec1'] },
    sec1: {
      type: { resolvedName: 'Section' },
      isCanvas: true,
      props: {
        linkUrl: '/promo',
        linkTarget: '_blank',
        backgroundLayers: [
          { type: 'linear', angle: 135, stops: [{ color: '#0f172a', position: 0 }, { color: '#1e293b', position: 100 }] },
          { type: 'radial', shape: 'ellipse', position: '80% 20%', stops: [{ color: 'rgba(56,189,248,0.2)', position: 0 }, { color: 'transparent', position: 70 }] },
        ],
      },
      nodes: ['box1', 'form1', 'acc1'],
    },
    box1: {
      type: { resolvedName: 'Container' },
      isCanvas: true,
      props: { linkUrl: '/card', linkTarget: '_blank' },
      nodes: [],
    },
    form1: {
      type: { resolvedName: 'FormBlock' },
      isCanvas: false,
      props: {
        steps: [{ title: 'Contact' }, { title: 'Details' }],
        fields: [{ name: 'email', type: 'email', label: 'Email' }],
        submitLabel: 'Send',
      },
      nodes: [],
    },
    acc1: {
      type: { resolvedName: 'Accordion' },
      isCanvas: false,
      props: {
        items: [{ title: 'FAQ 1', content: 'Answer 1' }],
      },
      nodes: [],
    },
  };

  const { html } = renderDocument(map, 'Preview');
  assert.match(html, /class="monteby-preview-section__link" href="\/promo" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /<a [^>]*href="\/card" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /linear-gradient\(135deg, #0f172a 0%, #1e293b 100%\)/);
  assert.match(html, /radial-gradient\(ellipse at 80% 20%/);
  assert.match(html, /monteby-preview-form__steps/);
  assert.match(html, /Contact/);
  assert.match(html, /gotoweb-accordion__item/);
  assert.match(html, /FAQ 1/);
});
