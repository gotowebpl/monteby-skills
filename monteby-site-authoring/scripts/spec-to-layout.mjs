#!/usr/bin/env node
/**
 * spec-to-layout.mjs
 *
 * Deterministyczny kompilator: specyfikacja z `extract-reference-spec.mjs`
 * → node mapa Monteby przez `layout-kit.mjs`.
 *
 * To jest tor mechaniczny: każda reguła mapowania jest funkcją zmierzonych
 * wartości, nie oceny. Wszystko, czego kompilator nie umie odwzorować,
 * trafia do raportu z powodem i adresatem — nic nie ginie po cichu.
 *
 * Użycie:
 *   node spec-to-layout.mjs --contract contract.json --spec spec.json \
 *     --out layout.json [--report report.json]
 *
 * Wyjście: layout gotowy do normalize-layout.js → /validate → PUT,
 * plus raport residuów/decyzji do przejrzenia.
 */

'use strict';

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Kit } from './layout-kit.mjs';
import designProfileModule from './resolved-design-profile.js';

const { UNMEASURED_CONTENT_SECTION_DEFAULTS } = designProfileModule;

// ---------------------------------------------------------------- narzędzia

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

/** rgb()/rgba() → #hex lub rgba — jednolity zapis kolorów. */
function color(value) {
  if (typeof value !== 'string') return value;
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value.trim());
  if (!match) return value;
  const [, r, g, b, a] = match;
  if (a !== undefined && Number(a) < 1) return `rgba(${r}, ${g}, ${b}, ${a})`;
  const hex = (n) => Number(n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

const px = (n) => `${Math.round(n)}px`;

/** Kolumny siatki z policzonego stylu → token kontraktu. */
function gridToken(template, report, path, allowedTokens = null) {
  const widths = String(template)
    .split(' ')
    .map((part) => parseFloat(part))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (!widths.length) return null;
  const count = widths.length;
  const min = Math.min(...widths);
  const max = Math.max(...widths);
  const equal = (max - min) / max < 0.03;

  if (equal) {
    const tokens = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
    const candidate = tokens[count];
    if (candidate && (!allowedTokens || allowedTokens.has(candidate))) {
      return { token: candidate };
    }
    if (count === 5) return { flexEqual: 5 };
    report.push({ path, issue: `siatka ${count} równych kolumn bez tokenu — użyto flex z flexBasis`, target: 'compiler-fallback' });
    return { flexEqual: count };
  }
  if (count === 2) {
    if (widths[0] <= 60) return { marker: Math.round(widths[0]) };
    const percent = Math.min(90, Math.max(10, Math.round((widths[0] / (widths[0] + widths[1])) * 100)));
    // wąska kolumna etykiety nie może składać się na tablecie
    return { token: 'two-proportional', percent, noStack: percent <= 25 };
  }
  report.push({ path, issue: `nierówna siatka ${count} kolumn (${widths.map(Math.round).join('/')}) — brak tokenu`, target: 'widget-development' });
  return { flexEqual: count };
}

/** Deterministyczne warianty responsywne dla tokenów siatki. */
const RESPONSIVE_GRID = {
  six: { tablet: 'three', mobile: 'one' },
  five: { tablet: 'two', mobile: 'one' },
  four: { tablet: 'two', mobile: 'one' },
  three: { tablet: 'two', mobile: 'one' },
  two: { tablet: 'one', mobile: 'one' },
  'two-proportional': { tablet: 'one', mobile: 'one' },
};

function parseGradientStopsToFlat(rawStops) {
  if (!Array.isArray(rawStops) || rawStops.length < 2 || rawStops.length > 5) return null;
  const out = {};
  for (let i = 0; i < rawStops.length; i += 1) {
    const token = String(rawStops[i] || '').trim();
    const stopMatch = /\s+(-?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px))$/i.exec(token);
    const rawColor = stopMatch ? token.slice(0, stopMatch.index).trim() : token;
    const normalizedColor = color(rawColor);
    if (!normalizedColor) return null;
    out[`color${i + 1}`] = normalizedColor;
    if (stopMatch) {
      out[`color${i + 1}Stop`] = stopMatch[1].toLowerCase();
    }
  }
  return out;
}

function parseLinearGradientLayer(expr) {
  const inner = expr.slice('linear-gradient('.length, -1);
  const angleMatch = /^\s*(-?[\d.]+)deg\s*,/.exec(inner);
  const rest = angleMatch ? inner.slice(angleMatch[0].length) : inner;
  const stops = rest.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
  const flat = parseGradientStopsToFlat(stops);
  if (!flat) return null;
  const rawAngle = angleMatch ? Math.round(parseFloat(angleMatch[1])) : 180;
  const angle = ((rawAngle % 360) + 360) % 360;
  return { type: 'linear', angle, ...flat };
}

function parseRadialGradientLayer(expr) {
  const inner = expr.slice('radial-gradient('.length, -1);
  const parts = inner.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const first = parts[0];
  const hasDescriptor = /\b(?:circle|ellipse|at|closest-side|farthest-corner)\b/i.test(first);
  const descriptor = hasDescriptor ? first : '';
  const stops = hasDescriptor ? parts.slice(1) : parts;
  const flat = parseGradientStopsToFlat(stops);
  if (!flat) return null;
  const shape = /\bcircle\b/i.test(descriptor) ? 'circle' : 'ellipse';
  const at = /\bat\s+([\d.]+(?:%|px)?)\s+([\d.]+(?:%|px)?)/i.exec(descriptor);
  return {
    type: 'radial',
    shape,
    positionX: at ? (/(?:%|px)$/i.test(at[1]) ? at[1] : `${at[1]}%`) : '50%',
    positionY: at ? (/(?:%|px)$/i.test(at[2]) ? at[2] : `${at[2]}%`) : '50%',
    ...flat,
  };
}

/**
 * Policzony background-image → propsy tła.
 * Obsługuje: url(...), linear-gradient(2 stopnie), radial+linear (akcent),
 * oraz wielowarstwowe/wielostopniowe tła przez backgroundModelVersion: 2 + backgroundLayers.
 */
export function backgroundProps(style, report, path, mediaToReplace, targetProps = null) {
  const out = {};
  const supportsV2Layers = targetProps instanceof Set
    && targetProps.has('backgroundLayers')
    && targetProps.has('backgroundModelVersion');
  if (style.background) out.background = color(style.background);
  const image = style.backgroundImage;
  if (!image) return out;

  const layers = image
    .split(/\)\s*,\s*(?=(?:url|linear-gradient|radial-gradient))/)
    .map((layer, i, all) => (i < all.length - 1 ? `${layer})` : layer));

  const urls = layers.filter((l) => l.startsWith('url'));
  const linears = layers.filter((l) => l.startsWith('linear-gradient'));
  const radials = layers.filter((l) => l.startsWith('radial-gradient'));

  const tryBuildV2Layers = (gradientExprs) => {
    if (!supportsV2Layers || gradientExprs.length === 0 || gradientExprs.length > 6) return null;
    const parsed = [];
    for (const expr of gradientExprs) {
      const layer = expr.startsWith('linear-gradient')
        ? parseLinearGradientLayer(expr)
        : (expr.startsWith('radial-gradient') ? parseRadialGradientLayer(expr) : null);
      if (!layer) return null;
      parsed.push(layer);
    }
    return parsed;
  };

  if (urls.length) {
    const src = /url\("?([^")]+)"?\)/.exec(urls[0])?.[1];
    if (src) {
      mediaToReplace.push({ path, src, note: 'obraz tła z makiety — podmień na medium z biblioteki serwisu' });
      const gradientExprs = layers.filter((l) => l.startsWith('linear-gradient') || l.startsWith('radial-gradient'));
      const v2Layers = gradientExprs.length > 0 ? tryBuildV2Layers(gradientExprs) : null;
      if (v2Layers && targetProps.has('backgroundMedia')) {
        out.backgroundModelVersion = 2;
        out.backgroundMedia = 'image';
        out.backgroundImage = src;
        out.backgroundLayers = v2Layers;
        if (urls.length > 1) {
          report.push({ path, issue: 'wiele obrazów tła — kontrakt niesie jeden obraz bazowy; nadmiar do arkusza', target: 'child-theme' });
        }
        return out;
      }
      out.backgroundType = 'image';
      out.backgroundImage = src;
      if (urls.length > 1 || linears.length || radials.length) {
        report.push({ path, issue: 'wiele warstw tła z obrazem — nie da się odwzorować w backgroundLayers v2; nadmiar do arkusza', target: 'child-theme' });
      }
      return out;
    }
  }

  const needsV2 = linears.length > 1
    || radials.length > 1
    || (radials.length === 1 && linears.length === 0)
    || (linears.length === 1 && (() => {
      const inner = linears[0].slice('linear-gradient('.length, -1);
      const angleMatch = /^\s*(-?[\d.]+)deg\s*,/.exec(inner);
      const rest = angleMatch ? inner.slice(angleMatch[0].length) : inner;
      return rest.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean).length > 2;
    })());

  if (needsV2) {
    const gradientExprs = layers.filter((l) => l.startsWith('linear-gradient') || l.startsWith('radial-gradient'));
    const v2Layers = tryBuildV2Layers(gradientExprs);
    if (v2Layers) {
      out.backgroundModelVersion = 2;
      out.backgroundLayers = v2Layers;
      return out;
    }
    report.push({
      path,
      issue: supportsV2Layers
        ? 'wielowarstwowy lub wielostopniowy gradient przekracza ograniczenia backgroundLayers v2 (max 5 stopni / 6 warstw) — do arkusza'
        : 'wielowarstwowy, wielostopniowy lub samodzielny gradient radialny — brak backgroundModelVersion/backgroundLayers w kontrakcie',
      target: 'child-theme',
    });
    return out;
  }

  if (linears.length === 1) {
    const inner = linears[0].slice('linear-gradient('.length, -1);
    const angleMatch = /^\s*(-?[\d.]+)deg\s*,/.exec(inner);
    const rest = angleMatch ? inner.slice(angleMatch[0].length) : inner;
    const stops = rest.split(/,(?![^(]*\))/).map((s) => s.trim());
    if (stops.length === 2) {
      out.backgroundType = 'gradient';
      out.gradientType = 'linear';
      out.gradientAngle = angleMatch ? Math.round(parseFloat(angleMatch[1])) : 180;
      out.gradientColor1 = color(stops[0].replace(/\s+\d+%$/, ''));
      out.gradientColor2 = color(stops[1].replace(/\s+\d+%$/, ''));
    } else {
      report.push({ path, issue: `gradient o ${stops.length} stopniach — kontrakt niesie dwa`, target: 'child-theme' });
    }
  }

  if (radials.length === 1 && out.backgroundType === 'gradient') {
    const inner = radials[0].slice('radial-gradient('.length, -1);
    const at = /at\s+([\d.]+%?)\s+([\d.]+%?)/.exec(inner);
    const stops = inner.replace(/^[^,]*,/, '').split(/,(?![^(]*\))/).map((s) => s.trim());
    if (stops.length >= 2) {
      out.backgroundAccentType = 'radial';
      out.backgroundAccentColor1 = color(stops[0].replace(/\s+[\d.]+%$/, ''));
      const last = stops[stops.length - 1];
      const size = /([\d.]+%)$/.exec(last);
      out.backgroundAccentColor2 = color(last.replace(/\s+[\d.]+%$/, ''));
      if (size) out.backgroundAccentSize = size[1];
      if (at) {
        out.backgroundAccentPositionX = at[1];
        out.backgroundAccentPositionY = at[2];
      }
    } else {
      report.push({ path, issue: 'nieprawidłowy gradient radialny — do arkusza', target: 'child-theme' });
    }
  } else if (radials.length) {
    report.push({ path, issue: 'gradient radialny bez bazy liniowej lub mnogi — poza kontraktem', target: 'child-theme' });
  }

  return out;
}

/** Wspólne propsy pudełka z policzonych stylów. */
function boxProps(style, report, path, mediaToReplace, targetProps = null) {
  const props = { ...backgroundProps(style, report, path, mediaToReplace, targetProps) };

  if (style.padding) {
    const [t, r, b, l] = style.padding;
    if (t) props.paddingTop = px(t);
    if (b) props.paddingBottom = px(b);
    if (l) props.paddingLeft = px(l);
    if (r) props.paddingRight = px(r);
  }
  if (style.margin) {
    const [t, , b] = style.margin;
    if (t > 0) props.marginTop = px(t);
    if (b > 0) props.marginBottom = px(b);
  }
  if (style.display === 'flex') {
    props.layoutDisplay = 'flex';
    props.flexDirection = style.flexDirection || 'row';
    if (style.flexWrap === 'wrap') props.flexWrap = 'wrap';
    if (style.justifyContent) props.justifyContent = style.justifyContent;
    if (style.alignItems) props.alignItems = style.alignItems;
  }
  if (style.gap) {
    props.gap = px(style.gap[0]);
    if (style.gap.length > 1 && Math.abs(style.gap[0] - style.gap[1]) > 1) {
      report.push({ path, issue: `gap dwuwartościowy ${style.gap.join('/')}px — kontrolka niesie jedną wartość, użyto pierwszej`, target: 'widget-development' });
    }
  }
  if (style.borderWidth) {
    const [t, r, b, l] = style.borderWidth;
    if (t === r && r === b && b === l) {
      props.borderWidth = px(t);
      props.borderColor = color(style.borderColor);
    } else {
      const edgeColors = style.borderColors || [style.borderColor, style.borderColor, style.borderColor, style.borderColor];
      if (t) { props.borderTopWidth = px(t); props.borderTopColor = color(edgeColors[0]); }
      if (r) { props.borderRightWidth = px(r); props.borderRightColor = color(edgeColors[1]); }
      if (b) { props.borderBottomWidth = px(b); props.borderBottomColor = color(edgeColors[2]); }
      if (l) { props.borderLeftWidth = px(l); props.borderLeftColor = color(edgeColors[3]); }
    }
  }
  if (style.borderRadius) props.borderRadius = px(style.borderRadius);
  if (style.minHeight) props.minHeight = px(style.minHeight);
  if (style.overflow === 'hidden') props.overflow = 'hidden';
  if (style.flexGrow) props.flexGrow = Math.round(style.flexGrow);
  if (style.flexShrink === 0) props.flexShrink = 0;
  if (style.flexBasis && /[\d.]+(px|%)/.test(style.flexBasis)) props.flexBasis = style.flexBasis;
  if (style.position === 'sticky') {
    const requiredProps = [
      'sticky',
      ...(style.stickyTop || style.top ? ['stickyTop'] : []),
      ...(style.stickyResetAt ? ['stickyResetAt'] : []),
    ];
    if (targetProps instanceof Set && requiredProps.every((prop) => targetProps.has(prop))) {
      props.sticky = true;
      if (style.stickyTop || style.top) props.stickyTop = style.stickyTop || style.top;
      if (style.stickyResetAt) props.stickyResetAt = style.stickyResetAt;
    } else {
      report.push({ path, issue: 'position: sticky — brak pełnego kontraktu sticky dla docelowego komponentu', target: 'child-theme' });
    }
  } else if (style.position) {
    report.push({ path, issue: `position: ${style.position} — poza kontraktem`, target: 'rebuild-as-node' });
  }
  if (style.mixBlendMode && targetProps instanceof Set && targetProps.has('mixBlendMode')) {
    props.mixBlendMode = style.mixBlendMode;
  }
  if (style.boxShadow) {
    report.push({ path, issue: 'boxShadow z makiety — przenieś ręcznie na kontrolki boxShadow*', target: 'manual-controls' });
  }
  return props;
}

function typographyProps(t, style) {
  const props = {
    fontSize: px(t.fontSize),
    // renderer Monteby nakłada płynny clamp bez jawnych wariantów — przypinamy
    fontSizeTablet: px(t.fontSize),
    fontSizeMobile: px(t.fontSize),
    fontWeight: String(t.fontWeight),
    textColor: color(t.color),
    fontFamily: `${t.fontFamily}, sans-serif`,
  };
  if (t.lineHeight) props.lineHeight = String(t.lineHeight);
  if (t.letterSpacing) props.letterSpacing = t.letterSpacing;
  if (t.textTransform) props.textTransform = t.textTransform;
  if (t.textAlign && t.textAlign !== 'justify') props.textAlign = t.textAlign;
  if (style?.margin) {
    const [top, , bottom] = style.margin;
    if (top > 0) props.marginTop = px(top);
    props.marginBottom = px(Math.max(0, bottom));
  } else {
    props.marginBottom = '0px';
  }
  return props;
}

// ---------------------------------------------------------------- kompilacja

class Compiler {
  constructor(kit, spec) {
    this.fit = (component, props, path) => {
      const allowed = new Set(kit.components.get(component)?.props || []);
      const out = {};
      for (const [key, value] of Object.entries(props)) {
        if (allowed.has(key)) out[key] = value;
        else this.report.push({ path, issue: `${component} nie ma propa ${key} (wartość ${JSON.stringify(value)}) — pominięto`, target: 'dropped-prop' });
      }
      return out;
    };
    this.kit = kit;
    this.spec = spec;
    this.report = [];
    this.mediaToReplace = [];
    this.fvsSeen = new Set();
    this.loweredMotionPaths = new Set();
  }

  node(specNode, path) {
    const { role } = specNode;
    if (specNode.typography?.fontVariationSettings) this.fvsSeen.add(specNode.typography.fontVariationSettings);

    // kontrakt serwisu może nie zawierać danego widgetu — degradujemy z raportem
    const NEEDS = { heading: 'Heading', text: 'Text', button: 'ButtonBlock', link: 'ButtonBlock', image: 'ImageBlock', list: 'ListBlock', form: 'FormBlock' };
    const needed = NEEDS[role];
    if (needed && !this.kit.components.has(needed)) {
      this.report.push({ path, issue: `kontrakt nie zawiera ${needed} — zastępczo Text/Container`, target: 'contract-gap' });
      const fallbackText = specNode.text || (specNode.items || []).map((i) => i.text).join(' · ');
      if (fallbackText && this.kit.components.has('Text')) {
        return this.kit.text(fallbackText, this.fit('Text', typographyProps(specNode.typography || { fontSize: 16, fontWeight: '400', fontFamily: 'sans-serif', color: '#000000' }, specNode.style), path));
      }
      return this.kit.box(this.fit('Container', { minHeight: px(specNode.style?.rect?.h || 40) }, path));
    }

    switch (role) {
      case 'heading': {
        if (specNode.lines && specNode.lines.length > 1 && this.kit.components.has('MultilineHeading')) {
          const t = typographyProps(specNode.typography, specNode.style);
          return this.kit.node('MultilineHeading', this.fit('MultilineHeading', {
            tag: specNode.tag,
            lines: specNode.lines.map((l) => ({ text: l.text, color: color(l.color), fontWeight: String(specNode.typography.fontWeight) })),
            fontSize: t.fontSize,
            lineHeight: t.lineHeight,
            letterSpacing: t.letterSpacing,
            fontWeight: t.fontWeight,
            fontFamily: t.fontFamily,
            marginTop: '0px',
            marginBottom: t.marginBottom,
          }, path));
        }
        return this.kit.heading(
          specNode.text,
          this.fit('Heading', { tag: specNode.tag, ...typographyProps(specNode.typography, specNode.style) }, path)
        );
      }
      case 'text': {
        const st = specNode.style;
        if (st.background && st.rect.w <= 90) {
          const inner = this.kit.text(specNode.text, this.fit('Text', {
            ...typographyProps(specNode.typography, null), marginBottom: '0px',
          }, path));
          return this.kit.box(this.fit('Container', {
            background: color(st.background),
            width: px(st.rect.w), minHeight: px(st.rect.h),
            layoutDisplay: 'flex', justifyContent: 'center', alignItems: 'center',
            flexShrink: 0,
            marginBottom: st.margin && st.margin[2] > 0 ? px(st.margin[2]) : undefined,
          }, path), [inner]);
        }
        if (st.borderWidth) {
          const inner = this.kit.text(specNode.text, this.fit('Text', {
            ...typographyProps(specNode.typography, null), marginBottom: '0px',
          }, path));
          return this.kit.box(this.fit('Container', boxProps(st, this.report, path, this.mediaToReplace), path), [inner]);
        }
        if (st.maxWidth && st.rect && st.maxWidth < st.rect.w + 400 && st.maxWidth >= 200) {
          const inner = this.kit.text(specNode.text, this.fit('Text', typographyProps(specNode.typography, specNode.style), path));
          return this.kit.box(this.fit('Container', { maxWidth: px(st.maxWidth) }, path), [inner]);
        }
        return this.kit.text(
          specNode.text,
          this.fit('Text', typographyProps(specNode.typography, specNode.style), path)
        );
      }
      case 'button':
      case 'link': {
        const t = specNode.typography;
        const style = specNode.style;
        const props = {
          fontSize: px(t.fontSize),
          fontWeight: String(t.fontWeight),
          fontFamily: `${t.fontFamily}, sans-serif`,
          textColor: color(t.color),
          backgroundColor: style.background ? color(style.background) : 'transparent',
          borderRadius: px(style.borderRadius || 0),
        };
        if (t.letterSpacing) props.letterSpacing = t.letterSpacing;
        if (t.textTransform) props.textTransform = t.textTransform;
        if (style.padding) {
          const [pt, pr, pb, pl] = style.padding;
          props.paddingTop = px(pt);
          props.paddingBottom = px(pb);
          props.paddingLeft = px(pl);
          props.paddingRight = px(pr);
        } else {
          props.paddingTop = '0px';
          props.paddingBottom = '0px';
          props.paddingLeft = '0px';
          props.paddingRight = '0px';
        }
        if (style.borderWidth) {
          props.borderWidth = px(style.borderWidth[0]);
          props.borderColor = color(style.borderColor);
        }
        return this.kit.button(specNode.text, specNode.href || '#', this.fit('ButtonBlock', props, path));
      }
      case 'image': {
        this.mediaToReplace.push({ path, src: specNode.src, note: 'obraz z makiety — wgraj do biblioteki serwisu i podmień URL' });
        return this.kit.image(specNode.src, this.fit('ImageBlock', {
          alt: specNode.alt,
          width: '100%',
          height: px(specNode.style.rect.h),
          objectFit: specNode.objectFit === 'cover' ? 'cover' : 'contain',
        }, path));
      }
      case 'asset': {
        this.report.push({ path, issue: 'SVG w makiecie — wyeksportuj do PNG/WebP, wgraj i użyj ImageBlock', target: 'media' });
        return this.kit.box(this.fit('Container', { minHeight: px(specNode.style.rect.h) }, path));
      }
      case 'list': {
        const withLinks = specNode.items.filter((i) => i.href);
        if (withLinks.length) {
          return this.kit.box(
            { layoutDisplay: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px' },
            specNode.items.map((item) =>
              this.kit.button(item.text, item.href || '#', {
                backgroundColor: 'transparent',
                textColor: color(specNode.typography.color),
                fontSize: px(specNode.typography.fontSize),
                fontWeight: String(specNode.typography.fontWeight),
                fontFamily: `${specNode.typography.fontFamily}, sans-serif`,
                paddingTop: '0px', paddingBottom: '0px', paddingLeft: '0px', paddingRight: '0px',
              })
            )
          );
        }
        return this.kit.node('ListBlock', this.fit('ListBlock', {
          items: specNode.items.map((i) => i.text),
          listStyleType: 'none',
          paddingLeft: '0px',
          fontSize: px(specNode.typography.fontSize),
          textColor: color(specNode.typography.color),
          fontFamily: `${specNode.typography.fontFamily}, sans-serif`,
        }, path));
      }
      case 'form':
        return this.form(specNode, path);
      case 'box':
      default:
        return this.box(specNode, path);
    }
  }

  form(specNode, path) {
    const wrapStyle = specNode.style || {};
    const hasWrap = wrapStyle.background || wrapStyle.borderWidth || wrapStyle.padding;
    const intro = (specNode.intro || []).map((n) => {
      const t = typographyProps(n.typography, null);
      t.marginBottom = px(n.marginBottom || 0);
      if (n.role === 'heading') return this.kit.heading(n.text, this.fit('Heading', { tag: n.tag, ...t }, path));
      return this.kit.text(n.text, this.fit('Text', t, path));
    });
    const formNode = this.formBlock(specNode, path, hasWrap ? color(wrapStyle.background) : undefined);
    if (!hasWrap && !intro.length) return formNode;
    const wrapProps = boxProps({ ...wrapStyle, rect: wrapStyle.rect }, this.report, path, this.mediaToReplace);
    delete wrapProps.layoutDisplay;
    return this.kit.box(this.fit('Container', wrapProps, path), [...intro, formNode]);
  }

  formBlock(specNode, path, wrapBg) {
    const KIND_MAP = { text: 'text', email: 'email', tel: 'tel', textarea: 'textarea', select: 'select', checkbox: 'checkbox' };
    const fields = [];
    for (const field of specNode.fields || []) {
      const type = KIND_MAP[field.kind];
      if (!type) {
        this.report.push({ path, issue: `pole formularza typu ${field.kind} — poza typami FormBlock`, target: 'widget-development' });
        continue;
      }
      const out = { type, name: field.name || field.label.toLowerCase().replace(/\W+/g, '-'), label: field.label, placeholder: field.placeholder, required: field.required, columnSpan: 1 };
      if (type === 'select' && field.options) out.options = field.options.join('\n');
      if (type === 'textarea') out.rows = 4;
      fields.push(out);
    }
    if (!fields.some((f) => f.type === 'checkbox')) {
      // Treści prawnej nie wolno wymyślać: zgoda wymaga zatwierdzonego tekstu
      // (administrator, cel, adres polityki) od użytkownika/projektu.
      this.report.push({
        path,
        issue: 'formularz bez zgody na przetwarzanie danych — wymagana zatwierdzona treść zgody i adres polityki; do czasu ich dostarczenia werdykt formularza: blocked_legal_copy',
        target: 'legal',
      });
    }
    this.report.push({ path, issue: 'style formularza (kolory pól, etykiety) dopasuj kontrolkami FormBlock do specyfikacji', target: 'manual-controls' });
    return this.kit.node('FormBlock', this.fit('FormBlock', {
      formPaddingY: '0px', formPaddingX: '0px',
      fields,
      formColumns: 1,
      submitLabel: specNode.submitLabel || 'Wyślij',
      formBackgroundColor: wrapBg || (specNode.style?.background ? color(specNode.style.background) : '#ffffff'),
    }, path));
  }

  box(specNode, path) {
    const style = specNode.style;
    const containerProps = new Set(this.kit.components.get('Container')?.props || []);
    const props = boxProps(style, this.report, path, this.mediaToReplace, containerProps);
    const hoverState = (specNode.motion?.states || []).find((state) => (
      state?.state === 'hover'
      && !state.media
      && Object.keys(state.declarations || {}).length === 1
      && typeof state.declarations.transform === 'string'
    ));
    const lift = hoverState
      ? /^translateY\(\s*(-(?:\d+(?:\.\d+)?|\.\d+))px\s*\)$/iu.exec(hoverState.declarations.transform.trim())
      : null;
    let loweredHoverProp = '';
    if (lift && Number(lift[1]) >= -24) {
      if (containerProps.has('hoverLift') && !this.kit.blocked.has('hoverLift')) {
        const control = this.kit.controls.get('Container.hoverLift');
        props.hoverLift = control?.type === 'css-value'
          ? `${Math.abs(Number(lift[1]))}px`
          : Math.abs(Number(lift[1]));
        loweredHoverProp = 'hoverLift';
      } else if (containerProps.has('hoverTranslateY') && !this.kit.blocked.has('hoverTranslateY')) {
        const control = this.kit.controls.get('Container.hoverTranslateY');
        props.hoverTranslateY = control?.type === 'css-value'
          ? `${Number(lift[1])}px`
          : Number(lift[1]);
        loweredHoverProp = 'hoverTranslateY';
      }
    }
    const children = (specNode.children || []).map((child, i) => this.node(child, `${path}.${i}`));

    if (style.display === 'grid') {
      const grid = gridToken(style.gridTemplateColumns, this.report, path);
      if (grid?.marker) {
        props.layoutDisplay = 'flex';
        props.flexDirection = 'row';
        props.alignItems = 'flex-start';
        if (children.length) {
          const first = this.kit.nodes[children[0]];
          first.props.flexShrink = 0;
          if (!first.props.width) first.props.width = `${grid.marker}px`;
        }
      } else if (grid?.token) {
        props.layoutDisplay = 'grid';
        props.gridTemplateColumns = grid.token;
        if (grid.percent) props.gridFirstColumnPercent = grid.percent;
        const responsive = grid.noStack ? null : RESPONSIVE_GRID[grid.token];
        if (responsive) {
          props.gridTemplateColumnsTablet = responsive.tablet;
          props.gridTemplateColumnsMobile = responsive.mobile;
        }
      } else if (grid?.flexEqual) {
        props.layoutDisplay = 'flex';
        props.flexDirection = 'row';
        props.flexWrap = 'wrap';
        for (const child of children) {
          const node = this.kit.nodes[child];
          node.props.flexBasis = `${Math.floor(100 / grid.flexEqual)}%`;
          node.props.flexGrow = 1;
          node.props.minWidth = '210px';
        }
      }
    }
    const containerId = this.kit.box(this.fit('Container', props, path), children);
    if (loweredHoverProp && Object.prototype.hasOwnProperty.call(this.kit.nodes[containerId]?.props || {}, loweredHoverProp)) {
      this.loweredMotionPaths.add(path);
    }
    return containerId;
  }

  section(specNode, index) {
    const path = `s${index}`;
    const style = specNode.style;
    const sectionProps = new Set(this.kit.components.get('Section')?.props || []);
    const props = boxProps(style, this.report, path, this.mediaToReplace, sectionProps);
    if (!props.background && !props.backgroundType && style.effectiveBackground) {
      props.background = color(style.effectiveBackground);
    }
    delete props.flexGrow;
    delete props.flexShrink;
    delete props.flexBasis;

    let children = specNode.children || [];

    // wykrycie kolumny treści: jedyne dziecko węższe od sekcji → innerMaxWidth
    if (children.length === 1 && children[0].role === 'box') {
      const wrap = children[0];
      const sectionWidth = style.rect.w;
      const wrapWidth = wrap.style.rect.w;
      if (wrapWidth < sectionWidth - 40) {
        props.innerMaxWidth = px(wrap.style.maxWidth || wrapWidth);
        if (wrap.style.padding) {
          const [wrapTop, r, wrapBottom, l] = wrap.style.padding;
          if (l || r) {
            props.innerPaddingX = px(Math.max(l, r));
            props.innerPaddingXTablet = UNMEASURED_CONTENT_SECTION_DEFAULTS.innerPaddingXTablet;
            props.innerPaddingXMobile = UNMEASURED_CONTENT_SECTION_DEFAULTS.innerPaddingXMobile;
          }
          // pionowe paddingi wrappera sumują się z paddingiem sekcji
          const sectionTop = style.padding ? style.padding[0] : 0;
          const sectionBottom = style.padding ? style.padding[2] : 0;
          if (wrapTop) props.paddingTop = px(sectionTop + wrapTop);
          if (wrapBottom) props.paddingBottom = px(sectionBottom + wrapBottom);
        }
        // układ wrappera przechodzi na sekcję
        const inner = boxProps(wrap.style, this.report, path, this.mediaToReplace);
        for (const key of ['layoutDisplay', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'gap']) {
          if (inner[key] !== undefined) props[key] = inner[key];
        }
        if (wrap.style.display === 'grid') {
          const grid = gridToken(wrap.style.gridTemplateColumns, this.report, path);
          if (grid?.token) {
            props.layoutDisplay = 'grid';
            props.gridTemplateColumns = grid.token;
            if (grid.percent) props.gridFirstColumnPercent = grid.percent;
            const responsive = RESPONSIVE_GRID[grid.token];
            if (responsive) {
              props.gridTemplateColumnsTablet = responsive.tablet;
              props.gridTemplateColumnsMobile = responsive.mobile;
            }
          }
        }
        children = wrap.children || [];
      }
    }

    const isDecorBand = (style.rect?.h || 0) < 90 && !children.length;
    if (!isDecorBand && props.innerWidth !== '100%') {
      if (!props.innerMaxWidth && this.spec.contentWidth) props.innerMaxWidth = px(this.spec.contentWidth);
      if (!props.innerPaddingX) {
        props.innerPaddingX = '56px';
        props.innerPaddingXTablet = UNMEASURED_CONTENT_SECTION_DEFAULTS.innerPaddingXTablet;
        props.innerPaddingXMobile = UNMEASURED_CONTENT_SECTION_DEFAULTS.innerPaddingXMobile;
      }
    }
    const childIds = children.map((child, i) => this.node(child, `${path}.${i}`));
    return this.kit.section(this.fit('Section', props, path), childIds);
  }

  run() {
    const sections = this.spec.sections.map((section, i) => this.section(section, i));
    if (this.fvsSeen.size) {
      this.report.push({
        path: '(typografia)',
        issue: `makieta używa font-variation-settings: ${[...this.fvsSeen].join('; ')} — oś do zapytania o font + arkusz motywu potomnego`,
        target: 'child-theme',
      });
    }
    return sections;
  }
}

// ---------------------------------------------------------------- ruch

/**
 * Zbiera ruch odczytany ze źródła i opisuje go w postaci gotowej do przeniesienia
 * do planu residualnego. Kontrakt nie wystawia kontrolek przejść, stanów ani
 * animacji, więc kompilator niczego z tego nie wstawia do node mapy — ale nie
 * wolno tego po cichu zgubić.
 *
 * Węzeł jest wskazywany tak, jak umie to plan residualny: tekstem nagłówka lub
 * odnośnika, a w ostateczności ścieżką w drzewie sekcji.
 */
function collectMotion(spec, loweredMotionPaths = new Set()) {
  const entries = [];
  let states = 0;
  let transitions = 0;
  let animations = 0;

  const visit = (node, path) => {
    if (node.motion) {
      const entry = { path, role: node.role };
      if (node.text) entry.text = node.text.slice(0, 60);
      if (node.motion.transition) {
        entry.transition = node.motion.transition;
        transitions += 1;
      }
      if (node.motion.animation) {
        entry.animation = node.motion.animation;
        if (node.motion.keyframes) entry.keyframes = node.motion.keyframes;
        animations += 1;
      }
      if (node.motion.states) {
        const residualStates = loweredMotionPaths.has(path)
          ? node.motion.states.filter((state) => {
            if (state?.state !== 'hover' || state.media || Object.keys(state.declarations || {}).length !== 1) {
              return true;
            }
            const lift = typeof state.declarations?.transform === 'string'
              ? /^translateY\(\s*(-(?:\d+(?:\.\d+)?|\.\d+))px\s*\)$/iu.exec(state.declarations.transform.trim())
              : null;
            return !lift || Number(lift[1]) < -24;
          })
          : node.motion.states;
        if (residualStates.length > 0) {
          entry.states = residualStates;
          states += residualStates.length;
        }
      }
      if (entry.transition || entry.animation || entry.states) {
        entries.push(entry);
      }
    }
    (node.children || []).forEach((child, index) => visit(child, `${path}.${index}`));
  };

  (spec.sections || []).forEach((section, index) => visit(section, `s${index}`));

  return {
    entries,
    states,
    transitions,
    animations,
    reducedMotionHonored: spec.motion ? spec.motion.reducedMotionHonored : null,
    scrollBehavior: spec.motion ? spec.motion.scrollBehavior : null,
  };
}

// ---------------------------------------------------------------- main

async function main() {
  const args = parseArgs(process.argv);
  if (!args.contract || !args.spec || !args.out) {
    console.error('Wymagane: --contract <plik> --spec <plik> --out <layout.json> [--report <plik>]');
    process.exit(2);
  }

  const spec = JSON.parse(await readFile(args.spec, 'utf8'));
  if (spec.kind !== 'monteby-reference-spec') {
    console.error('To nie jest specyfikacja z extract-reference-spec.mjs (brak kind).');
    process.exit(2);
  }

  const kit = await Kit.fromContract(args.contract);
  const compiler = new Compiler(kit, spec);
  const sections = compiler.run();
  const result = await kit.write(args.out, sections);

  const report = {
    sections: spec.sections.length,
    nodes: result.nodes,
    kitNotes: result.notes,
    issues: compiler.report,
    mediaToReplace: compiler.mediaToReplace,
    motion: collectMotion(spec, compiler.loweredMotionPaths),
  };
  if (args.report && typeof args.report === 'string') {
    await writeFile(args.report, JSON.stringify(report, null, 2), 'utf8');
  }

  console.log(`Sekcje: ${report.sections} | węzły: ${report.nodes}`);
  console.log(`Media do podmiany: ${report.mediaToReplace.length} | kwestie: ${report.issues.length}`);
  if (report.motion.entries.length) {
    console.log(
      `Ruch do planu residualnego: ${report.motion.entries.length} węzłów ` +
        `(stany: ${report.motion.states}, przejścia: ${report.motion.transitions}, animacje: ${report.motion.animations})`
    );
    console.log('  Tylko ruch bez typed props trafia do residual-plan.json; bezpieczny hover lift i sticky są obniżane do żywego kontraktu.');
  }
  for (const issue of compiler.report.slice(0, 25)) {
    console.log(`  [${issue.target}] ${issue.path}: ${issue.issue}`);
  }
  if (args.report) console.log(`Raport: ${args.report}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
