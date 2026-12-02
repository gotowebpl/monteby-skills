'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const SCRIPTS = path.join(ROOT, 'monteby-site-authoring', 'scripts');

test('B-15 / AI-06: audit-reference-css classifies real 1.6.0 contract controls as contract, not child-theme residual', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-b15-audit-'));
  try {
    const contractPath = path.join(dir, 'contract.json');
    const cssPath = path.join(dir, 'mockup.css');
    fs.writeFileSync(contractPath, JSON.stringify({
      components: [{
        name: 'Container',
        props: [
          'hoverBg', 'hoverColor', 'hoverShadow', 'hoverScaleX', 'hoverScaleY',
          'activeBg', 'boxShadowLayers', 'imageBrightness', 'imageContrast',
          'imageSaturate', 'imageGrayscale',
          'backgroundLayers', 'backgroundModelVersion', 'sticky', 'stickyTop', 'fontWeight',
          'transitionDuration', 'mixBlendMode', 'inputBorderWidth', 'inputBorderColor',
          'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
          'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
        ],
      }],
      authoring: { blockedProps: [] },
    }));
    fs.writeFileSync(cssPath, [
      '.card:hover { background-color: #111827; color: #ffffff; box-shadow: 0 8px 24px rgba(0,0,0,0.2); transform: scale(1.03); }',
      '.card:active { background-color: #000000; }',
      '.card { box-shadow: 0 2px 4px rgba(0,0,0,0.1); }',
      '.photo { filter: brightness(1.05) contrast(1.1); }',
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
    assert.ok(plan.summary.contract >= 12);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('B-15 / AI-06: audit-reference-css does not accept hallucinated pre-audit prop names', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-b15-hallucinated-'));
  try {
    const contractPath = path.join(dir, 'contract.json');
    const cssPath = path.join(dir, 'mockup.css');
    fs.writeFileSync(contractPath, JSON.stringify({
      components: [{
        name: 'Container',
        props: ['hoverBackgroundColor', 'hoverBoxShadow', 'hoverScale', 'activeBackgroundColor', 'mediaFilter'],
      }],
      authoring: { blockedProps: [] },
    }));
    fs.writeFileSync(cssPath, [
      '.card:hover { background-color: #111827; box-shadow: 0 8px 24px rgba(0,0,0,0.2); transform: scale(1.03); }',
      '.card:active { background-color: #000000; }',
      '.photo { filter: brightness(1.05); }',
    ].join('\n'));

    const raw = execFileSync(process.execPath, [
      path.join(SCRIPTS, 'audit-reference-css.mjs'),
      '--contract', contractPath,
      '--css', cssPath,
      '--json',
    ], { encoding: 'utf8' });
    const plan = JSON.parse(raw);

    assert.equal(plan.summary.contract, 0);
    assert.equal(plan.summary.residual, 5);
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

test('B-15 / AI-06: render-monteby-preview matches PHP parity for Container links, backgroundModelVersion v2 flat stops, AccordionItem, FormBlock active step, and five-column grid', () => {
  const { renderDocument } = require(path.join(SCRIPTS, 'render-monteby-preview.js'));
  const map = {
    ROOT: { type: { resolvedName: 'RootCanvas' }, isCanvas: true, props: {}, nodes: ['sec1', 'secLegacyBg'] },
    sec1: {
      type: { resolvedName: 'Section' },
      isCanvas: true,
      props: {
        backgroundModelVersion: 2,
        backgroundLayers: [
          {
            type: 'linear',
            angle: 135,
            color1: '#0f172a',
            color1Stop: '0%',
            color2: '#1e293b',
            color2Stop: '50%',
            color3: '#334155',
            color3Stop: '100%',
          },
          {
            type: 'radial',
            shape: 'ellipse',
            positionX: '80%',
            positionY: '20%',
            color1: 'rgba(56,189,248,0.2)',
            color1Stop: '0%',
            color2: 'transparent',
            color2Stop: '70%',
          },
        ],
      },
      nodes: ['box1', 'grid5', 'form1', 'acc1'],
    },
    secLegacyBg: {
      type: { resolvedName: 'Section' },
      isCanvas: true,
      props: {
        backgroundLayers: [
          { type: 'linear', angle: 90, color1: '#ff0000', color2: '#00ff00' },
        ],
      },
      nodes: [],
    },
    box1: {
      type: { resolvedName: 'Container' },
      isCanvas: true,
      props: { tag: 'a', href: '/card', target: '_blank', rel: 'nofollow' },
      nodes: [],
    },
    grid5: {
      type: { resolvedName: 'Container' },
      isCanvas: true,
      props: { layoutDisplay: 'grid', gridTemplateColumns: 'five' },
      nodes: [],
    },
    form1: {
      type: { resolvedName: 'FormBlock' },
      isCanvas: false,
      props: {
        steps: [
          { stepId: 'step-1', title: 'Contact', fieldIds: ['email'] },
          { stepId: 'step-2', title: 'Details', fieldIds: ['notes'] },
        ],
        fields: [
          { fieldId: 'email', name: 'email', type: 'email', label: 'Email' },
          { fieldId: 'notes', name: 'notes', type: 'textarea', label: 'Project Notes' },
        ],
        submitLabel: 'Send',
      },
      nodes: [],
    },
    acc1: {
      type: { resolvedName: 'Accordion' },
      isCanvas: true,
      props: { counterMode: 'decimal' },
      nodes: ['accItem1'],
    },
    accItem1: {
      type: { resolvedName: 'AccordionItem' },
      isCanvas: true,
      props: { title: 'FAQ 1', contentMode: 'nodes', defaultOpen: true },
      nodes: ['accAnswer1'],
    },
    accAnswer1: {
      type: { resolvedName: 'Text' },
      isCanvas: false,
      props: { text: 'Answer inside AccordionItem' },
      nodes: [],
    },
  };

  const { html } = renderDocument(map, 'Preview');
  assert.match(html, /<a [^>]*href="\/card" target="_blank" rel="nofollow noopener noreferrer"/);
  assert.match(html, /linear-gradient\(135deg, #0f172a 0%, #1e293b 50%, #334155 100%\)/);
  assert.match(html, /radial-gradient\(ellipse at 80% 20%, rgba\(56,189,248,0\.2\) 0%, transparent 70%\)/);
  assert.doesNotMatch(html, /#ff0000/);
  assert.match(html, /grid-template-columns:repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(html, /monteby-preview-form__steps/);
  assert.match(html, /name="email"/);
  assert.doesNotMatch(html, /name="notes"/);
  assert.doesNotMatch(html, /letter-spacing:;/);
  assert.match(html, /gotoweb-accordion__item/);
  assert.match(html, /1\. FAQ 1/);
  assert.match(html, /Answer inside AccordionItem/);
});
