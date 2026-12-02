#!/usr/bin/env node
/**
 * emit-child-theme-css.mjs
 *
 * Generuje arkusz motywu potomnego dla residuów — wyłącznie dla deklaracji,
 * których aktualny kontrakt Monteby nie wyraża natywnie. Natywne kontrolki
 * kontraktu (np. stany :hover/:active, sticky, backgroundLayers, transition,
 * mix-blend-mode, wagi fontów zmiennych) należy obniżać do propsów, nie do
 * selektorów `.gcb-*`.
 *
 * Dlaczego generator, a nie plik pisany ręcznie: klasy renderera (`gcb-…`) są
 * skrótem propsów węzła i zmieniają się przy każdej edycji layoutu. Selektor
 * przepisany ręcznie po cichu przestaje pasować. Tutaj węzły wskazuje się
 * trwałym opisem (tekst nagłówka, pozycja sekcji), a skrypt odczytuje aktualną
 * klasę z wyrenderowanej strony.
 *
 * Użycie:
 *   node emit-child-theme-css.mjs --url http://site/ --plan residual.json --out monteby-custom.css
 *
 * Format planu:
 * {
 *   "rules": [
 *     { "locate": { "headingText": "Audyty BHP i PPOŻ", "up": 1 },
 *       "state": "hover",
 *       "declarations": { "background-color": "#1e222a" },
 *       "comment": "kafel usługi" },
 *     { "locate": { "sectionIndex": 0 }, "pseudo": "::before",
 *       "declarations": { "content": "''", "position": "absolute", "inset": "0" } },
 *     { "locate": { "css": ".gotoweb-form input" },
 *       "declarations": { "border-radius": "0" }, "important": true }
 *   ]
 * }
 *
 * `locate` rozpoznaje:
 *   headingText  — tekst nagłówka (h1–h4); `up` podnosi o N rodziców
 *   sectionIndex — n-ta sekcja treści (od 0)
 *   linkText     — dokładny tekst odnośnika
 *   css          — gotowy selektor, gdy cel nie jest węzłem buildera
 *
 * Pola opcjonalne reguły: `state` (hover/focus), `pseudo` ("::before", " > *"),
 * `important`, `prefix` — przedrostek podnoszący specyficzność, gdy reguła musi
 * pokonać szerszy selektor z tego samego arkusza.
 */

'use strict';

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const FETCH_TIMEOUT_MS = 30_000;
const SAFE_CSS_PROPERTY_PATTERN = /^-?[a-zA-Z_][a-zA-Z0-9_-]*$/;

export function validateFetchUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || ''));
  } catch {
    throw new Error('unsafe_url: wymagany jest poprawny adres URL (https:// lub lokalny http://localhost / http://127.0.0.1)');
  }
  if (parsed.username || parsed.password) {
    throw new Error('blocked_secrets: nie osadzaj poświadczeń w adresie URL');
  }
  const hostname = parsed.hostname.toLowerCase();
  const isLocalDev = LOCAL_DEV_HOSTS.has(hostname) || hostname.endsWith('.localhost');
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalDev)) {
    throw new Error(`unsafe_url: niedozwolony schemat lub host ${parsed.protocol}//${parsed.hostname}; wymagane https:// lub lokalny http://localhost / http://127.0.0.1`);
  }
  return parsed.toString();
}

function decodeCssEscapes(input) {
  return String(input || '')
    .replace(/\\([0-9a-fA-F]{1,6})[ \t\r\n\f]?/g, (_, hex) => {
      const codePoint = Number.parseInt(hex, 16);
      if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) return '';
      return String.fromCodePoint(codePoint);
    })
    .replace(/\\([^\r\n\f0-9a-fA-F])/g, '$1');
}

function normalizeCssForSecurityCheck(input) {
  let current = decodeCssEscapes(input);
  for (let i = 0; i < 3; i += 1) {
    const next = decodeCssEscapes(current.replace(/\/\*[\s\S]*?\*\//g, ''));
    if (next === current) break;
    current = next;
  }
  return current;
}

function assertSafeCssText(rawText, label, { forbidBraces = true, forbidCommentClose = true } = {}) {
  const text = String(rawText ?? '');
  if (forbidCommentClose && text.includes('*/')) {
    throw new Error(`unsafe_css: ${label} zawiera niedozwoloną sekwencję "*/"`);
  }
  if (forbidBraces && (text.includes('{') || text.includes('}'))) {
    throw new Error(`unsafe_css: ${label} zawiera niedozwolony znak "{" lub "}"`);
  }
  const normalized = normalizeCssForSecurityCheck(text);
  if (forbidBraces && (normalized.includes('{') || normalized.includes('}'))) {
    throw new Error(`unsafe_css: ${label} zawiera zakodowany znak "{" lub "}"`);
  }
  if (/<\/\s*style\b/i.test(text) || /<\/\s*style\b/i.test(normalized)) {
    throw new Error(`unsafe_css: ${label} zawiera niedozwolony znacznik "</style>"`);
  }
  if (/@\s*import\b/i.test(normalized)) {
    throw new Error(`unsafe_css: ${label} zawiera niedozwoloną regułę "@import"`);
  }
  const urlMatches = normalized.matchAll(/url\s*\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s'"]*))\s*\)/gi);
  for (const match of urlMatches) {
    const target = String(match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (/^(?:https?:|\/\/|ftp:|data:|javascript:|file:)/i.test(target) || /:\/\/|\/\//.test(target)) {
      throw new Error(`unsafe_css: ${label} zawiera niedozwolony zewnętrzny adres url(...)`);
    }
  }
}

export function assertSafeCssRule(rule, selector) {
  if (rule.comment) assertSafeCssText(rule.comment, 'comment', { forbidBraces: true, forbidCommentClose: true });
  if (rule.prefix) assertSafeCssText(rule.prefix, 'prefix', { forbidBraces: true, forbidCommentClose: true });
  assertSafeCssText(selector, 'selector', { forbidBraces: true, forbidCommentClose: true });
  if (rule.state) assertSafeCssText(rule.state, 'state', { forbidBraces: true, forbidCommentClose: true });
  if (rule.pseudo) assertSafeCssText(rule.pseudo, 'pseudo', { forbidBraces: true, forbidCommentClose: true });
  for (const [property, value] of Object.entries(rule.declarations || {})) {
    if (!SAFE_CSS_PROPERTY_PATTERN.test(property)) {
      throw new Error(`unsafe_css: niedozwolona nazwa właściwości CSS "${property}"`);
    }
    assertSafeCssText(property, `property(${property})`, { forbidBraces: true, forbidCommentClose: true });
    assertSafeCssText(value, `value(${property})`, { forbidBraces: true, forbidCommentClose: true });
  }
}

export function assertSafeGeneratedCss(cssText) {
  assertSafeCssText(cssText, 'generated-css', { forbidBraces: false, forbidCommentClose: false });
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) args[key] = true;
    else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

/** Płaska lista elementów z klasą, tekstem i rodzicem — bez zależności. */
function parseDom(html) {
  const body = html.slice(html.indexOf('<body'), html.lastIndexOf('</body>') + 7) || html;
  const items = [];
  const stack = [];
  const tagPattern = /<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/gi;
  const voidTags = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source', 'path', 'circle', 'rect', 'line']);

  let match;
  while ((match = tagPattern.exec(body)) !== null) {
    const [, closing, rawTag, attrs, text] = match;
    if (text) {
      const value = text.replace(/\s+/g, ' ');
      for (const node of stack) node.text += value;
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].tag === tag) {
          stack.splice(i);
          break;
        }
      }
      continue;
    }
    const classMatch = /class\s*=\s*"([^"]*)"/i.exec(attrs || '');
    const node = {
      tag,
      cls: classMatch ? classMatch[1] : '',
      text: '',
      parent: stack.length ? stack[stack.length - 1] : null,
      selfClosing: /\/\s*>$/.test(match[0]) || voidTags.has(tag),
    };
    items.push(node);
    if (!node.selfClosing) stack.push(node);
  }
  return items;
}

function builderClass(cls) {
  const match = /gcb-[0-9a-f]+/.exec(cls || '');
  return match ? match[0] : null;
}

function normalize(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function locate(items, spec) {
  if (spec.css) return { selector: spec.css, source: 'podany wprost' };

  if (spec.headingText) {
    const wanted = normalize(spec.headingText);
    for (const item of items) {
      if (!/^h[1-6]$/.test(item.tag)) continue;
      if (normalize(item.text) !== wanted) continue;
      let node = item;
      let hops = spec.up ?? 1;
      while (hops > 0 && node.parent) {
        node = node.parent;
        hops -= 1;
      }
      while (node && !builderClass(node.cls)) node = node.parent;
      const cls = node && builderClass(node.cls);
      if (cls) return { selector: `.${cls}`, source: `nagłówek „${wanted}”` };
    }
    return null;
  }

  if (spec.linkText) {
    const wanted = normalize(spec.linkText);
    for (const item of items) {
      if (item.tag !== 'a') continue;
      if (normalize(item.text) !== wanted) continue;
      const cls = builderClass(item.cls);
      if (cls) return { selector: `.${cls}`, source: `odnośnik „${wanted}”` };
    }
    return null;
  }

  if (typeof spec.sectionIndex === 'number') {
    // liczymy wyłącznie sekcje treści — pasy nagłówka i stopki pochodzą
    // z szablonów globalnych i mają własną numerację
    const inMain = (node) => {
      let current = node.parent;
      while (current) {
        if (current.tag === 'main') return true;
        if (current.tag === 'header' || current.tag === 'footer') return false;
        current = current.parent;
      }
      return false;
    };
    const contentSections = items.filter(
      (item) => item.tag === 'section' && builderClass(item.cls) && inMain(item)
    );
    const sections = contentSections.length
      ? contentSections
      : items.filter((item) => item.tag === 'section' && builderClass(item.cls));
    const found = sections[spec.sectionIndex];
    if (found) {
      return { selector: `.${builderClass(found.cls)}`, source: `sekcja #${spec.sectionIndex}` };
    }
    return null;
  }

  return null;
}

function renderDeclarations(declarations, important) {
  return Object.entries(declarations)
    .map(([property, value]) => `  ${property}: ${value}${important ? ' !important' : ''};`)
    .join('\n');
}

const NATIVE_STATE_DECL_PROPS = {
  hover: {
    'background-color': ['hoverBg'],
    background: ['hoverBg'],
    color: ['hoverColor', 'hoverTextColor', 'hoverLinkColor'],
    'border-color': ['hoverBorderColor'],
    'box-shadow': ['hoverShadow'],
    opacity: ['hoverOpacity'],
    transform: ['hoverLift', 'hoverTranslateY', 'hoverScaleX', 'hoverScaleY'],
  },
  active: {
    'background-color': ['activeBg'],
    background: ['activeBg'],
    color: ['activeColor', 'activeTextColor'],
    'border-color': ['activeBorderColor'],
  },
};

const NATIVE_DECL_PROPS = {
  transition: ['transitionDuration', 'transitionProperty', 'transitionTimingFunction', 'hoverTransitionDuration'],
  'transition-duration': ['transitionDuration', 'hoverTransitionDuration'],
  'mix-blend-mode': ['mixBlendMode', 'overlayBlendMode'],
  'box-shadow': ['boxShadow', 'boxShadowLayers'],
  filter: ['imageBrightness', 'imageContrast', 'imageSaturate', 'imageGrayscale'],
  position: ['sticky'],
};

export function isRuleCoveredByContract(rule, contractPropsSet, blockedPropsSet) {
  if (!contractPropsSet || contractPropsSet.size === 0) return false;
  const entries = Object.entries(rule.declarations || {});
  if (entries.length === 0) return false;
  const state = typeof rule.state === 'string' ? rule.state.toLowerCase() : '';
  return entries.every(([prop, value]) => {
    const key = prop.toLowerCase();
    if (state === 'hover' || state === 'active') {
      const candidates = NATIVE_STATE_DECL_PROPS[state]?.[key] || [];
      return candidates.some((name) => contractPropsSet.has(name) && !blockedPropsSet.has(name));
    }
    if (key === 'position') {
      return String(value).trim().toLowerCase() === 'sticky'
        && contractPropsSet.has('sticky')
        && !blockedPropsSet.has('sticky');
    }
    const candidates = NATIVE_DECL_PROPS[key] || [];
    return candidates.some((name) => contractPropsSet.has(name) && !blockedPropsSet.has(name));
  });
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.url || !args.plan || !args.out) {
    console.error('Wymagane: --url <adres> --plan <plan.json> --out <arkusz.css>');
    process.exit(2);
  }

  const plan = JSON.parse(await readFile(args.plan, 'utf8'));
  const contractPropsSet = new Set();
  const blockedPropsSet = new Set();
  if (args.contract && typeof args.contract === 'string') {
    const contract = JSON.parse(await readFile(args.contract, 'utf8'));
    for (const component of contract.components || []) {
      for (const prop of component.props || []) contractPropsSet.add(prop);
    }
    for (const prop of contract.authoring?.blockedProps || []) blockedPropsSet.add(prop);
  }
  const safeUrl = validateFetchUrl(args.url);
  const response = await fetch(safeUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    console.error(`Strona nie odpowiada: HTTP ${response.status}`);
    process.exit(2);
  }
  const items = parseDom(await response.text());

  const lines = [
    '/*',
    ' * Arkusz uzupełniający dla residuów kontraktu Monteby.',
    ' * Plik generowany przez emit-child-theme-css.mjs — nie edytować ręcznie.',
    ' * Selektory pochodzą z klas renderera i tracą ważność po zmianie propsów:',
    ' * po każdym zapisie layoutu uruchom generator ponownie.',
    ' */',
    '',
  ];

  const missing = [];
  const contractLowered = [];
  let emitted = 0;

  for (const rule of plan.rules || []) {
    if (
      rule?.loweredToContract === true
      || rule?.bucket === 'contract'
      || (rule?.target && rule.target !== 'child-theme')
      || isRuleCoveredByContract(rule, contractPropsSet, blockedPropsSet)
    ) {
      contractLowered.push(rule);
      continue;
    }
    const target = locate(items, rule.locate || {});
    if (!target) {
      missing.push(rule);
      continue;
    }
    assertSafeCssRule(rule, target.selector);
    if (target.source) assertSafeCssText(target.source, 'source', { forbidBraces: true, forbidCommentClose: true });
    const state = rule.state ? `:${rule.state}` : '';
    const pseudo = rule.pseudo || '';
    const prefix = rule.prefix || '';
    if (rule.comment) lines.push(`/* ${rule.comment} — ${target.source} */`);
    lines.push(`${prefix}${target.selector}${state}${pseudo} {`);
    lines.push(renderDeclarations(rule.declarations || {}, rule.important));
    lines.push('}', '');
    emitted += 1;
  }

  const renderedCss = lines.join('\n');
  assertSafeGeneratedCss(renderedCss);
  await writeFile(args.out, renderedCss, 'utf8');

  console.log(`Reguł w planie: ${(plan.rules || []).length} | zapisanych: ${emitted}`);
  if (contractLowered.length > 0) {
    console.log(`Pominięte jako obsłużone poza residuum: ${contractLowered.length}`);
  }
  if (missing.length) {
    console.log(`Nieodnalezione węzły: ${missing.length}`);
    for (const rule of missing.slice(0, 10)) {
      console.log(`  ${JSON.stringify(rule.locate)} — ${rule.comment || 'bez opisu'}`);
    }
    console.log('  Sprawdź, czy strona jest zapisana i czy tekst/pozycja się zgadzają.');
  }
  console.log(`Arkusz: ${args.out}`);
  process.exit(missing.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  });
}
