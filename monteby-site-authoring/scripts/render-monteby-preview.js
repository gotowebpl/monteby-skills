#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  buildResolvedDesignProfile,
  effectiveTypographyValue,
} = require('./resolved-design-profile.js');

const GRID_COLUMNS = new Map([
  ['one', 'repeat(1,minmax(0,1fr))'],
  ['two', 'repeat(2,minmax(0,1fr))'],
  ['three', 'repeat(3,minmax(0,1fr))'],
  ['four', 'repeat(4,minmax(0,1fr))'],
  ['five', 'repeat(5, minmax(0, 1fr))'],
  ['six', 'repeat(6,minmax(0,1fr))'],
  ['sidebar-left-280', '280px minmax(0,1fr)'],
  ['sidebar-left-320', '320px minmax(0,1fr)'],
  ['sidebar-left-360', '360px minmax(0,1fr)'],
  ['sidebar-right-280', 'minmax(0,1fr) 280px'],
  ['sidebar-right-320', 'minmax(0,1fr) 320px'],
  ['sidebar-right-360', 'minmax(0,1fr) 360px'],
]);

const GRID_ROWS = new Map(GRID_COLUMNS);

const SHADOWS = new Map([
  ['shadow-sm', '0 1px 2px 0 rgb(0 0 0 / 0.08)'],
  ['shadow', '0 1px 3px 0 rgb(0 0 0 / 0.12), 0 1px 2px -1px rgb(0 0 0 / 0.12)'],
  ['shadow-md', '0 4px 6px -1px rgb(0 0 0 / 0.12), 0 2px 4px -2px rgb(0 0 0 / 0.12)'],
  ['shadow-lg', '0 10px 15px -3px rgb(0 0 0 / 0.14), 0 4px 6px -4px rgb(0 0 0 / 0.14)'],
  ['shadow-xl', '0 20px 25px -5px rgb(0 0 0 / 0.16), 0 8px 10px -6px rgb(0 0 0 / 0.16)'],
]);

const SYSTEM_FONT_STACKS = new Map([
  ['system-ui', 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'],
  ['ui-sans-serif', 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'],
  ['ui-rounded', 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'],
  ['sans-serif', 'sans-serif'],
  ['ui-serif', 'Georgia,"Times New Roman",serif'],
  ['serif', 'serif'],
  ['ui-monospace', '"SFMono-Regular",Consolas,"Liberation Mono",monospace'],
  ['monospace', 'monospace'],
  ['_system_Arial', 'Arial,Helvetica,sans-serif'],
  ['_system_Georgia', 'Georgia,serif'],
  ['_system_Helvetica', 'Helvetica,Arial,sans-serif'],
  ['_system_Times', '"Times New Roman",Times,serif'],
  ['_system_Courier', '"Courier New",Courier,monospace'],
  ['_system_Verdana', 'Verdana,Geneva,sans-serif'],
  ['_system_Trebuchet', '"Trebuchet MS",Helvetica,sans-serif'],
]);

const SUPPORTED_GOOGLE_FONT_TOKENS = new Set([
  'Inter', 'Roboto', 'Open_Sans', 'Noto_Sans', 'Montserrat', 'Lato', 'Poppins', 'Roboto_Condensed',
  'Source_Sans_3', 'Oswald', 'Raleway', 'Nunito', 'Ubuntu', 'Roboto_Mono', 'Nunito_Sans', 'Playfair_Display',
  'Rubik', 'Merriweather', 'PT_Sans', 'Kanit', 'Work_Sans', 'Noto_Sans_JP', 'Lora', 'Fira_Sans',
  'DM_Sans', 'Barlow', 'Manrope', 'Mulish', 'Quicksand', 'Heebo', 'Noto_Serif', 'IBM_Plex_Sans',
  'Libre_Franklin', 'Mukta', 'Inconsolata', 'Space_Grotesk', 'Titillium_Web', 'Karla', 'Cabin',
  'PT_Serif', 'Dosis', 'Arimo', 'Hind', 'Libre_Baskerville', 'Anton', 'Bitter', 'Abel', 'Josefin_Sans',
  'Exo_2', 'Noto_Sans_KR', 'Source_Code_Pro', 'Bebas_Neue', 'Signika', 'Archivo', 'Cairo',
  'Overpass', 'Cormorant_Garamond', 'Assistant', 'Catamaran', 'Varela_Round', 'Maven_Pro',
  'IBM_Plex_Mono', 'Outfit', 'Red_Hat_Display', 'Lexend', 'Figtree', 'Sora', 'Plus_Jakarta_Sans',
  'Sarabun', 'Noto_Sans_TC', 'Crimson_Text', 'Space_Mono', 'Comfortaa', 'Prompt', 'EB_Garamond',
  'Yanone_Kaffeesatz', 'Asap', 'Barlow_Condensed', 'Oxygen', 'Teko', 'Fjalla_One', 'Abril_Fatface',
  'Archivo_Narrow', 'Righteous', 'Dancing_Script', 'Pacifico', 'Satisfy', 'Lobster', 'Great_Vibes',
  'Permanent_Marker', 'Caveat', 'Indie_Flower', 'Shadows_Into_Light', 'Amatic_SC',
  'Press_Start_2P', 'Fira_Code', 'JetBrains_Mono', 'Source_Serif_4', 'Zilla_Slab',
  'Spectral', 'Chivo', 'Albert_Sans', 'Urbanist', 'Geist',
]);
const SUPPORTED_GOOGLE_FONT_BY_NAME = new Map(
  Array.from(SUPPORTED_GOOGLE_FONT_TOKENS, (token) => [token.replace(/_/g, ' ').toLowerCase(), token])
);

const NON_GOOGLE_FONT_NAMES = new Set([
  '-apple-system',
  'arial',
  'blinkmacsystemfont',
  'courier',
  'courier new',
  'cursive',
  'fantasy',
  'fangsong',
  'geneva',
  'georgia',
  'helvetica',
  'helvetica neue',
  'math',
  'monospace',
  'sans-serif',
  'segoe ui',
  'serif',
  'system-ui',
  'times',
  'times new roman',
  'trebuchet ms',
  'ui-monospace',
  'ui-rounded',
  'ui-sans-serif',
  'ui-serif',
  'verdana',
]);

const BUTTON_URL_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);
const BACKGROUND_MEDIA_URL_SCHEMES = new Set(['http', 'https']);
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const URL_SCHEME_PATTERN = /^([a-z][a-z\d+.-]*):/i;
const UNSAFE_CSS_PAYLOAD_PATTERN = /(?:expression|url)\s*\(|javascript\s*:|@\s*import\b|behavior\s*:/i;

function parseArgs(argv) {
  const options = {
    layout: '',
    out: '',
    title: 'Monteby Preview',
    fragmentOut: '',
    contract: '',
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--layout') {
      options.layout = path.resolve(requiredValue(argv, index += 1, arg));
    } else if (arg === '--out') {
      options.out = path.resolve(requiredValue(argv, index += 1, arg));
    } else if (arg === '--title') {
      options.title = requiredValue(argv, index += 1, arg);
    } else if (arg === '--fragment-out') {
      options.fragmentOut = path.resolve(requiredValue(argv, index += 1, arg));
    } else if (arg === '--contract') {
      options.contract = path.resolve(requiredValue(argv, index += 1, arg));
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!options.layout) {
    throw new Error('--layout is required');
  }
  if (!options.out) {
    throw new Error('--out is required');
  }

  return options;
}

function requiredValue(argv, index, arg) {
  const value = argv[index];
  if (!value || value.startsWith('--')) {
    throw new Error(`Missing value for ${arg}`);
  }
  return value;
}

function printHelp() {
  console.log(`Usage:
  render-monteby-preview.js --layout layout.json --out preview.html [--contract contract.json] [--fragment-out fragment.html] [--title "Monteby Preview"]

Renders a diagnostic static HTML preview from a Monteby node map. This is only for local screenshot/capture loops; WordPress/PHP remains the canonical frontend renderer.`);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function extractNodeMap(payload) {
  if (isNodeMap(payload)) {
    return payload;
  }

  for (const key of ['layout', 'nodeMap', 'nodes', 'builderJson']) {
    if (payload && typeof payload === 'object' && isNodeMap(payload[key])) {
      return payload[key];
    }
  }

  throw new Error('Could not find a Monteby node map in the layout payload.');
}

function isNodeMap(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) && value.ROOT && typeof value.ROOT === 'object');
}

function renderDocument(nodeMap, title, contract = null) {
  let renderNodeMap = nodeMap;
  let designProfileCss = '';
  let googleFontWeights = null;
  let publishedGoogleCatalog = null;
  const diagnostics = new Set();
  if (contract && typeof contract === 'object' && !Array.isArray(contract)) {
    const profile = buildResolvedDesignProfile(contract);
    const referenceValues = new Map();
    const declarations = new Map();
    const localFontFaces = [];
    const fontCatalog = contract.fontCatalog?.version === 1 && contract.fontCatalog && typeof contract.fontCatalog === 'object'
      ? contract.fontCatalog
      : null;
    const localChoices = Array.isArray(fontCatalog?.local?.choices)
      ? fontCatalog.local.choices.filter((choice) => choice && typeof choice.value === 'string')
      : [];
    const localFaces = fontCatalog?.local?.faces && typeof fontCatalog.local.faces === 'object'
      ? Object.values(fontCatalog.local.faces).flat().filter((face) => face && typeof face === 'object')
      : [];
    const systemCatalog = fontCatalog?.system && typeof fontCatalog.system === 'object' ? fontCatalog.system : {};
    const googleCatalog = fontCatalog?.google && typeof fontCatalog.google === 'object' ? fontCatalog.google : {};
    publishedGoogleCatalog = googleCatalog;
    googleFontWeights = new Map();
    const typographyFields = new Map([
      ['fontFamily', 'font-family'],
      ['fontSize', 'font-size'],
      ['fontWeight', 'font-weight'],
      ['lineHeight', 'line-height'],
      ['letterSpacing', 'letter-spacing'],
      ['textTransform', 'text-transform'],
      ['color', 'color'],
    ]);
    const publish = (reference, value, kind = '') => {
      const match = /^var\((--(?:gcb-(?:color|font|typo)-|monteby-token-)[a-z0-9_-]+)\)$/iu.exec(String(reference || '').trim());
      let safeValue = cssValue(value);
      if (kind === 'font') {
        const systemValue = typeof systemCatalog[value] === 'string' ? systemCatalog[value] : value;
        safeValue = cssFontFamilyValue(systemValue) || (/^var\(--gcb-font-[a-z0-9_-]+\)$/iu.test(String(value || '').trim()) ? String(value).trim() : '');
      }
      if (kind === 'color') safeValue = cssColorValue(value);
      if (match && safeValue) {
        declarations.set(match[1], safeValue);
        referenceValues.set(`var(${match[1]})`, safeValue);
      }
    };

    for (const [key, token] of Object.entries(profile.tokens || {})) {
      const kind = key.startsWith('fonts.') ? 'font' : key.startsWith('colors.') ? 'color' : '';
      publish(token.reference, token.value, kind);
      const publishedToken = contract?.designTokens?.tokens?.[key];
      if (publishedToken && typeof publishedToken === 'object') {
        publish(publishedToken.reference || (publishedToken.cssVariable ? `var(${publishedToken.cssVariable})` : ''), token.value, kind);
      }
    }
    for (const [presetId, preset] of Object.entries(profile.typographyPresets || {})) {
      for (const [field, suffix] of typographyFields) {
        publish(`var(--gcb-typo-${presetId}-${suffix})`, preset[field], field === 'fontFamily' ? 'font' : field === 'color' ? 'color' : '');
      }
    }
    publish('var(--monteby-token-layout-content-width)', profile.layout?.contentWidth);

    const validatePublishedReference = (value) => {
      let reference = String(value || '').trim();
      const origin = reference;
      const seen = new Set();
      while (/^var\(--[a-z0-9_-]+\)$/iu.test(reference)) {
        if (seen.has(reference)) {
          diagnostics.add(`cyclic-design-reference:${origin}`);
          return;
        }
        seen.add(reference);
        if (!referenceValues.has(reference)) {
          diagnostics.add(`unresolved-design-reference:${reference}`);
          return;
        }
        reference = String(referenceValues.get(reference) || '').trim();
      }
    };
    const usedLocalFamilies = new Set();
    const resolveFontReference = (value) => {
      let resolved = String(value || '').trim();
      const seen = new Set();
      while (referenceValues.has(resolved) && !seen.has(resolved)) {
        seen.add(resolved);
        resolved = referenceValues.get(resolved);
      }
      if (/^var\(--[a-z0-9_-]+\)$/iu.test(String(resolved || '').trim())) return value;
      const safeStack = cssFontFamilyValue(resolved);
      const primary = cssFontFamilyValue(resolved, true);
      const localChoice = localChoices.find((choice) => {
        const choicePrimary = cssFontFamilyValue(choice.value, true);
        return choice.value.trim().toLowerCase() === resolved.toLowerCase() || choicePrimary.toLowerCase() === primary.toLowerCase();
      });
      if (localChoice) {
        const matchingFaces = localFaces.filter((face) => cssFontFamilyValue(String(face['font-family'] || ''), true).toLowerCase() === primary.toLowerCase());
        if (matchingFaces.length === 0) diagnostics.add(`unresolved-local-font-face:${localChoice.value.trim()}`);
        else usedLocalFamilies.add(primary.toLowerCase());
      } else {
        const providerKey = primary.replace(/^"|"$/gu, '').replace(/\\(["'\\])/gu, '$1').toLowerCase();
        const googleEntry = googleCatalog[providerKey];
        if (googleEntry && typeof googleEntry === 'object' && typeof googleEntry.family === 'string') {
          const token = googleFontToken(googleEntry.family, googleCatalog);
          const parts = typeof googleEntry.weights === 'string' ? googleEntry.weights.split(';') : [];
          let previousMaximum = 0;
          const weightsAreValid = parts.length > 0 && parts.length <= 12 && parts.every((part) => {
            const match = /^([1-9][0-9]{0,3})(?:\.\.([1-9][0-9]{0,3}))?$/u.exec(part);
            const minimum = match ? Number(match[1]) : 0;
            const maximum = match ? Number(match[2] || match[1]) : 0;
            const valid = Boolean(match) && minimum <= 1000 && maximum <= 1000 && minimum <= maximum && minimum > previousMaximum;
            previousMaximum = maximum;
            return valid;
          });
          const weights = weightsAreValid ? parts.join(';') : '';
          if (token && weights) googleFontWeights.set(token, weights);
          else if (seen.size > 0) diagnostics.add(`unresolved-font-provider:${String(value).trim()}`);
        } else if (seen.size > 0 && !NON_GOOGLE_FONT_NAMES.has(providerKey) && !SYSTEM_FONT_STACKS.has(resolved)) {
          diagnostics.add(`unresolved-font-provider:${String(value).trim()}`);
        }
      }
      return cssFontFamilyValue(resolved) ? resolved : value;
    };
    renderNodeMap = Object.fromEntries(Object.entries(nodeMap).map(([nodeId, node]) => {
      if (!node || typeof node !== 'object' || !node.props || typeof node.props !== 'object') return [nodeId, node];
      let props = { ...node.props };
      const presetId = typeof props.typographyPreset === 'string' ? props.typographyPreset.trim() : '';
      if (presetId && !profile.typographyPresets?.[presetId]) {
        diagnostics.add(`unresolved-typography-preset:${presetId}`);
      }
      if (presetId && profile.typographyPresets?.[presetId]) {
        for (const field of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform']) {
          if (props[field] === undefined || props[field] === null || props[field] === '') {
            const value = effectiveTypographyValue(props, profile, field);
            if (value) props[field] = value;
          }
        }
        if ((props.textColor === undefined || props.textColor === null || props.textColor === '')
          && (props.color === undefined || props.color === null || props.color === '')) {
          const value = effectiveTypographyValue(props, profile, 'color');
          if (value) props.textColor = value;
        }
      }
      for (const [prop, value] of Object.entries(props)) {
        if (typeof value === 'string') validatePublishedReference(value);
        if (typeof value === 'string' && (prop === 'fontFamily' || prop.endsWith('FontFamily'))) {
          props[prop] = resolveFontReference(value);
        } else if (Array.isArray(value)) {
          props[prop] = value.map((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
            const resolvedItem = { ...item };
            for (const [itemProp, itemValue] of Object.entries(resolvedItem)) {
              if (typeof itemValue === 'string') validatePublishedReference(itemValue);
              if (typeof itemValue === 'string' && (itemProp === 'fontFamily' || itemProp.endsWith('FontFamily'))) {
                resolvedItem[itemProp] = resolveFontReference(itemValue);
              }
            }
            return resolvedItem;
          });
        }
      }
      return [nodeId, { ...node, props }];
    }));
    const faceProperties = new Set(['font-style', 'font-weight', 'font-display', 'ascent-override', 'descent-override', 'font-stretch', 'font-variant', 'font-feature-settings', 'font-variation-settings', 'line-gap-override', 'size-adjust', 'unicode-range']);
    const emittedLocalFamilies = new Set();
    for (const face of localFaces) {
      const family = String(face['font-family'] || '').trim();
      const primaryFamily = cssFontFamilyValue(family, true);
      if (!usedLocalFamilies.has(primaryFamily.toLowerCase())) continue;
      const safeFamily = primaryFamily;
      const sources = Array.isArray(face.src) ? face.src.map((source) => safeUrlValue(source, BACKGROUND_MEDIA_URL_SCHEMES)).filter((source) => {
        if (!source || !/^https?:\/\//iu.test(source) || hasUnsafeCssSyntax(source) || /["']/u.test(source)) return false;
        try {
          const url = new URL(source);
          return !url.username && !url.password;
        } catch {
          return false;
        }
      }) : [];
      if (!safeFamily || sources.length === 0) continue;
      const descriptors = [`font-family:${safeFamily}`, `src:${sources.map((source) => `url("${source}")`).join(',')}`];
      for (const property of faceProperties) {
        const value = cssValue(face[property]);
        if (value) descriptors.push(`${property}:${value}`);
      }
      localFontFaces.push(`@font-face{${descriptors.join(';')}}`);
      emittedLocalFamilies.add(primaryFamily.toLowerCase());
    }
    for (const family of usedLocalFamilies) {
      if (!emittedLocalFamilies.has(family)) diagnostics.add(`unresolved-local-font-face:${family}`);
    }
    if (declarations.size > 0) designProfileCss = `:root{${Array.from(declarations, ([name, value]) => `${name}:${value}`).join(';')}}`;
    designProfileCss += localFontFaces.join('');
  } else {
    for (const node of Object.values(nodeMap)) {
      const props = node?.props && typeof node.props === 'object' ? node.props : {};
      if (typeof props.typographyPreset === 'string' && props.typographyPreset.trim()) {
        diagnostics.add(`design-contract-required:typographyPreset:${props.typographyPreset.trim()}`);
      }
      for (const value of Object.values(props)) {
        if (typeof value === 'string' && /^var\(--(?:gcb-|monteby-token-)/iu.test(value.trim())) {
          diagnostics.add(`design-contract-required:${value.trim()}`);
        } else if (Array.isArray(value)) {
          for (const item of value) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            for (const itemValue of Object.values(item)) {
              if (typeof itemValue === 'string' && /^var\(--(?:gcb-|monteby-token-)/iu.test(itemValue.trim())) {
                diagnostics.add(`design-contract-required:${itemValue.trim()}`);
              }
            }
          }
        }
      }
    }
  }

  const fragment = renderChildren(renderNodeMap, 'ROOT', diagnostics);
  return {
    fragment,
    diagnostics: Array.from(diagnostics).sort(),
    html: [
      '<!doctype html>',
      '<html>',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      `<title>${escapeHtml(title)}</title>`,
      googleFontLinks(renderNodeMap, googleFontWeights, publishedGoogleCatalog),
      `<style>${designProfileCss}${baseCss()}</style>`,
      '</head>',
      '<body>',
      '<div class="monteby-preview">',
      fragment,
      '</div>',
      '<script>(function(){document.querySelectorAll("[data-gotoweb-tabs]").forEach(function(root){if(root.dataset.montebyPreviewReady==="true"){return;}root.dataset.montebyPreviewReady="true";var buttons=Array.prototype.slice.call(root.querySelectorAll("[data-tab-index]"));var panels=Array.prototype.slice.call(root.querySelectorAll("[data-tab-panel]"));var tabList=root.querySelector("[role=tablist]");var desktopOrientation=tabList?(tabList.getAttribute("aria-orientation")||"horizontal"):"horizontal";var mobileLayout=function(){return root.getAttribute("data-mobile-tab-layout")||"";};var mobileQuery=typeof window.matchMedia==="function"?window.matchMedia("(max-width: 767px)"):null;var currentOrientation=function(){var layout=mobileLayout();if(mobileQuery&&mobileQuery.matches){if(layout==="stack"){return "vertical";}if(layout==="scroll"||layout==="wrap"){return "horizontal";}}return desktopOrientation;};var scrollActiveIntoView=function(){if(!(mobileQuery&&mobileQuery.matches&&mobileLayout()==="scroll")){return;}var activeButton=null;buttons.some(function(button){if(button.getAttribute("aria-selected")==="true"){activeButton=button;return true;}return false;});if(activeButton&&typeof activeButton.scrollIntoView==="function"){activeButton.scrollIntoView({block:"nearest",inline:"nearest"});}};var syncOrientation=function(){if(tabList){tabList.setAttribute("aria-orientation",currentOrientation());}if(typeof window.requestAnimationFrame==="function"){window.requestAnimationFrame(scrollActiveIntoView);}else{scrollActiveIntoView();}};var activate=function(index,moveFocus){buttons.forEach(function(button,buttonIndex){var active=buttonIndex===index;button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1;if(panels[buttonIndex]){panels[buttonIndex].hidden=!active;}});if(moveFocus&&buttons[index]){buttons[index].focus({preventScroll:true});buttons[index].scrollIntoView({block:"nearest",inline:"nearest"});}};buttons.forEach(function(button,index){button.addEventListener("click",function(){activate(index,true);});button.addEventListener("keydown",function(event){var orientation=currentOrientation();var forward=orientation==="vertical"?"ArrowDown":"ArrowRight";var backward=orientation==="vertical"?"ArrowUp":"ArrowLeft";var next=-1;if(event.key==="Home"){next=0;}else if(event.key==="End"){next=buttons.length-1;}else if(event.key===forward){next=(index+1)%buttons.length;}else if(event.key===backward){next=(index-1+buttons.length)%buttons.length;}if(next<0){return;}event.preventDefault();activate(next,true);});});syncOrientation();if(mobileQuery){if(typeof mobileQuery.addEventListener==="function"){mobileQuery.addEventListener("change",syncOrientation);}else if(typeof mobileQuery.addListener==="function"){mobileQuery.addListener(syncOrientation);}}});})();</script>',
      '</body>',
      '</html>',
    ].join(''),
  };
}

function googleFontLinks(nodeMap, allowedFontWeights = null, publishedCatalog = null) {
  const fontTokens = new Set();
  let usesMaterialSymbols = false;
  const contractFonts = allowedFontWeights instanceof Map || publishedCatalog !== null;

  for (const node of Object.values(nodeMap)) {
    const props = node?.props && typeof node.props === 'object' ? node.props : {};
    if (!contractFonts) {
      const fontToken = googleFontToken(typeof props.fontFamily === 'string' ? props.fontFamily.trim() : '');
      if (fontToken) fontTokens.add(fontToken);
    } else {
      for (const [prop, value] of Object.entries(props)) {
        if (typeof value === 'string' && (prop === 'fontFamily' || prop.endsWith('FontFamily'))) {
          const fontToken = googleFontToken(value.trim(), publishedCatalog);
          if (fontToken && allowedFontWeights?.has(fontToken)) fontTokens.add(fontToken);
        } else if (Array.isArray(value)) {
          for (const item of value) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            for (const [itemProp, itemValue] of Object.entries(item)) {
              if (typeof itemValue !== 'string' || (itemProp !== 'fontFamily' && !itemProp.endsWith('FontFamily'))) continue;
              const fontToken = googleFontToken(itemValue.trim(), publishedCatalog);
              if (fontToken && allowedFontWeights?.has(fontToken)) fontTokens.add(fontToken);
            }
          }
        }
      }
    }

    if (nodeType(node) === 'StatsGrid' && Array.isArray(node?.props?.items)) {
      usesMaterialSymbols = usesMaterialSymbols || node.props.items.some((item) => /^[a-z0-9_]+$/i.test(String(item?.icon || '').trim()));
    }
    if (nodeType(node) === 'Navbar' && node?.props?.mobileMenuBehavior === 'drawer') {
      usesMaterialSymbols = usesMaterialSymbols || safeMaterialIcon(node?.props?.menuButtonIcon || 'menu') !== '';
    }
    if (nodeType(node) === 'FormBlock') {
      usesMaterialSymbols = usesMaterialSymbols || safeMaterialIcon(node?.props?.submitIcon) !== '';
    }
    if (nodeType(node) === 'IconBlock') {
      usesMaterialSymbols = usesMaterialSymbols || safeMaterialIcon(node?.props?.icon ?? 'check_circle') !== '';
    }
  }

  if (fontTokens.size === 0 && !usesMaterialSymbols) {
    return '';
  }

  const links = [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  ];
  if (fontTokens.size > 0) {
    const familyQuery = Array.from(fontTokens)
      .sort((left, right) => left.localeCompare(right))
      .map((fontToken) => `family=${encodeURIComponent(fontToken.replace(/_/g, ' ')).replace(/%20/g, '+')}:wght@${allowedFontWeights?.get(fontToken) || '100;200;300;400;500;600;700;800;900'}`)
      .join('&');
    links.push(`<link rel="stylesheet" href="${escapeAttr(`https://fonts.googleapis.com/css2?${familyQuery}&display=swap`)}">`);
  }
  if (usesMaterialSymbols) {
    links.push(`<link rel="stylesheet" href="${escapeAttr('https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,500,0,0&display=block')}">`);
  }
  return links.join('');
}

function googleFontToken(value, publishedCatalog = null) {
  if (typeof value !== 'string' || SYSTEM_FONT_STACKS.has(value.trim())) {
    return '';
  }

  const primaryFamily = cssFontFamilyValue(value, true);
  if (!primaryFamily) {
    return '';
  }
  const primary = primaryFamily.replace(/^"|"$/gu, '').replace(/\\(["'\\])/gu, '$1').toLowerCase();
  const published = publishedCatalog && typeof publishedCatalog === 'object' ? publishedCatalog[primary] : null;
  if (published && typeof published.family === 'string' && published.family.trim().toLowerCase() === primary
    && /^[A-Za-z0-9][A-Za-z0-9 .'-]{0,95}$/u.test(published.family.trim())) {
    return published.family.trim().replace(/ /g, '_');
  }
  return SUPPORTED_GOOGLE_FONT_BY_NAME.get(primary) || '';
}

const HOST_RENDERED_COMPONENTS = new Set([
  'QueryLoop',
  'FilterBar',
  'SearchControl',
  'SortControl',
  'ActiveFilters',
  'WPBridge',
]);

function isHostRenderedComponent(type) {
  return HOST_RENDERED_COMPONENTS.has(type) || (typeof type === 'string' && type.startsWith('WooCommerceProduct'));
}

function renderHostRenderedPlaceholder(type, props, diagnosticAttrs = '') {
  const details = [];
  if (typeof props.queryId === 'string' && props.queryId.trim()) details.push(`queryId=${props.queryId.trim()}`);
  if (typeof props.postType === 'string' && props.postType.trim()) details.push(`postType=${props.postType.trim()}`);
  if (typeof props.shortcode === 'string' && props.shortcode.trim()) details.push(`shortcode=${props.shortcode.trim()}`);
  const summary = details.length > 0 ? `${type} (${details.join(', ')})` : type;
  const style = [
    'display:block',
    'padding:16px',
    'border:1px dashed #94a3b8',
    'border-radius:8px',
    'background:#f8fafc',
    'color:#334155',
    'font-size:13px',
    'line-height:1.4',
  ].join(';');
  return `<div data-monteby-host-widget="${escapeAttr(type)}"${diagnosticAttrs} class="monteby-preview-host-widget" style="${style}">Host-rendered widget: ${escapeHtml(summary)} (requires WordPress/PHP preview)</div>`;
}

function renderChildren(nodeMap, parentId, diagnostics = null) {
  const parent = nodeMap[parentId];
  const childIds = Array.isArray(parent?.nodes) ? parent.nodes : [];
  return childIds.map((childId) => renderNode(nodeMap, childId, diagnostics)).join('');
}

function renderNode(nodeMap, nodeId, diagnostics = null) {
  const node = nodeMap[nodeId];
  if (!node || typeof node !== 'object') {
    return '';
  }

  const type = nodeType(node);
  const props = node.props && typeof node.props === 'object' ? node.props : {};
  const diagnosticAttrs = ` data-monteby-node-id="${escapeAttr(nodeId)}"`;
  if (isHostRenderedComponent(type)) {
    if (diagnostics) diagnostics.add(`host-rendered-component:${type}`);
    return renderHostRenderedPlaceholder(type, props, diagnosticAttrs);
  }
  if (type === 'Section') {
    return renderSection(nodeMap, nodeId, props, diagnostics);
  }
  if (type === 'Container') {
    const tag = safeContainerTag(props.tag);
    const href = tag === 'a' ? (safeUrlValue(props.href, BUTTON_URL_SCHEMES) || '#') : '';
    const allowedTargets = new Set(['_blank', '_self', '_parent', '_top']);
    const target = tag === 'a' && allowedTargets.has(props.target) ? props.target : '';
    const rawRel = tag === 'a' && typeof props.rel === 'string' ? props.rel.trim() : '';
    const relTokens = rawRel ? rawRel.split(/\s+/).filter((token) => /^[a-z0-9-]+$/i.test(token)) : [];
    if (target === '_blank') {
      if (!relTokens.some((token) => token.toLowerCase() === 'noopener')) relTokens.push('noopener');
      if (!relTokens.some((token) => token.toLowerCase() === 'noreferrer')) relTokens.push('noreferrer');
    }
    const targetAttr = target ? ` target="${escapeAttr(target)}"` : '';
    const relAttr = relTokens.length > 0 ? ` rel="${escapeAttr(relTokens.join(' '))}"` : '';
    return renderElement(
      tag,
      props,
      renderChildren(nodeMap, nodeId, diagnostics),
      `${href ? ` href="${escapeAttr(href)}"` : ''}${targetAttr}${relAttr}${diagnosticAttrs}`,
      true,
    );
  }
  if (type === 'Heading') {
    const tag = safeHeadingTag(props.tag);
    return renderElement(tag, props, escapeHtml(textProp(props)), diagnosticAttrs);
  }
  if (type === 'MultilineHeading') {
    return renderMultilineHeading(props, diagnosticAttrs);
  }
  if (type === 'Text') {
    const tag = props.display === 'inline-block' || props.display === 'inline-flex' ? 'span' : 'p';
    return renderElement(tag, props, escapeHtml(textProp(props)), diagnosticAttrs);
  }
  if (type === 'ButtonBlock' || type === 'Button') {
    return renderButton(props, diagnosticAttrs);
  }
  if (type === 'ImageBlock' || type === 'Image') {
    return renderImage(props, diagnosticAttrs);
  }
  if (type === 'IconBlock') {
    const icon = safeMaterialIcon(props.icon ?? 'check_circle');
    if (!icon || props.svg) return '';
    const measuredSize = Number(props.size ?? 24);
    const size = Number.isFinite(measuredSize) ? Math.max(8, Math.min(256, measuredSize)) : 24;
    const color = cssColorValue(props.color) || '#3b82f6';
    const label = safeTextValue(props.iconLabel);
    const accessibility = props.iconRole === 'meaningful' && label && label.length <= 120
      ? `role="img" aria-label="${escapeAttr(label)}"`
      : 'aria-hidden="true"';
    const display = props.iconDisplay === undefined
      ? 'inline-flex'
      : ['inline-flex', 'inline-block', 'block', 'flex'].includes(props.iconDisplay) ? props.iconDisplay : '';
    const smoothing = ['auto', 'antialiased'].includes(props.iconSmoothing)
      ? `;-webkit-font-smoothing:${props.iconSmoothing}` : '';
    return renderElement('span', { ...props, display }, `<span class="material-symbols-rounded" ${accessibility} style="font-size:${size}px;line-height:1;color:${escapeAttr(color)};flex-shrink:0${smoothing}">${escapeHtml(icon)}</span>`, diagnosticAttrs);
  }
  if (type === 'Divider') {
    return renderDivider(props, diagnosticAttrs);
  }
  if (type === 'StatsGrid') {
    return renderStatsGrid(props, diagnosticAttrs);
  }
  if (type === 'Navbar') {
    return renderNavbar(props, diagnosticAttrs);
  }
  if (type === 'FormBlock') {
    return renderFormBlock(props, diagnosticAttrs);
  }
  if (type === 'TabsBlock' || type === 'Tabs') {
    return renderTabsBlock(nodeId, props, diagnosticAttrs, nodeMap);
  }
  if (type === 'Accordion' || type === 'AccordionBlock' || type === 'ToggleBlock') {
    return renderAccordion(nodeMap, nodeId, props, diagnosticAttrs, diagnostics);
  }
  if (type === 'AccordionItem') {
    return renderChildren(nodeMap, nodeId, diagnostics);
  }
  if (type === 'AuthorBox') {
    return renderAuthorBox(nodeId, props, diagnosticAttrs);
  }
  if (type === 'PostInfo') {
    return renderPostInfo(props, diagnosticAttrs);
  }
  if (type === 'QuickAnswer') {
    return renderQuickAnswer(nodeId, props, diagnosticAttrs);
  }
  if (type === 'Sources') {
    return renderSources(nodeId, props, diagnosticAttrs);
  }

  return renderElement('div', props, renderChildren(nodeMap, nodeId, diagnostics));
}

function nodeType(node) {
  return node?.type?.resolvedName || node?.type || '';
}

function renderSection(nodeMap, nodeId, props, diagnostics = null) {
  const tag = safeSectionTag(props.tag);
  const outerProps = { ...props };
  delete outerProps.innerMaxWidth;
  delete outerProps.innerPaddingX;
  delete outerProps.innerPaddingXTablet;
  delete outerProps.innerPaddingXMobile;
  delete outerProps.tag;
  const innerPadding = cssValue(props.innerPaddingX) || '0px';
  const innerPaddingTablet = cssValue(props.innerPaddingXTablet) || innerPadding;
  const innerPaddingMobile = cssValue(props.innerPaddingXMobile) || innerPaddingTablet;
  const innerStyles = [
    styleDeclaration('box-sizing', 'border-box'),
    styleDeclaration('max-width', cssValue(props.innerMaxWidth)),
    styleDeclaration('margin-left', 'auto'),
    styleDeclaration('margin-right', 'auto'),
    styleDeclaration('padding-left', 'var(--monteby-section-inner-padding-x)'),
    styleDeclaration('padding-right', 'var(--monteby-section-inner-padding-x)'),
    styleDeclaration('--monteby-section-inner-padding-x', innerPadding),
    styleDeclaration('--monteby-section-inner-padding-x-tablet', innerPaddingTablet),
    styleDeclaration('--monteby-section-inner-padding-x-mobile', innerPaddingMobile),
  ].filter(Boolean);
  const linkHref = safeUrlValue(props.linkUrl, BUTTON_URL_SCHEMES) || safeUrlValue(props.href, BUTTON_URL_SCHEMES);
  const linkTargetAttr = props.linkTarget === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
  const innerContent = renderChildren(nodeMap, nodeId, diagnostics);
  const innerBody = linkHref
    ? `<a class="monteby-preview-section__link" href="${escapeAttr(linkHref)}"${linkTargetAttr} style="display:block;color:inherit;text-decoration:none">${innerContent}</a>`
    : innerContent;
  const children = `<div class="monteby-preview-section__inner" style="${innerStyles.join(';')}">${innerBody}</div>`;

  return renderElement(
    tag,
    outerProps,
    children,
    ` data-monteby-node-id="${escapeAttr(nodeId)}"`,
    true
  );
}

function renderButton(props, diagnosticAttrs = '') {
  const rawHref = typeof props.url === 'string' && props.url ? props.url : typeof props.href === 'string' && props.href ? props.href : '#';
  const href = safeUrlValue(rawHref, BUTTON_URL_SCHEMES) || '#';
  const attrs = `${diagnosticAttrs} href="${escapeAttr(href)}"`;
  return renderElement('a', { ...props, borderWidth: cssValue(props.borderWidth) || '0px' }, escapeHtml(props.label || props.text || 'Button'), attrs);
}

function renderImage(props, diagnosticAttrs = '') {
  const src = safeUrlValue(props.src || props.url || props.image || '', BACKGROUND_MEDIA_URL_SCHEMES);
  if (!src) {
    return '';
  }

  const style = styleFromProps({
    width: props.width || props.maxWidth || '100%',
    maxWidth: props.maxWidth,
    height: props.height || props.imageHeight || 'auto',
    objectFit: props.objectFit,
    objectPosition: props.objectPosition,
    borderRadius: props.borderRadius,
  });
  return `<img src="${escapeAttr(src)}" alt="${escapeAttr(props.alt || '')}" style="${escapeAttr(style)}"${diagnosticAttrs}>`;
}

function renderAuthorBox(nodeId, props, diagnosticAttrs = '') {
  const identifier = safeIdentifier(nodeId) || 'monteby-author-box';
  const nameId = `${identifier}-name`;
  const name = safeTextValue(props.name);
  const role = safeTextValue(props.role);
  const biography = typeof props.biography === 'string' ? props.biography.trim() : '';
  const image = safeExpertImageSource(props.image);
  const profile = safeExpertHref(props.profileUrl);
  const expertise = Array.isArray(props.expertise)
    ? props.expertise.map((item) => safeTextValue(item?.label)).filter(Boolean)
    : [];
  const profiles = Array.isArray(props.sameAs)
    ? props.sameAs.map((item) => ({
      label: safeTextValue(item?.label),
      url: safeExpertHref(item?.url, true),
    })).filter((item) => item.label && item.url)
    : [];
  const layout = props.layout === 'column' ? 'column' : 'row';
  const styles = [
    styleDeclaration('display', 'flex'),
    styleDeclaration('flex-direction', layout),
    styleDeclaration('align-items', layout === 'column' ? 'flex-start' : 'center'),
    styleDeclaration('gap', cssValue(props.gap) || '20px'),
    styleDeclaration('padding', cssValue(props.padding) || '24px'),
    styleDeclaration('border', `1px solid ${cssColorValue(props.borderColor) || '#e2e8f0'}`),
    styleDeclaration('border-radius', cssValue(props.borderRadius) || '12px'),
    styleDeclaration('background-color', cssColorValue(props.backgroundColor) || '#ffffff'),
  ].filter(Boolean).join(';');
  const nameMarkup = `<strong id="${escapeAttr(nameId)}" style="color:${escapeAttr(cssColorValue(props.nameColor) || '#0f172a')}">${escapeHtml(name)}</strong>`;
  const expertiseMarkup = expertise.length > 0
    ? `<ul>${expertise.map((label) => `<li>${escapeHtml(label)}</li>`).join('')}</ul>`
    : '';
  const profilesMarkup = profiles.length > 0
    ? `<div>${profiles.map((item) => `<a href="${escapeAttr(item.url)}" rel="me noopener">${escapeHtml(item.label)}</a>`).join(' ')}</div>`
    : '';

  return [
    `<aside class="monteby-author-box" aria-labelledby="${escapeAttr(nameId)}" style="${escapeAttr(styles)}"${diagnosticAttrs}>`,
    image ? `<img src="${escapeAttr(image)}" alt="${escapeAttr(props.imageAlt || '')}" style="width:${escapeAttr(cssValue(props.imageSize) || '96px')};height:${escapeAttr(cssValue(props.imageSize) || '96px')};object-fit:cover;border-radius:9999px">` : '',
    '<div>',
    profile ? `<a href="${escapeAttr(profile)}" rel="author">${nameMarkup}</a>` : nameMarkup,
    role ? `<span style="display:block;color:${escapeAttr(cssColorValue(props.roleColor) || '#475569')}">${escapeHtml(role)}</span>` : '',
    biography ? `<p style="color:${escapeAttr(cssColorValue(props.biographyColor) || '#334155')}">${escapeHtml(biography)}</p>` : '',
    expertiseMarkup,
    profilesMarkup,
    '</div>',
    '</aside>',
  ].join('');
}

function renderPostInfo(props, diagnosticAttrs = '') {
  const entries = [];
  for (const [dateProp, labelProp] of [
    ['publishedDate', 'publishedLabel'],
    ['modifiedDate', 'modifiedLabel'],
    ['verifiedDate', 'verifiedLabel'],
  ]) {
    const date = normalizeExpertDate(props[dateProp]);
    if (date) {
      const label = safeTextValue(props[labelProp]);
      entries.push(`<span>${label ? `${escapeHtml(label)} ` : ''}<time datetime="${date}">${date}</time></span>`);
    }
  }
  for (const [nameProp, urlProp, labelProp, relation] of [
    ['authorName', 'authorUrl', 'authorLabel', 'author'],
    ['reviewerName', 'reviewerUrl', 'reviewerLabel', ''],
  ]) {
    const name = safeTextValue(props[nameProp]);
    if (!name) {
      continue;
    }
    const label = safeTextValue(props[labelProp]);
    entries.push(`<span>${label ? `${escapeHtml(label)} ` : ''}${renderExpertLink(name, props[urlProp], relation)}</span>`);
  }
  const readingTime = safeTextValue(props.readingTime);
  if (readingTime) {
    entries.push(`<span>${escapeHtml(readingTime)}</span>`);
  }
  const category = safeTextValue(props.category);
  if (category) {
    entries.push(`<span>${renderExpertLink(category, props.categoryUrl)}</span>`);
  }
  const tags = Array.isArray(props.tags)
    ? props.tags.map((tag) => ({ label: safeTextValue(tag?.label), url: tag?.url })).filter((tag) => tag.label)
    : [];
  if (tags.length > 0) {
    const tagsLabel = safeTextValue(props.tagsLabel);
    entries.push(`<span>${tagsLabel ? `${escapeHtml(tagsLabel)} ` : ''}${tags.map((tag) => renderExpertLink(tag.label, tag.url)).join(' ')}</span>`);
  }
  const styles = [
    styleDeclaration('display', 'flex'),
    styleDeclaration('flex-direction', props.layout === 'column' ? 'column' : 'row'),
    styleDeclaration('flex-wrap', 'wrap'),
    styleDeclaration('gap', cssValue(props.gap) || '12px'),
    styleDeclaration('color', cssColorValue(props.textColor) || '#334155'),
    styleDeclaration('font-size', cssValue(props.fontSize) || '14px'),
  ].filter(Boolean).join(';');
  return `<div class="monteby-post-info" style="${escapeAttr(styles)}"${diagnosticAttrs}>${entries.join('')}</div>`;
}

function renderQuickAnswer(nodeId, props, diagnosticAttrs = '') {
  const identifier = safeIdentifier(nodeId) || 'monteby-quick-answer';
  const headingId = `${identifier}-question`;
  const heading = safeExpertHeadingTag(props.headingLevel);
  const label = safeTextValue(props.label);
  const question = typeof props.question === 'string' ? props.question.trim() : '';
  const answer = typeof props.answer === 'string' ? props.answer.trim() : '';
  const sourceLabel = safeTextValue(props.sourceLabel);
  const styles = [
    styleDeclaration('display', 'grid'),
    styleDeclaration('gap', cssValue(props.gap) || '8px'),
    styleDeclaration('padding', cssValue(props.padding) || '24px'),
    styleDeclaration('border', `1px solid ${cssColorValue(props.borderColor) || '#e2e8f0'}`),
    styleDeclaration('border-left', `4px solid ${cssColorValue(props.accentColor) || '#2563eb'}`),
    styleDeclaration('border-radius', cssValue(props.borderRadius) || '12px'),
    styleDeclaration('background-color', cssColorValue(props.backgroundColor) || '#f8fafc'),
  ].filter(Boolean).join(';');
  return [
    `<aside class="monteby-quick-answer" aria-labelledby="${escapeAttr(headingId)}" style="${escapeAttr(styles)}"${diagnosticAttrs}>`,
    label ? `<span>${escapeHtml(label)}</span>` : '',
    `<${heading} id="${escapeAttr(headingId)}">${escapeHtml(question)}</${heading}>`,
    `<p>${escapeHtml(answer)}</p>`,
    sourceLabel ? renderExpertLink(sourceLabel, props.sourceUrl, 'cite') : '',
    '</aside>',
  ].join('');
}

function renderSources(nodeId, props, diagnosticAttrs = '') {
  const identifier = safeIdentifier(nodeId) || 'monteby-sources';
  const headingId = `${identifier}-title`;
  const heading = safeExpertHeadingTag(props.headingLevel);
  const title = safeTextValue(props.title);
  const items = Array.isArray(props.items) ? props.items : [];
  const listTag = props.listStyle === 'unordered' ? 'ul' : 'ol';
  const renderedItems = items.map((item) => {
    const itemTitle = safeTextValue(item?.title);
    if (!itemTitle) {
      return '';
    }
    const publisher = safeTextValue(item?.publisher);
    const accessedAt = normalizeExpertDate(item?.accessedAt);
    const accessedLabel = safeTextValue(props.accessedLabel);
    const source = renderExpertLink(itemTitle, item?.url, 'cite', props.openInNewTab === true);
    const primary = item?.primary === true && safeTextValue(props.primaryLabel)
      ? `<span>${escapeHtml(safeTextValue(props.primaryLabel))}</span>`
      : '';
    const metadata = publisher || accessedAt
      ? `<small>${escapeHtml(publisher)}${publisher && accessedAt ? ' · ' : ''}${accessedAt ? `${accessedLabel ? `${escapeHtml(accessedLabel)} ` : ''}<time datetime="${accessedAt}">${accessedAt}</time>` : ''}</small>`
      : '';
    return `<li><cite>${source}</cite>${primary}${metadata}</li>`;
  }).filter(Boolean).join('');
  const styles = [
    styleDeclaration('color', cssColorValue(props.textColor) || '#0f172a'),
    styleDeclaration('font-size', cssValue(props.fontSize) || '16px'),
  ].filter(Boolean).join(';');
  return `<section class="monteby-sources" aria-labelledby="${escapeAttr(headingId)}" style="${escapeAttr(styles)}"${diagnosticAttrs}><${heading} id="${escapeAttr(headingId)}">${escapeHtml(title)}</${heading}><${listTag} style="display:grid;gap:${escapeAttr(cssValue(props.gap) || '12px')}">${renderedItems}</${listTag}></section>`;
}

function renderExpertLink(label, value, relation = '', newTab = false) {
  const href = safeExpertHref(value);
  const text = escapeHtml(label);
  if (!href) {
    return `<span>${text}</span>`;
  }
  const target = newTab ? ' target="_blank"' : '';
  const relations = [relation, newTab ? 'noopener noreferrer' : ''].filter(Boolean).join(' ');
  const rel = relations ? ` rel="${relations}"` : '';
  return `<a href="${escapeAttr(href)}"${target}${rel}>${text}</a>`;
}

function renderDivider(props, diagnosticAttrs = '') {
  const align = ['left', 'center', 'right'].includes(props.dividerAlign) ? props.dividerAlign : 'center';
  const marginLeft = align === 'left' ? '0' : 'auto';
  const marginRight = align === 'right' ? '0' : 'auto';
  const dividerStyle = ['solid', 'dashed', 'dotted', 'double'].includes(props.dividerStyle)
    ? props.dividerStyle
    : 'solid';
  const styles = [
    styleDeclaration('width', cssValue(props.dividerWidth) || '100%'),
    styleDeclaration('border-top', [
      cssValue(props.dividerThickness) || '1px',
      dividerStyle,
      cssColorValue(props.dividerColor) || '#d4d4d8',
    ].join(' ')),
    styleDeclaration('border-right', 'none'),
    styleDeclaration('border-bottom', 'none'),
    styleDeclaration('border-left', 'none'),
    styleDeclaration('margin-top', cssValue(props.dividerMargin) || '0px'),
    styleDeclaration('margin-right', marginRight),
    styleDeclaration('margin-bottom', cssValue(props.dividerMargin) || '0px'),
    styleDeclaration('margin-left', marginLeft),
  ];
  return `<hr style="${escapeAttr(styles.join(';'))}"${diagnosticAttrs}>`;
}

function renderMultilineHeading(props, diagnosticAttrs = '') {
  const tag = ['h1', 'h2', 'h3'].includes(props.tag) ? props.tag : 'h2';
  const lines = Array.isArray(props.lines) ? props.lines : [];
  const fallbackColor = cssColorValue(props.textColor || props.color) || '#1f1d1b';
  const content = lines.map((rawLine) => {
    const line = rawLine && typeof rawLine === 'object' && !Array.isArray(rawLine) ? rawLine : {};
    const marginLeft = multilineHeadingLineOffset(line.marginLeft);
    const marginLeftTablet = multilineHeadingLineOffset(line.marginLeftTablet);
    const marginLeftMobile = multilineHeadingLineOffset(line.marginLeftMobile);
    const hasLineOffset = Boolean(marginLeft || marginLeftTablet || marginLeftMobile);
    const hasResponsiveLineOffset = Boolean(marginLeftTablet || marginLeftMobile);
    let lineHtml = `<span style="color:${escapeAttr(cssColorValue(line.color) || fallbackColor)}">${escapeHtml(line.text || '')}</span>`;

    if (hasLineOffset) {
      const marginLeftBase = marginLeft || '0px';
      const marginLeftTabletValue = marginLeftTablet || marginLeftBase;
      const styles = [
        styleDeclaration('display', 'inline-block'),
        styleDeclaration('margin-left', marginLeftBase),
        styleDeclaration('--gotoweb-margin-left-base', hasResponsiveLineOffset ? marginLeftBase : ''),
        styleDeclaration('--gotoweb-margin-left-tablet', hasResponsiveLineOffset ? marginLeftTabletValue : ''),
        styleDeclaration('--gotoweb-margin-left-mobile', hasResponsiveLineOffset ? marginLeftMobile || marginLeftTabletValue : ''),
      ].filter(Boolean).join(';');
      const lineClass = hasResponsiveLineOffset ? ' class="gotoweb-margin-left--responsive"' : '';
      lineHtml = `<span${lineClass} style="${escapeAttr(styles)}">${lineHtml}</span>`;
    }

    return lineHtml;
  }).join('<br>');

  return renderElement(tag, props, content, diagnosticAttrs);
}

function multilineHeadingLineOffset(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value >= -9999 && value <= 9999 ? `${value}px` : '';
  }
  if (typeof value !== 'string') {
    return '';
  }
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(px|rem|em|vw|%)$/iu.exec(value.trim());
  if (!match) {
    return '';
  }
  const numeric = Number(match[1]);
  return Number.isFinite(numeric) && numeric >= -9999 && numeric <= 9999
    ? `${match[1]}${match[2].toLowerCase()}`
    : '';
}

function renderTabsBlock(nodeId, props, diagnosticAttrs = '') {
  const tabs = Array.isArray(props.tabs)
    ? props.tabs.filter((tab) => tab && typeof tab === 'object' && !Array.isArray(tab))
    : [];
  if (tabs.length === 0) {
    return '';
  }
  const tabLabels = tabs.map((tab, index) => String(tab.label ?? '').trim() || `Tab ${index + 1}`);

  const orientation = props.orientation === 'vertical' ? 'vertical' : 'horizontal';
  const mobileTabLayout = ['scroll', 'wrap', 'stack'].includes(props.mobileTabLayout)
    ? props.mobileTabLayout
    : '';
  const panelStackAt = props.panelStackAt === 'tablet' ? 'tablet' : 'mobile';
  const parsedDefaultIndex = Number(props.defaultActiveTab);
  const defaultActiveTab = Number.isFinite(parsedDefaultIndex)
    ? Math.min(tabs.length - 1, Math.max(0, Math.floor(parsedDefaultIndex)))
    : 0;
  const identifier = safeIdentifier(nodeId) || 'monteby-tabs';
  const tabBarWidth = statsGridLength(props.tabBarWidth, '320px');
  const tabBarWidthTablet = statsGridLength(props.tabBarWidthTablet, tabBarWidth);
  const tabBarWidthMobile = statsGridLength(props.tabBarWidthMobile, tabBarWidthTablet);
  const tabWidth = statsGridLength(props.tabWidth, orientation === 'vertical' ? '100%' : 'auto');
  const tabWidthTablet = statsGridLength(props.tabWidthTablet, tabWidth);
  const tabWidthMobile = statsGridLength(props.tabWidthMobile, tabWidthTablet);
  const tabMinHeight = statsGridLength(props.tabMinHeight, '44px');
  const tabMinHeightTablet = statsGridLength(props.tabMinHeightTablet, tabMinHeight);
  const tabMinHeightMobile = statsGridLength(props.tabMinHeightMobile, tabMinHeightTablet);
  const tabFontSize = statsGridLength(props.tabFontSize, '14px');
  const tabFontSizeTablet = statsGridLength(props.tabFontSizeTablet, tabFontSize);
  const tabFontSizeMobile = statsGridLength(props.tabFontSizeMobile, tabFontSizeTablet);
  const panelPadding = statsGridLength(props.panelPadding, '20px');
  const panelPaddingTablet = statsGridLength(props.panelPaddingTablet, panelPadding);
  const panelPaddingMobile = statsGridLength(props.panelPaddingMobile, panelPaddingTablet);
  const panelGap = statsGridLength(props.panelGap, '24px');
  const panelGapTablet = statsGridLength(props.panelGapTablet, panelGap);
  const panelGapMobile = statsGridLength(props.panelGapMobile, panelGapTablet);
  const panelImageWidth = statsGridLength(props.panelImageWidth, '40%');
  const panelImageHeight = statsGridLength(props.panelImageHeight, 'auto');
  const panelImageHeightTablet = statsGridLength(props.panelImageHeightTablet, panelImageHeight);
  const panelImageHeightMobile = statsGridLength(props.panelImageHeightMobile, panelImageHeightTablet);
  const panelImagePosition = props.panelImagePosition === 'left' ? 'left' : 'right';
  const panelImageObjectFit = ['cover', 'contain', 'fill', 'none', 'scale-down'].includes(props.panelImageObjectFit)
    ? props.panelImageObjectFit
    : 'cover';
  const panelImageObjectPosition = cssValue(props.panelImageObjectPosition) || 'center';
  const baseObjectPositionX = cssValue(props.panelImageObjectPositionX) || panelImageObjectPosition.split(/\s+/)[0] || '50%';
  const baseObjectPositionY = cssValue(props.panelImageObjectPositionY) || panelImageObjectPosition.split(/\s+/)[1] || baseObjectPositionX;
  const tabletObjectPositionX = cssValue(props.panelImageObjectPositionXTablet) || baseObjectPositionX;
  const tabletObjectPositionY = cssValue(props.panelImageObjectPositionYTablet) || baseObjectPositionY;
  const mobileObjectPositionX = cssValue(props.panelImageObjectPositionXMobile) || tabletObjectPositionX;
  const mobileObjectPositionY = cssValue(props.panelImageObjectPositionYMobile) || tabletObjectPositionY;
  const tabBorderWidth = statsGridLength(props.tabBorderWidth, '0px');
  const activeTabBorderWidth = statsGridLength(props.tabActiveBorderWidth, tabBorderWidth);
  const tabFontWeight = String(props.tabFontWeight ?? '600').trim();
  const safeTabFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(tabFontWeight) ? tabFontWeight : '600';
  const panelTitleFontWeight = String(props.panelTitleFontWeight ?? '700').trim();
  const safePanelTitleFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(panelTitleFontWeight) ? panelTitleFontWeight : '700';
  const panelEyebrowFontWeight = String(props.panelEyebrowFontWeight ?? '600').trim();
  const safePanelEyebrowFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(panelEyebrowFontWeight) ? panelEyebrowFontWeight : '600';
  const panelCtaFontWeight = String(props.panelCtaFontWeight ?? '600').trim();
  const safePanelCtaFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(panelCtaFontWeight) ? panelCtaFontWeight : '600';
  const rootStyles = [
    styleDeclaration('display', 'grid'),
    styleDeclaration('grid-template-columns', orientation === 'vertical' ? `minmax(0,${tabBarWidth}) minmax(0,1fr)` : 'minmax(0,1fr)'),
    styleDeclaration('gap', statsGridLength(props.layoutGap, '18px')),
    styleDeclaration('--gotoweb-tabs-tab-bar-width-base', tabBarWidth),
    styleDeclaration('--gotoweb-tabs-tab-bar-width-tablet', tabBarWidthTablet),
    styleDeclaration('--gotoweb-tabs-tab-bar-width-mobile', tabBarWidthMobile),
  ].filter(Boolean).join(';');
  const alignment = ['start', 'center', 'end', 'stretch'].includes(props.tabBarAlignment)
    ? props.tabBarAlignment
    : 'start';
  const barBorderWidth = statsGridLength(props.tabBarBorderWidth, '0px');
  const barBorderColor = cssColorValue(props.tabBarBorderColor) || 'transparent';
  const barStyles = [
    styleDeclaration('display', 'flex'),
    styleDeclaration('flex-direction', orientation === 'vertical' ? 'column' : 'row'),
    styleDeclaration('flex-wrap', orientation === 'vertical' ? 'nowrap' : 'wrap'),
    styleDeclaration('align-items', orientation === 'vertical' ? (alignment === 'start' ? 'flex-start' : alignment === 'end' ? 'flex-end' : alignment) : ''),
    styleDeclaration('width', orientation === 'vertical' || alignment === 'stretch' ? '100%' : tabBarWidth),
    styleDeclaration('max-width', '100%'),
    styleDeclaration('box-sizing', 'border-box'),
    styleDeclaration('align-self', orientation === 'vertical' ? alignment : ''),
    styleDeclaration('gap', statsGridLength(props.tabGap, '8px')),
    styleDeclaration('padding', statsGridLength(props.tabBarPadding, '0px')),
    styleDeclaration('background-color', cssColorValue(props.tabBarBackgroundColor)),
    styleDeclaration('border', `${barBorderWidth} solid ${barBorderColor}`),
    styleDeclaration('border-radius', statsGridLength(props.tabBarBorderRadius, '0px')),
  ].filter(Boolean).join(';');
  const tabButtons = tabs.map((tab, index) => {
    const active = index === defaultActiveTab;
    const label = tabLabels[index];
    const labelPrefix = String(tab.labelPrefix ?? '');
    const labelSuffix = String(tab.labelSuffix ?? '');
    const hasMetadata = labelPrefix.trim() !== '' || labelSuffix.trim() !== '';
    const ariaLabel = [labelPrefix, label, labelSuffix].map((part) => part.trim()).filter(Boolean).join(' ');
    const buttonStyles = [
      styleDeclaration('appearance', 'none'),
      styleDeclaration('cursor', 'pointer'),
      styleDeclaration('width', orientation === 'vertical' && alignment === 'stretch' ? '100%' : tabWidth),
      styleDeclaration('min-height', tabMinHeight),
      styleDeclaration('padding', `${statsGridLength(props.tabPaddingY, '10px')} ${statsGridLength(props.tabPaddingX, '14px')}`),
      styleDeclaration('color', cssColorValue(props.tabTextColor) || '#18181b'),
      styleDeclaration('background-color', cssColorValue(props.tabBackgroundColor) || 'transparent'),
      styleDeclaration('border', `${tabBorderWidth} solid ${cssColorValue(props.tabBorderColor) || 'transparent'}`),
      styleDeclaration('border-radius', statsGridLength(props.tabBorderRadius, '0px')),
      styleDeclaration('font-size', tabFontSize),
      styleDeclaration('font-weight', safeTabFontWeight),
      styleDeclaration('font-family', cssFontFamilyValue(props.tabFontFamily)),
      styleDeclaration('line-height', statsGridLength(props.tabLineHeight, '1.2', 'px', true)),
      styleDeclaration('text-align', ['left', 'center', 'right'].includes(props.tabTextAlign) ? props.tabTextAlign : 'left'),
      styleDeclaration('--gotoweb-tabs-tab-width-base', tabWidth),
      styleDeclaration('--gotoweb-tabs-tab-width-tablet', tabWidthTablet),
      styleDeclaration('--gotoweb-tabs-tab-width-mobile', tabWidthMobile),
      styleDeclaration('--gotoweb-tabs-tab-min-height-base', tabMinHeight),
      styleDeclaration('--gotoweb-tabs-tab-min-height-tablet', tabMinHeightTablet),
      styleDeclaration('--gotoweb-tabs-tab-min-height-mobile', tabMinHeightMobile),
      styleDeclaration('--gotoweb-tabs-tab-font-size-base', tabFontSize),
      styleDeclaration('--gotoweb-tabs-tab-font-size-tablet', tabFontSizeTablet),
      styleDeclaration('--gotoweb-tabs-tab-font-size-mobile', tabFontSizeMobile),
      styleDeclaration('--monteby-tabs-active-color', cssColorValue(props.tabActiveTextColor) || '#ffffff'),
      styleDeclaration('--monteby-tabs-active-background', cssColorValue(props.tabActiveBackgroundColor) || '#18181b'),
      styleDeclaration('--monteby-tabs-active-border-color', cssColorValue(props.tabActiveBorderColor) || 'transparent'),
      styleDeclaration('--monteby-tabs-active-border-width', activeTabBorderWidth),
      styleDeclaration('--monteby-tabs-meta-color', cssColorValue(props.tabMetaColor) || 'currentColor'),
      styleDeclaration('--monteby-tabs-active-meta-color', cssColorValue(props.tabActiveMetaColor) || 'currentColor'),
    ].filter(Boolean).join(';');
    const metaStyles = [
      styleDeclaration('color', 'var(--monteby-tabs-meta-color,currentColor)'),
      styleDeclaration('font-size', statsGridLength(props.tabMetaFontSize, '0.85em')),
      styleDeclaration('font-weight', String(props.tabMetaFontWeight ?? '400')),
    ].filter(Boolean).join(';');
    const buttonContent = hasMetadata
      ? `<span class="gotoweb-tabs__tab-labels" style="display:inline-flex;align-items:baseline;justify-content:space-between;width:100%;gap:${escapeAttr(statsGridLength(props.tabMetaGap, '8px'))}"><span class="gotoweb-tabs__tab-meta gotoweb-tabs__tab-prefix" style="${escapeAttr(metaStyles)}">${escapeHtml(labelPrefix)}</span><span class="gotoweb-tabs__tab-label">${escapeHtml(label)}</span><span class="gotoweb-tabs__tab-meta gotoweb-tabs__tab-suffix" style="${escapeAttr(metaStyles)}">${escapeHtml(labelSuffix)}</span></span>`
      : escapeHtml(label);

    return `<button id="${escapeAttr(`${identifier}-tab-${index}`)}" type="button" role="tab" data-tab-index="${index}" aria-selected="${active ? 'true' : 'false'}" aria-controls="${escapeAttr(`${identifier}-panel-${index}`)}"${hasMetadata ? ` aria-label="${escapeAttr(ariaLabel)}"` : ''} tabindex="${active ? '0' : '-1'}" style="${escapeAttr(buttonStyles)}">${buttonContent}</button>`;
  }).join('');
  const panels = tabs.map((tab, index) => {
    const label = tabLabels[index];
    const eyebrow = String(tab.eyebrow ?? '');
    const title = String(tab.title ?? '').trim() || label;
    const content = String(tab.content ?? '');
    const ctaLabel = String(tab.ctaLabel ?? '').trim();
    const image = safeUrlValue(String(tab.image ?? ''), BACKGROUND_MEDIA_URL_SCHEMES);
    const hasImage = image !== '';
    const panelStyles = [
      styleDeclaration('display', hasImage ? 'grid' : 'block'),
      styleDeclaration('grid-template-columns', hasImage ? (panelImagePosition === 'left' ? `${panelImageWidth} minmax(0,1fr)` : `minmax(0,1fr) ${panelImageWidth}`) : ''),
      styleDeclaration('align-items', ['start', 'center', 'end', 'stretch'].includes(props.panelAlignItems) ? (props.panelAlignItems === 'start' || props.panelAlignItems === 'end' ? `flex-${props.panelAlignItems}` : props.panelAlignItems) : ''),
      styleDeclaration('gap', hasImage ? panelGap : ''),
      styleDeclaration('padding', panelPadding),
      styleDeclaration('background-color', cssColorValue(props.panelBackgroundColor)),
      styleDeclaration('color', cssColorValue(props.panelTextColor)),
      styleDeclaration('border', `${statsGridLength(props.panelBorderWidth, '0px')} solid ${cssColorValue(props.panelBorderColor) || 'transparent'}`),
      styleDeclaration('border-radius', statsGridLength(props.panelBorderRadius, '0px')),
      styleDeclaration('font-size', statsGridLength(props.panelFontSize, '16px')),
      styleDeclaration('line-height', statsGridLength(props.panelLineHeight, '1.5', 'px', true)),
      styleDeclaration('--gotoweb-tabs-panel-padding-base', panelPadding),
      styleDeclaration('--gotoweb-tabs-panel-padding-tablet', panelPaddingTablet),
      styleDeclaration('--gotoweb-tabs-panel-padding-mobile', panelPaddingMobile),
      styleDeclaration('--gotoweb-tabs-panel-gap-base', panelGap),
      styleDeclaration('--gotoweb-tabs-panel-gap-tablet', panelGapTablet),
      styleDeclaration('--gotoweb-tabs-panel-gap-mobile', panelGapMobile),
    ].filter(Boolean).join(';');
    const contentPaddingTop = statsGridLength(props.panelContentPaddingTop, '0px');
    const contentPaddingX = statsGridLength(props.panelContentPaddingX, '0px');
    const contentPaddingBottom = statsGridLength(props.panelContentPaddingBottom, '0px');
    const contentStyles = [
      styleDeclaration('box-sizing', 'border-box'),
      styleDeclaration('max-width', statsGridLength(props.panelContentMaxWidth, '100%')),
      styleDeclaration('padding', `${contentPaddingTop} ${contentPaddingX} ${contentPaddingBottom}`),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-top-base', contentPaddingTop),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-top-tablet', statsGridLength(props.panelContentPaddingTopTablet, contentPaddingTop)),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-top-mobile', statsGridLength(props.panelContentPaddingTopMobile, statsGridLength(props.panelContentPaddingTopTablet, contentPaddingTop))),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-x-base', contentPaddingX),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-x-tablet', statsGridLength(props.panelContentPaddingXTablet, contentPaddingX)),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-x-mobile', statsGridLength(props.panelContentPaddingXMobile, statsGridLength(props.panelContentPaddingXTablet, contentPaddingX))),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-bottom-base', contentPaddingBottom),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-bottom-tablet', statsGridLength(props.panelContentPaddingBottomTablet, contentPaddingBottom)),
      styleDeclaration('--gotoweb-tabs-panel-content-padding-bottom-mobile', statsGridLength(props.panelContentPaddingBottomMobile, statsGridLength(props.panelContentPaddingBottomTablet, contentPaddingBottom))),
    ].filter(Boolean).join(';');
    const eyebrowMargin = statsGridLength(props.panelEyebrowMarginBottom, '0px');
    const eyebrowLineHeight = statsGridLength(props.panelEyebrowLineHeight, '1.2', 'px', true);
    const eyebrowStyles = [
      styleDeclaration('margin', '0'),
      styleDeclaration('margin-bottom', eyebrowMargin),
      styleDeclaration('color', cssColorValue(props.panelEyebrowColor)),
      styleDeclaration('font-size', statsGridLength(props.panelEyebrowFontSize, '12px')),
      styleDeclaration('font-weight', safePanelEyebrowFontWeight),
      styleDeclaration('line-height', eyebrowLineHeight),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-margin-bottom-base', eyebrowMargin),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-margin-bottom-tablet', statsGridLength(props.panelEyebrowMarginBottomTablet, eyebrowMargin)),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-margin-bottom-mobile', statsGridLength(props.panelEyebrowMarginBottomMobile, statsGridLength(props.panelEyebrowMarginBottomTablet, eyebrowMargin))),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-line-height-base', eyebrowLineHeight),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-line-height-tablet', statsGridLength(props.panelEyebrowLineHeightTablet, eyebrowLineHeight, 'px', true)),
      styleDeclaration('--gotoweb-tabs-panel-eyebrow-line-height-mobile', statsGridLength(props.panelEyebrowLineHeightMobile, statsGridLength(props.panelEyebrowLineHeightTablet, eyebrowLineHeight, 'px', true), 'px', true)),
    ].filter(Boolean).join(';');
    const titleMargin = statsGridLength(props.panelTitleMarginBottom, '0px');
    const titleFontSize = statsGridLength(props.panelTitleFontSize, '32px');
    const titleLineHeight = statsGridLength(props.panelTitleLineHeight, '1.1', 'px', true);
    const titleStyles = [
      styleDeclaration('margin', '0'),
      styleDeclaration('margin-bottom', titleMargin),
      styleDeclaration('color', cssColorValue(props.panelTitleColor)),
      styleDeclaration('font-size', titleFontSize),
      styleDeclaration('font-weight', safePanelTitleFontWeight),
      styleDeclaration('line-height', titleLineHeight),
      styleDeclaration('--gotoweb-tabs-panel-title-margin-bottom-base', titleMargin),
      styleDeclaration('--gotoweb-tabs-panel-title-margin-bottom-tablet', statsGridLength(props.panelTitleMarginBottomTablet, titleMargin)),
      styleDeclaration('--gotoweb-tabs-panel-title-margin-bottom-mobile', statsGridLength(props.panelTitleMarginBottomMobile, statsGridLength(props.panelTitleMarginBottomTablet, titleMargin))),
      styleDeclaration('--gotoweb-tabs-panel-title-font-size-base', titleFontSize),
      styleDeclaration('--gotoweb-tabs-panel-title-font-size-tablet', statsGridLength(props.panelTitleFontSizeTablet, titleFontSize)),
      styleDeclaration('--gotoweb-tabs-panel-title-font-size-mobile', statsGridLength(props.panelTitleFontSizeMobile, statsGridLength(props.panelTitleFontSizeTablet, titleFontSize))),
      styleDeclaration('--gotoweb-tabs-panel-title-line-height-base', titleLineHeight),
      styleDeclaration('--gotoweb-tabs-panel-title-line-height-tablet', statsGridLength(props.panelTitleLineHeightTablet, titleLineHeight, 'px', true)),
      styleDeclaration('--gotoweb-tabs-panel-title-line-height-mobile', statsGridLength(props.panelTitleLineHeightMobile, statsGridLength(props.panelTitleLineHeightTablet, titleLineHeight, 'px', true), 'px', true)),
    ].filter(Boolean).join(';');
    const ctaStyles = [
      styleDeclaration('display', 'inline-flex'),
      styleDeclaration('align-items', 'center'),
      styleDeclaration('justify-content', 'center'),
      styleDeclaration('min-height', statsGridLength(props.panelCtaMinHeight, '44px')),
      styleDeclaration('margin-top', statsGridLength(props.panelCtaMarginTop, '0px')),
      styleDeclaration('padding', `${statsGridLength(props.panelCtaPaddingY, '10px')} ${statsGridLength(props.panelCtaPaddingX, '16px')}`),
      styleDeclaration('background-color', cssColorValue(props.panelCtaBackgroundColor)),
      styleDeclaration('color', cssColorValue(props.panelCtaTextColor)),
      styleDeclaration('border', `${statsGridLength(props.panelCtaBorderWidth, '0px')} solid ${cssColorValue(props.panelCtaBorderColor) || 'transparent'}`),
      styleDeclaration('border-radius', statsGridLength(props.panelCtaBorderRadius, '0px')),
      styleDeclaration('font-size', statsGridLength(props.panelCtaFontSize, '14px')),
      styleDeclaration('font-weight', safePanelCtaFontWeight),
      styleDeclaration('text-decoration', 'none'),
    ].filter(Boolean).join(';');
    const imageRadius = statsGridLength(props.panelImageBorderRadius, '0px');
    const imageStyles = [
      styleDeclaration('display', 'block'),
      styleDeclaration('width', '100%'),
      styleDeclaration('max-width', '100%'),
      styleDeclaration('height', panelImageHeight),
      styleDeclaration('object-fit', panelImageObjectFit),
      styleDeclaration('object-position', `${baseObjectPositionX} ${baseObjectPositionY}`),
      styleDeclaration('border-radius', imageRadius),
      styleDeclaration('--gotoweb-tabs-panel-image-height-base', panelImageHeight),
      styleDeclaration('--gotoweb-tabs-panel-image-height-tablet', panelImageHeightTablet),
      styleDeclaration('--gotoweb-tabs-panel-image-height-mobile', panelImageHeightMobile),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-x-base', baseObjectPositionX),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-y-base', baseObjectPositionY),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-x-tablet', tabletObjectPositionX),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-y-tablet', tabletObjectPositionY),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-x-mobile', mobileObjectPositionX),
      styleDeclaration('--gotoweb-tabs-panel-image-object-position-y-mobile', mobileObjectPositionY),
    ].filter(Boolean).join(';');
    const eyebrowHtml = eyebrow.trim() === '' ? '' : `<p class="gotoweb-tabs__eyebrow" style="${escapeAttr(eyebrowStyles)}">${escapeHtml(eyebrow)}</p>`;
    const titleHtml = props.showPanelTitle === true && title !== '' ? `<h3 class="gotoweb-tabs__title" style="${escapeAttr(titleStyles)}">${escapeHtml(title)}</h3>` : '';
    const ctaHref = safeUrlValue(String(tab.ctaUrl ?? ''), BUTTON_URL_SCHEMES) || '#';
    const ctaHtml = ctaLabel === '' ? '' : `<a class="gotoweb-tabs__cta" href="${escapeAttr(ctaHref)}" style="${escapeAttr(ctaStyles)}">${escapeHtml(ctaLabel)}</a>`;
    const contentHtml = `<div class="gotoweb-tabs__content" style="${escapeAttr(contentStyles)}">${eyebrowHtml}${titleHtml}<div class="gotoweb-tabs__body">${escapeHtml(content)}</div>${ctaHtml}</div>`;
    const imageHtml = hasImage
      ? `<img class="gotoweb-tabs__image" src="${escapeAttr(image)}" alt="${escapeAttr(Object.prototype.hasOwnProperty.call(tab, 'imageAlt') ? String(tab.imageAlt ?? '') : label)}" loading="${index === defaultActiveTab ? 'eager' : 'lazy'}" style="${escapeAttr(imageStyles)}">`
      : '';
    const panelInner = panelImagePosition === 'left' ? `${imageHtml}${contentHtml}` : `${contentHtml}${imageHtml}`;

    return `<div id="${escapeAttr(`${identifier}-panel-${index}`)}" class="gotoweb-tabs__panel${hasImage ? ` gotoweb-tabs__panel--with-image gotoweb-tabs__panel--image-${panelImagePosition}` : ''}" role="tabpanel" data-tab-panel="${index}" aria-labelledby="${escapeAttr(`${identifier}-tab-${index}`)}" tabindex="0"${index === defaultActiveTab ? '' : ' hidden'} style="${escapeAttr(panelStyles)}">${panelInner}</div>`;
  }).join('');
  const classes = ['gotoweb-tabs', `gotoweb-tabs--${orientation}`, mobileTabLayout ? `gotoweb-tabs--mobile-${mobileTabLayout}` : ''].filter(Boolean).join(' ');

  return `<div class="${classes}" data-gotoweb-tabs data-mobile-tab-layout="${escapeAttr(mobileTabLayout)}" data-panel-stack-at="${panelStackAt}" data-tabs-responsive style="${escapeAttr(rootStyles)}"${diagnosticAttrs}><div class="gotoweb-tabs__bar" role="tablist" aria-orientation="${orientation}" style="${escapeAttr(barStyles)}">${tabButtons}</div><div class="gotoweb-tabs__panels" style="min-width:0">${panels}</div></div>`;
}

function renderStatsGrid(props, diagnosticAttrs = '') {
  const rawItems = Array.isArray(props.items) ? props.items : [];
  const [columns, columnsTablet, columnsMobile] = [
    [props.columns, 4],
    [props.columnsTablet, 2],
    [props.columnsMobile, 1],
  ].map(([value, fallback]) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.round(Math.max(1, Math.min(8, numeric))) : fallback;
  });
  const colorPattern = /^(?:#[0-9a-f]{3,8}|[a-z]+|rgba?\([0-9.,\s%]+\)|var\(--(?:(?:mb|monteby)-|gcb-color-)[a-z0-9_-]+\))$/i;
  const [cellBg, borderColor, labelColor, valueColor, accentColor] = [
    [props.cellBg, '#ffffff'],
    [props.borderColor, '#e4e4e7'],
    [props.labelColor, '#71717a'],
    [props.valueColor, '#18181b'],
    [props.accentColor, '#2563eb'],
  ].map(([value, fallback]) => {
    const color = cssColorValue(value);
    return colorPattern.test(color) ? color : fallback;
  });
  const cellPadding = statsGridLength(props.cellPadding, '24px');
  const borderRadius = statsGridLength(props.borderRadius, '12px');
  const labelFontSize = statsGridLength(props.labelFontSize, '12px');
  const rawLabelFontWeight = String(props.labelFontWeight ?? '700').trim();
  const labelFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(rawLabelFontWeight) ? rawLabelFontWeight : '700';
  const labelLetterSpacing = statsGridLength(props.labelLetterSpacing, '0.08em');
  const labelTextTransform = ['none', 'uppercase', 'lowercase', 'capitalize'].includes(String(props.labelTextTransform))
    ? String(props.labelTextTransform)
    : 'uppercase';
  const valueFontSize = statsGridLength(props.valueFontSize, '2rem');
  const valueLineHeight = statsGridLength(props.valueLineHeight, '1', 'px', true);
  const rawValueFontWeight = String(props.valueFontWeight ?? '700').trim();
  const valueFontWeight = /^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(rawValueFontWeight) ? rawValueFontWeight : '700';
  const valueLetterSpacing = statsGridLength(props.valueLetterSpacing, '0');
  const rootIconSize = statsGridLength(props.iconSize, '0.8em');
  const valueFirst = props.metricOrder === 'value-label';
  const outerStyles = [
    styleDeclaration('display', 'grid'),
    styleDeclaration('grid-template-columns', `repeat(${columns}, minmax(0, 1fr))`),
    styleDeclaration('--gotoweb-grid-template-columns-base', `repeat(${columns}, minmax(0, 1fr))`),
    styleDeclaration('--gotoweb-grid-template-columns-tablet', `repeat(${columnsTablet}, minmax(0, 1fr))`),
    styleDeclaration('--gotoweb-grid-template-columns-mobile', `repeat(${columnsMobile}, minmax(0, 1fr))`),
    styleDeclaration('gap', '1px'),
    styleDeclaration('background', borderColor),
    styleDeclaration('border', `1px solid ${borderColor}`),
    styleDeclaration('border-radius', borderRadius),
    styleDeclaration('overflow', 'hidden'),
  ];
  const cellStyles = [
    styleDeclaration('background', cellBg),
    styleDeclaration('padding', cellPadding),
    styleDeclaration('display', 'flex'),
    styleDeclaration('flex-direction', 'column'),
    styleDeclaration('gap', '4px'),
  ];
  const labelStyles = [
    styleDeclaration('color', labelColor),
    styleDeclaration('font-size', labelFontSize),
    styleDeclaration('font-weight', labelFontWeight),
    styleDeclaration('letter-spacing', labelLetterSpacing),
    styleDeclaration('text-transform', labelTextTransform),
    styleDeclaration('margin', '0'),
    styleDeclaration('order', valueFirst ? '2' : ''),
  ].filter(Boolean);
  const valueStyles = [
    styleDeclaration('color', valueColor),
    styleDeclaration('font-size', valueFontSize),
    styleDeclaration('line-height', valueLineHeight),
    styleDeclaration('font-weight', valueFontWeight),
    styleDeclaration('letter-spacing', valueLetterSpacing),
    styleDeclaration('margin', '0'),
    styleDeclaration('order', valueFirst ? '1' : ''),
  ].filter(Boolean);
  const itemsHtml = rawItems.map((rawItem) => {
    const item = rawItem && typeof rawItem === 'object' ? rawItem : {};
    const label = String(item.dynamicLabel || item.label || '');
    const value = String(item.dynamicValue || item.value || '');
    const rawIcon = String(item.icon || '').trim();
    const icon = /^[a-z0-9_]+$/i.test(rawIcon) ? rawIcon : '';
    const iconGap = statsGridLength(item.iconGap, '4px');
    const iconSize = statsGridLength(item.iconSize, rootIconSize);
    const itemIconColor = cssColorValue(item.iconColor);
    const iconColor = colorPattern.test(itemIconColor) ? itemIconColor : accentColor;
    const iconHtml = icon
      ? `<span class="material-symbols-rounded" aria-hidden="true" style="font-size:${escapeAttr(iconSize)};line-height:1;color:${escapeAttr(iconColor)};flex-shrink:0">${escapeHtml(icon)}</span>`
      : '';
    const escapedValue = escapeHtml(value);
    const valueInner = iconHtml
      ? `<span style="display:inline-flex;align-items:center;gap:${escapeAttr(iconGap)}">${item.iconPosition === 'before' ? iconHtml : ''}${escapedValue}${item.iconPosition === 'before' ? '' : iconHtml}</span>`
      : `<span>${escapedValue}</span>`;

    return `<div style="${escapeAttr(cellStyles.join(';'))}"><dt style="${escapeAttr(labelStyles.join(';'))}">${escapeHtml(label)}</dt><dd style="${escapeAttr(valueStyles.join(';'))}">${valueInner}</dd></div>`;
  }).join('');

  return `<dl class="gotoweb-grid-template-columns--responsive" style="${escapeAttr(outerStyles.join(';'))}"${diagnosticAttrs}>${itemsHtml}</dl>`;
}

function renderNavbar(props, diagnosticAttrs = '') {
  const behavior = ['hide-links', 'drawer'].includes(props.mobileMenuBehavior) ? props.mobileMenuBehavior : 'default';
  const breakpoint = ['tablet', 'wide'].includes(props.mobileMenuBreakpoint) ? props.mobileMenuBreakpoint : 'mobile';
  const responsiveClass = behavior === 'default' ? '' : ` monteby-preview-navbar--${behavior}-${breakpoint}`;
  const innerPaddingY = cssValue(props.innerPaddingY) || '12px';
  const innerPaddingYTablet = cssValue(props.innerPaddingYTablet) || innerPaddingY;
  const innerPaddingYMobile = cssValue(props.innerPaddingYMobile) || innerPaddingYTablet;
  const rootStyles = [
    styleDeclaration('position', props.sticky === true ? 'sticky' : 'relative'),
    styleDeclaration('top', props.sticky === true ? '0' : ''),
    styleDeclaration('z-index', props.sticky === true ? '50' : ''),
    styleDeclaration('background-color', cssColorValue(props.backgroundColor) || '#ffffff'),
    styleDeclaration('border-width', cssValue(props.borderWidth) || '1px'),
    styleDeclaration('border-style', 'solid'),
    styleDeclaration('border-color', cssColorValue(props.borderColor) || '#e5e7eb'),
    styleDeclaration('border-radius', cssValue(props.borderRadius) || '0px'),
    styleDeclaration('box-shadow', boxShadowValue(props.boxShadow, props)),
  ].filter(Boolean).join(';');
  const innerStyles = [
    'display:flex', 'align-items:center', 'justify-content:space-between', 'flex-wrap:wrap',
    styleDeclaration('gap', cssValue(props.innerGap) || '16px'),
    styleDeclaration('padding-top', innerPaddingY),
    styleDeclaration('padding-right', cssValue(props.innerPaddingX) || '16px'),
    styleDeclaration('padding-bottom', innerPaddingY),
    styleDeclaration('padding-left', cssValue(props.innerPaddingX) || '16px'),
    styleDeclaration('--monteby-navbar-inner-padding-y-base', innerPaddingY),
    styleDeclaration('--monteby-navbar-inner-padding-y-tablet', innerPaddingYTablet),
    styleDeclaration('--monteby-navbar-inner-padding-y-mobile', innerPaddingYMobile),
  ].filter(Boolean).join(';');
  const brandStyles = `display:inline-flex;align-items:center;min-width:0;gap:${cssValue(props.brandGap) || '8px'}`;
  const logoText = safeTextValue(props.logoText, 'Logo');
  const logoSrc = safeUrlValue(props.logoSrc, BACKGROUND_MEDIA_URL_SCHEMES);
  const logoMark = props.showLogoMark === true
    ? `<span aria-hidden="true" style="display:inline-block;flex-shrink:0;width:${escapeAttr(statsGridLength(props.logoMarkSize, '34px'))};height:${escapeAttr(statsGridLength(props.logoMarkSize, '34px'))};border-radius:${escapeAttr(statsGridLength(props.logoMarkBorderRadius, '9999px'))};background-image:linear-gradient(${escapeAttr(gradientAngleValue(props.logoMarkGradientAngle))},${escapeAttr(cssColorValue(props.logoMarkGradientColor1) || '#16a085')},${escapeAttr(cssColorValue(props.logoMarkGradientColor2) || '#bf3f77')})"></span>`
    : '';
  const logo = logoSrc
    ? `<img src="${escapeAttr(logoSrc)}" alt="${escapeAttr(logoText)}" style="height:${escapeAttr(cssValue(props.logoHeight) || '32px')};display:block;width:auto;max-width:100%">`
    : `<span style="color:${escapeAttr(cssColorValue(props.logoTextColor) || '#18181b')};font-size:${escapeAttr(cssValue(props.logoFontSize) || '18px')};font-weight:${escapeAttr(cssValue(props.logoFontWeight) || '700')};line-height:1.2;white-space:nowrap">${escapeHtml(logoText)}</span>`;
  const menuItems = Array.isArray(props.menuItems) ? props.menuItems : [];
  const menu = `<ul class="monteby-preview-navbar__menu" style="display:flex;align-items:center;flex-wrap:wrap;gap:${escapeAttr(cssValue(props.menuGap) || '24px')};list-style:none;margin:0;padding:0">${menuItems.map((item) => {
    const label = safeTextValue(item?.label, '');
    const href = safeUrlValue(item?.href, BUTTON_URL_SCHEMES) || '#';
    return `<li><a href="${escapeAttr(href)}" style="color:${escapeAttr(cssColorValue(props.linkColor) || '#52525b')};font-size:${escapeAttr(cssValue(props.linkFontSize) || '14px')};font-weight:${escapeAttr(cssValue(props.linkFontWeight) || '500')};text-decoration:none">${escapeHtml(label)}</a></li>`;
  }).join('')}</ul>`;
  const ctaLabel = safeTextValue(props.ctaLabel, '');
  const cta = ctaLabel ? `<div class="monteby-preview-navbar__actions" style="display:flex;align-items:center;gap:12px"><a href="${escapeAttr(safeUrlValue(props.ctaHref, BUTTON_URL_SCHEMES) || '#')}" style="display:inline-flex;align-items:center;justify-content:center;padding:${escapeAttr(cssValue(props.ctaPaddingY) || '8px')} ${escapeAttr(cssValue(props.ctaPaddingX) || '16px')};border:${escapeAttr(cssValue(props.ctaBorderWidth) || '1px')} solid ${escapeAttr(cssColorValue(props.ctaBorderColor) || '#2563eb')};border-radius:${escapeAttr(cssValue(props.ctaBorderRadius) || '8px')};background-color:${escapeAttr(cssColorValue(props.ctaBackgroundColor) || '#2563eb')};color:${escapeAttr(cssColorValue(props.ctaTextColor) || '#ffffff')};font-size:${escapeAttr(cssValue(props.ctaFontSize) || '14px')};font-weight:${escapeAttr(cssValue(props.ctaFontWeight) || '600')};line-height:1.2;text-decoration:none;white-space:nowrap">${escapeHtml(ctaLabel)}</a></div>` : '';
  if (behavior !== 'drawer') {
    return `<nav class="monteby-preview-navbar${responsiveClass}" style="${escapeAttr(rootStyles)}"${diagnosticAttrs}><div class="monteby-preview-navbar__inner" style="${escapeAttr(innerStyles)}"><div style="${escapeAttr(brandStyles)}">${logoMark}${logo}</div>${menu}${cta}</div></nav>`;
  }
  const icon = safeMaterialIcon(props.menuButtonIcon || 'menu') || 'menu';
  const buttonLabel = safeTextValue(props.menuButtonLabel, 'Menu');
  const buttonStyles = `display:none;align-items:center;justify-content:center;padding:${cssValue(props.ctaPaddingY) || '8px'} ${cssValue(props.ctaPaddingX) || '16px'};border:${cssValue(props.borderWidth) || '1px'} solid ${cssColorValue(props.borderColor) || '#e5e7eb'};border-radius:${cssValue(props.ctaBorderRadius) || '8px'};background-color:${cssColorValue(props.backgroundColor) || '#ffffff'};color:${cssColorValue(props.linkColor) || '#52525b'};line-height:1`;
  return `<nav class="monteby-preview-navbar${responsiveClass}" style="${escapeAttr(rootStyles)}"${diagnosticAttrs}><div class="monteby-preview-navbar__inner" style="${escapeAttr(innerStyles)}"><div style="${escapeAttr(brandStyles)}">${logoMark}${logo}</div><div class="monteby-preview-navbar__desktop" style="display:flex;align-items:center;gap:16px;margin-left:auto">${menu}${cta}</div><button type="button" class="monteby-preview-navbar__toggle" aria-expanded="false" aria-label="${escapeAttr(buttonLabel)}" style="${escapeAttr(buttonStyles)}"><span class="material-symbols-rounded" aria-hidden="true">${escapeHtml(icon)}</span></button><div class="monteby-preview-navbar__drawer" aria-hidden="true" hidden>${menu}${cta}</div></div></nav>`;
}

function renderAccordion(nodeMap, nodeId, props, diagnosticAttrs = '', diagnostics = null) {
  const items = Array.isArray(props.items) ? props.items : [];
  const gap = cssValue(props.itemGap || props.gap) || '12px';
  const openFirst = props.openFirst !== false;
  const counterMode = ['decimal', 'zero-padded'].includes(props.counterMode) ? props.counterMode : 'none';
  let bodyHtml = '';
  if (items.length > 0) {
    bodyHtml = items.map((item, index) => {
      const title = escapeHtml(safeTextValue(item?.title || item?.question || item?.label, `Item ${index + 1}`));
      const content = escapeHtml(safeTextValue(item?.content || item?.answer || item?.text, ''));
      const openAttr = (item?.defaultOpen === true || (openFirst && index === 0)) ? ' open' : '';
      return `<details class="gotoweb-accordion__item"${openAttr} style="border:1px solid ${escapeAttr(cssColorValue(props.itemBorderColor) || '#e5e7eb')};border-radius:${escapeAttr(cssValue(props.itemBorderRadius) || '8px')};padding:12px 16px"><summary class="gotoweb-accordion__trigger" style="cursor:pointer;font-weight:600">${title}</summary><div class="gotoweb-accordion__panel" style="margin-top:8px">${content}</div></details>`;
    }).join('');
  } else {
    const childIds = Array.isArray(nodeMap[nodeId]?.nodes) ? nodeMap[nodeId].nodes : [];
    const accordionItemIds = childIds.filter((childId) => {
      const child = nodeMap[childId];
      return child && child.hidden !== true && nodeType(child) === 'AccordionItem';
    });
    if (accordionItemIds.length > 0) {
      bodyHtml = accordionItemIds.map((childId, index) => {
        const itemProps = nodeMap[childId]?.props && typeof nodeMap[childId].props === 'object' ? nodeMap[childId].props : {};
        const counterLabel = counterMode === 'decimal'
          ? `${index + 1}. `
          : (counterMode === 'zero-padded' ? `${String(index + 1).padStart(2, '0')}. ` : '');
        const rawTitle = `${counterLabel}${safeTextValue(itemProps.labelPrefix, '')}${safeTextValue(itemProps.title || itemProps.question || itemProps.label, `Item ${index + 1}`)}${safeTextValue(itemProps.labelSuffix, '')}`;
        const panelHtml = itemProps.contentMode === 'nodes'
          ? renderChildren(nodeMap, childId, diagnostics)
          : escapeHtml(safeTextValue(itemProps.content || itemProps.answer || itemProps.text, ''));
        const openAttr = (itemProps.defaultOpen === true || (openFirst && index === 0)) ? ' open' : '';
        return `<details class="gotoweb-accordion__item" data-monteby-node-id="${escapeAttr(childId)}"${openAttr} style="border:1px solid ${escapeAttr(cssColorValue(props.itemBorderColor) || '#e5e7eb')};border-radius:${escapeAttr(cssValue(props.itemBorderRadius) || '8px')};padding:12px 16px"><summary class="gotoweb-accordion__trigger" style="cursor:pointer;font-weight:600">${escapeHtml(rawTitle)}</summary><div class="gotoweb-accordion__panel" style="margin-top:8px">${panelHtml}</div></details>`;
      }).join('');
    } else {
      bodyHtml = renderChildren(nodeMap, nodeId, diagnostics);
    }
  }
  return renderElement(
    'div',
    { ...props, layoutDisplay: 'flex', flexDirection: 'column', gap },
    bodyHtml,
    ` class="gotoweb-accordion"${diagnosticAttrs}`,
    true,
  );
}

function renderFormBlock(props, diagnosticAttrs = '') {
  const columns = Number(props.formColumns) === 2 ? 2 : 1;
  const steps = Array.isArray(props.steps) ? props.steps.filter((step) => step && typeof step === 'object') : [];
  const rawActiveStep = Number.isInteger(Number(props.activeStep)) ? Number(props.activeStep) : 0;
  const activeStepIndex = steps.length > 0 ? Math.max(0, Math.min(steps.length - 1, rawActiveStep)) : 0;
  const stepsHtml = steps.length > 0
    ? `<ol class="monteby-preview-form__steps" style="display:flex;flex-wrap:wrap;gap:12px;list-style:none;margin:0;padding:0;grid-column:${columns === 2 ? 'span 2' : 'auto'}">${steps.map((step, index) => `<li class="monteby-preview-form__step${index === activeStepIndex ? ' is-active' : ''}" data-step-index="${index}" style="font-size:13px;font-weight:${index === activeStepIndex ? '700' : '500'}">${escapeHtml(safeTextValue(step.title || step.label, `Step ${index + 1}`))}</li>`).join('')}</ol>`
    : '';
  const rootStyles = [
    'display:grid',
    styleDeclaration('grid-template-columns', columns === 2 ? 'repeat(2,minmax(0,1fr))' : ''),
    styleDeclaration('gap', cssValue(props.formGap) || '16px'),
    styleDeclaration('max-width', cssValue(props.formMaxWidth) || '640px'),
    styleDeclaration('align-items', ['stretch', 'flex-start', 'center', 'flex-end'].includes(props.formAlignItems) ? props.formAlignItems : 'stretch'),
    styleDeclaration('padding', `${cssValue(props.formPaddingY) || '0px'} ${cssValue(props.formPaddingX) || '0px'}`),
    styleDeclaration('background-color', cssColorValue(props.formBackgroundColor) || '#ffffff'),
    styleDeclaration('border-width', formBorderWidth(props.formBorderWidth)),
    'border-style:solid',
    styleDeclaration('border-color', cssColorValue(props.formBorderColor) || '#e5e7eb'),
    styleDeclaration('border-radius', formBorderRadius(props.formBorderRadius)),
  ].filter(Boolean).join(';');
  const allFields = Array.isArray(props.fields) ? props.fields : [];
  const activeStep = steps.length >= 2 ? steps[activeStepIndex] : null;
  const activeStepFieldIds = activeStep && Array.isArray(activeStep.fieldIds) && activeStep.fieldIds.length > 0
    ? new Set(activeStep.fieldIds.map((id) => String(id || '').trim()).filter(Boolean))
    : null;
  const visibleFields = activeStepFieldIds
    ? allFields.filter((field) => {
      if (!field || typeof field !== 'object') return false;
      if (field.type === 'hidden') return true;
      const fieldKey = String(field.fieldId || field.name || '').trim();
      return fieldKey !== '' && activeStepFieldIds.has(fieldKey);
    })
    : allFields;
  const fieldsHtml = visibleFields.map((field, index) => renderFormField(field, props, columns, index)).join('');
  const icon = safeMaterialIcon(props.submitIcon);
  const buttonWidthCandidate = statsGridLength(props.buttonWidth, '');
  const buttonWidth = /^(?:0|\d+(?:\.\d+)?(?:px|rem|em|%))$/u.test(buttonWidthCandidate) ? buttonWidthCandidate : '';
  const buttonJustifySelf = ['start', 'center', 'end', 'stretch'].includes(props.buttonJustifySelf)
    ? props.buttonJustifySelf : buttonWidth ? 'start' : '';
  const safeButtonLineHeight = statsGridLength(props.buttonLineHeight, '', 'px', true, 'line-height');
  const submitStyles = [
    'display:inline-flex', 'align-items:center', 'justify-content:center', 'gap:8px',
    styleDeclaration('grid-column', columns === 2 ? 'span 2' : ''),
    styleDeclaration('align-self', ['auto', 'stretch', 'flex-start', 'center', 'flex-end'].includes(props.buttonAlignSelf) ? props.buttonAlignSelf : 'flex-start'),
    styleDeclaration('width', buttonWidth),
    styleDeclaration('max-width', buttonWidth || buttonJustifySelf ? '100%' : ''),
    styleDeclaration('justify-self', buttonJustifySelf),
    styleDeclaration('margin-inline-start', buttonJustifySelf ? (['center', 'end'].includes(buttonJustifySelf) ? 'auto' : '0') : ''),
    styleDeclaration('margin-inline-end', buttonJustifySelf ? (['start', 'center'].includes(buttonJustifySelf) ? 'auto' : '0') : ''),
    styleDeclaration('min-height', cssValue(props.buttonMinHeight) || '48px'),
    styleDeclaration('padding', `${cssValue(props.buttonPaddingY) || '12px'} ${cssValue(props.buttonPaddingX) || '24px'}`),
    styleDeclaration('border-width', formBorderWidth(props.buttonBorderWidth) || '1px'), 'border-style:solid',
    styleDeclaration('border-color', cssColorValue(props.buttonBorderColor) || '#2563eb'), styleDeclaration('border-radius', formBorderRadius(props.buttonBorderRadius) || '8px'),
    styleDeclaration('background-color', cssColorValue(props.buttonBackgroundColor) || '#2563eb'), styleDeclaration('color', cssColorValue(props.buttonTextColor) || '#ffffff'),
    styleDeclaration('font-family', cssFontFamilyValue(props.buttonFontFamily) || 'inherit'), styleDeclaration('line-height', safeButtonLineHeight), styleDeclaration('font-size', cssValue(props.buttonFontSize) || '16px'), styleDeclaration('font-weight', formFontWeight(props.buttonFontWeight) || '600'),
  ].filter(Boolean).join(';');
  return `<form class="monteby-preview-form${columns === 2 ? ' monteby-preview-form--two-columns' : ''}"${safeIdentifier(props.formId) ? ` id="${escapeAttr(safeIdentifier(props.formId))}"` : ''}${steps.length > 0 ? ` data-steps="${steps.length}"` : ''} style="${escapeAttr(rootStyles)}"${diagnosticAttrs}>${stepsHtml}${fieldsHtml}<button type="button" style="${escapeAttr(submitStyles)}">${icon ? `<span class="material-symbols-rounded" aria-hidden="true" style="font-size:1.1em;line-height:1">${escapeHtml(icon)}</span>` : ''}${escapeHtml(safeTextValue(props.submitLabel, 'Send'))}</button></form>`;
}

function renderFormField(rawField, props, columns, index) {
  const field = rawField && typeof rawField === 'object' ? rawField : {};
  const type = ['text', 'email', 'tel', 'textarea', 'select', 'checkbox'].includes(field.type) ? field.type : 'text';
  const name = safeFieldName(field.name, index);
  const label = safeTextValue(field.label, '');
  const required = field.required === true;
  const column = columns === 2 && Number(field.columnSpan) === 2 ? 'span 2' : '';
  const safeLabelLineHeight = statsGridLength(props.labelLineHeight, '', 'px', true, 'line-height');
  const safeInputLineHeight = statsGridLength(props.inputLineHeight, '', 'px', true, 'line-height');
  const safeLabelLetterSpacing = formLetterSpacing(props.labelLetterSpacing);
  const labelStyle = `color:${cssColorValue(props.labelColor) || '#111827'};font-size:${cssValue(props.labelFontSize) || '14px'};font-weight:${formFontWeight(props.labelFontWeight) || '600'};font-family:${cssFontFamilyValue(props.labelFontFamily) || 'inherit'}${safeLabelLetterSpacing ? `;letter-spacing:${safeLabelLetterSpacing}` : ''};text-transform:${formTextTransform(props.labelTextTransform)}${safeLabelLineHeight ? `;line-height:${safeLabelLineHeight}` : ''}`;
  const controlStyle = `width:100%;height:${cssValue(props.inputHeight) || 'auto'};padding:${statsGridLength(props.inputPaddingTop, '14px')} ${statsGridLength(props.inputPaddingRight, '16px')} ${statsGridLength(props.inputPaddingBottom, '14px')} ${statsGridLength(props.inputPaddingLeft, '16px')};border:${formBorderWidth(props.inputBorderWidth) || '1px'} solid ${cssColorValue(props.inputBorderColor) || '#e5e7eb'};border-radius:${formBorderRadius(props.inputBorderRadius) || '12px'};background-color:${cssColorValue(props.inputBgColor) || '#ffffff'};color:${cssColorValue(props.inputColor) || '#111827'};font-size:${cssValue(props.inputFontSize) || '16px'};font-family:${cssFontFamilyValue(props.inputFontFamily) || 'inherit'};font-weight:${formFontWeight(props.inputFontWeight) || '400'}${safeInputLineHeight ? `;line-height:${safeInputLineHeight}` : ''};--monteby-preview-form-focus-color:${cssColorValue(props.inputFocusColor) || '#2563eb'}`;
  const mark = required ? `<span aria-hidden="true" style="color:${escapeAttr(cssColorValue(props.requiredColor) || '#ef4444')}">*</span>` : '';
  if (type === 'checkbox') {
    const linkText = safeTextValue(field.linkText, '');
    const linkUrl = safeUrlValue(field.linkUrl, BUTTON_URL_SCHEMES);
    const link = linkText ? (linkUrl ? `<a href="${escapeAttr(linkUrl)}">${escapeHtml(linkText)}</a>` : escapeHtml(linkText)) : '';
    return `<label style="display:flex;align-items:flex-start;gap:${escapeAttr(cssValue(props.fieldGap) || '6px')};line-height:1.5;grid-column:${escapeAttr(column || 'auto')};${escapeAttr(labelStyle)}"><input class="monteby-preview-form-control" type="checkbox" name="${escapeAttr(name)}"${required ? ' required' : ''} style="width:${escapeAttr(cssValue(props.checkboxSize) || '16px')};height:${escapeAttr(cssValue(props.checkboxSize) || '16px')};border:1px solid ${escapeAttr(cssColorValue(props.checkboxBorderColor) || '#d1d5db')};border-radius:${escapeAttr(formBorderRadius(props.checkboxBorderRadius) || '4px')};flex:0 0 auto"><span>${escapeHtml(label)}${label && link ? ' ' : ''}${link}${mark}</span></label>`;
  }
  const wrapStart = `<div style="display:flex;flex-direction:column;gap:${escapeAttr(cssValue(props.fieldGap) || '6px')};${column ? `grid-column:${escapeAttr(column)};` : ''}">`;
  const labelHtml = label ? `<label style="${escapeAttr(labelStyle)}">${escapeHtml(label)}${mark}</label>` : '';
  const placeholder = escapeAttr(safeTextValue(field.placeholder, ''));
  if (type === 'textarea') {
    const rows = Math.max(2, Math.min(30, Math.floor(Number(field.rows) || 5)));
    const dimensions = [['textareaHeight', 'height'], ['textareaMinHeight', 'min-height']].map(([prop, css]) => {
      const value = statsGridLength(props[prop], '');
      return /^(?:0|\d+(?:\.\d+)?(?:px|rem|em))$/u.test(value) ? styleDeclaration(css, value) : '';
    }).filter(Boolean).join(';');
    return `${wrapStart}${labelHtml}<textarea class="monteby-preview-form-control" name="${escapeAttr(name)}" rows="${rows}" placeholder="${placeholder}"${required ? ' required' : ''} style="${escapeAttr(controlStyle)}${dimensions ? `;${escapeAttr(dimensions)}` : ''};resize:vertical"></textarea></div>`;
  }
  if (type === 'select') {
    const options = formOptions(field.options);
    return `${wrapStart}${labelHtml}<select class="monteby-preview-form-control" name="${escapeAttr(name)}"${required ? ' required' : ''} style="${escapeAttr(controlStyle)}">${placeholder ? `<option value="">${placeholder}</option>` : ''}${options.map((option) => `<option value="${escapeAttr(option.value)}">${escapeHtml(option.label)}</option>`).join('')}</select></div>`;
  }
  return `${wrapStart}${labelHtml}<input class="monteby-preview-form-control" type="${type}" name="${escapeAttr(name)}" placeholder="${placeholder}"${required ? ' required' : ''} style="${escapeAttr(controlStyle)}"></div>`;
}

function statsGridLength(value, fallback, defaultUnit = 'px', allowUnitless = false, tokenKind = 'length') {
  const candidate = value ?? fallback;
  if (typeof candidate === 'number') {
    if (!Number.isFinite(candidate) || (tokenKind === 'line-height' && candidate < 0)) {
      return fallback;
    }
    return allowUnitless || candidate === 0 ? String(candidate) : `${candidate}${defaultUnit}`;
  }
  if (typeof candidate !== 'string') {
    return fallback;
  }

  const raw = candidate.trim();
  if (tokenKind === 'line-height') {
    return /^(?:\d+(?:\.\d+)?(?:px|rem|em)?|var\(--monteby-token-typography-line-height\)|var\(--gcb-typo-[a-z0-9_-]+-line-height\))$/.test(raw)
      ? raw
      : fallback;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    return allowUnitless || raw === '0' ? raw : `${raw}${defaultUnit}`;
  }
  return /^-?\d+(?:\.\d+)?(?:px|rem|em|vh|dvh|svh|lvh|vw|vmin|vmax|%|ch)$/.test(raw) ? raw : fallback;
}

function renderElement(tag, props, children, extraAttrs = '', forceBorderBox = false) {
  const anchorId = safeIdentifier(props.anchorId);
  const idAttr = anchorId ? ` id="${escapeAttr(anchorId)}"` : '';
  const className = classNameFromProps(props);
  const classAttr = className ? ` class="${escapeAttr(className)}"` : '';
  const style = [
    forceBorderBox ? styleDeclaration('box-sizing', 'border-box') : '',
    styleFromProps(props),
  ].filter(Boolean).join(';');
  const styleAttr = style ? ` style="${escapeAttr(style)}"` : '';
  return `<${tag}${idAttr}${classAttr}${styleAttr}${extraAttrs}>${children}</${tag}>`;
}

function classNameFromProps(props) {
  const classes = [];
  if (props.responsiveStack === 'tablet') {
    classes.push('monteby-stack-tablet');
  } else if (props.responsiveStack === 'mobile') {
    classes.push('monteby-stack-mobile');
  }
  if (props.responsiveDisplay === 'hide-mobile') {
    classes.push('monteby-hide-mobile');
  } else if (props.responsiveDisplay === 'hide-tablet-down') {
    classes.push('monteby-hide-tablet-down');
  } else if (props.responsiveDisplay === 'show-mobile-only') {
    classes.push('monteby-show-mobile-only');
  } else if (props.responsiveDisplay === 'show-tablet-down-only') {
    classes.push('monteby-show-tablet-down-only');
  }
  if (props.sticky === true && props.stickyResetAt === 'tablet') {
    classes.push('monteby-sticky-reset-tablet');
  } else if (props.sticky === true && props.stickyResetAt === 'mobile') {
    classes.push('monteby-sticky-reset-mobile');
  }
  return classes.join(' ');
}

function styleFromProps(props) {
  const styles = [];
  const backgroundColor = props.backgroundColor || props.background;
  const gridTemplateColumns = gridTemplateColumnsFromProps(props);
  const gridTemplateRows = GRID_ROWS.get(String(props.gridTemplateRows || '')) || cssValue(props.gridTemplateRows);
  const paddingTop = props.paddingTop || props.paddingY;
  const paddingRight = props.paddingRight || props.paddingX;
  const paddingBottom = props.paddingBottom || props.paddingY;
  const paddingLeft = props.paddingLeft || props.paddingX;
  const background = backgroundLayerStyles(props);

  styles.push(
    styleDeclaration('margin-top', cssValue(props.marginTop)),
    styleDeclaration('margin-right', cssValue(props.marginRight) || '0'),
    styleDeclaration('margin-bottom', cssValue(props.marginBottom)),
    styleDeclaration('margin-left', cssValue(props.marginLeft) || '0'),
    styleDeclaration('background-color', cssValue(backgroundColor)),
    styleDeclaration('background-image', background.image),
    styleDeclaration('background-size', background.size),
    styleDeclaration('background-position', background.position),
    styleDeclaration('background-position-x', background.layerCount > 1 ? '' : cssValue(props.backgroundPositionX)),
    styleDeclaration('background-position-y', background.layerCount > 1 ? '' : cssValue(props.backgroundPositionY)),
    styleDeclaration('background-repeat', background.repeat),
    styleDeclaration('display', displayValue(props)),
    styleDeclaration('gap', cssValue(props.gap)),
    styleDeclaration('row-gap', cssValue(props.rowGap)),
    styleDeclaration('column-gap', cssValue(props.columnGap)),
    styleDeclaration('width', cssValue(props.width)),
    styleDeclaration('max-width', cssValue(props.maxWidth)),
    styleDeclaration('min-width', cssValue(props.minWidth)),
    styleDeclaration('height', cssValue(props.height)),
    styleDeclaration('min-height', cssValue(props.minHeight)),
    styleDeclaration('max-height', cssValue(props.maxHeight)),
    styleDeclaration('flex-basis', cssValue(props.flexBasis)),
    styleDeclaration('flex-grow', cssNumber(props.flexGrow)),
    styleDeclaration('flex-shrink', cssNumber(props.flexShrink)),
    styleDeclaration('grid-template-columns', gridTemplateColumns.base),
    styleDeclaration('grid-template-rows', gridTemplateRows),
    styleDeclaration('grid-column', gridPlacement(props.gridColumnStart, props.gridColumnSpan)),
    styleDeclaration('grid-row', gridPlacement(props.gridRowStart, props.gridRowSpan)),
    styleDeclaration('flex-direction', cssValue(props.flexDirection)),
    styleDeclaration('flex-wrap', cssValue(props.flexWrap) || (props.layoutDisplay === 'flex' ? 'nowrap' : '')),
    styleDeclaration('justify-content', cssValue(props.justifyContent)),
    styleDeclaration('align-items', cssValue(props.alignItems)),
    styleDeclaration('align-self', cssValue(props.alignSelf)),
    styleDeclaration('position', props.sticky === true ? 'sticky' : ''),
    styleDeclaration('top', props.sticky === true ? cssValue(props.stickyTop) || '0px' : ''),
    styleDeclaration('padding-top', cssValue(paddingTop)),
    styleDeclaration('padding-right', cssValue(paddingRight)),
    styleDeclaration('padding-bottom', cssValue(paddingBottom)),
    styleDeclaration('padding-left', cssValue(paddingLeft)),
    styleDeclaration('border-radius', cssValue(props.borderRadius)),
    styleDeclaration('border-width', cssValue(props.borderWidth)),
    styleDeclaration('border-color', cssValue(props.borderColor)),
    styleDeclaration('border-style', props.borderWidth || props.borderColor ? 'solid' : ''),
    styleDeclaration('box-shadow', boxShadowValue(props.boxShadow, props)),
    styleDeclaration('font-size', cssValue(props.fontSize)),
    styleDeclaration('line-height', cssValue(props.lineHeight)),
    styleDeclaration('font-weight', cssValue(props.fontWeight)),
    styleDeclaration('font-family', cssFontFamilyValue(props.fontFamily)),
    styleDeclaration('letter-spacing', cssValue(props.letterSpacing)),
    styleDeclaration('text-transform', cssValue(props.textTransform)),
    styleDeclaration('text-align', cssValue(props.textAlign)),
    styleDeclaration('color', cssValue(props.textColor || props.color)),
    styleDeclaration('text-decoration', cssValue(props.textDecoration)),
    styleDeclaration('object-fit', cssValue(props.objectFit)),
    styleDeclaration('object-position', cssValue(props.objectPosition)),
    styleDeclaration('aspect-ratio', cssValue(props.aspectRatio)),
    styleDeclaration('overflow', cssValue(props.overflow))
  );

  styles.push(...responsiveCustomProperties(props));
  return styles.filter(Boolean).join(';');
}

function displayValue(props) {
  if (props.buttonDisplay) {
    return cssValue(props.buttonDisplay);
  }
  if (props.display) {
    return cssValue(props.display);
  }
  if (props.layoutDisplay) {
    return cssValue(props.layoutDisplay);
  }
  return '';
}

function responsiveCustomProperties(props) {
  const rules = [];
  for (const [prop, cssName] of [
    ['fontSizeTablet', '--monteby-font-size-tablet'],
    ['fontSizeMobile', '--monteby-font-size-mobile'],
    ['minHeightTablet', '--monteby-min-height-tablet'],
    ['minHeightMobile', '--monteby-min-height-mobile'],
    ['paddingTopTablet', '--monteby-padding-top-tablet'],
    ['paddingRightTablet', '--monteby-padding-right-tablet'],
    ['paddingBottomTablet', '--monteby-padding-bottom-tablet'],
    ['paddingLeftTablet', '--monteby-padding-left-tablet'],
    ['paddingTopMobile', '--monteby-padding-top-mobile'],
    ['paddingRightMobile', '--monteby-padding-right-mobile'],
    ['paddingBottomMobile', '--monteby-padding-bottom-mobile'],
    ['paddingLeftMobile', '--monteby-padding-left-mobile'],
    ['marginTopTablet', '--monteby-margin-top-tablet'],
    ['marginBottomTablet', '--monteby-margin-bottom-tablet'],
    ['marginLeftTablet', '--monteby-margin-left-tablet'],
    ['marginTopMobile', '--monteby-margin-top-mobile'],
    ['marginBottomMobile', '--monteby-margin-bottom-mobile'],
    ['marginLeftMobile', '--monteby-margin-left-mobile'],
    ['gapTablet', '--monteby-gap-tablet'],
    ['gapMobile', '--monteby-gap-mobile'],
    ['maxWidthTablet', '--monteby-max-width-tablet'],
    ['maxWidthMobile', '--monteby-max-width-mobile'],
    ['lineHeightTablet', '--monteby-line-height-tablet'],
    ['lineHeightMobile', '--monteby-line-height-mobile'],
    ['textAlignTablet', '--monteby-text-align-tablet'],
    ['textAlignMobile', '--monteby-text-align-mobile'],
    ['backgroundPositionXTablet', '--monteby-background-position-x-tablet'],
    ['backgroundPositionYTablet', '--monteby-background-position-y-tablet'],
    ['backgroundPositionXMobile', '--monteby-background-position-x-mobile'],
    ['backgroundPositionYMobile', '--monteby-background-position-y-mobile'],
    ['flexDirectionTablet', '--monteby-flex-direction-tablet'],
    ['flexDirectionMobile', '--monteby-flex-direction-mobile'],
    ['flexWrapTablet', '--monteby-flex-wrap-tablet'],
    ['flexWrapMobile', '--monteby-flex-wrap-mobile'],
    ['justifyContentTablet', '--monteby-justify-content-tablet'],
    ['justifyContentMobile', '--monteby-justify-content-mobile'],
    ['alignItemsTablet', '--monteby-align-items-tablet'],
    ['alignItemsMobile', '--monteby-align-items-mobile'],
  ]) {
    const value = cssValue(props[prop]);
    if (value) {
      rules.push(styleDeclaration(cssName, value));
    }
  }

  const gridTemplateColumns = gridTemplateColumnsFromProps(props);
  if (gridTemplateColumns.responsive) {
    rules.push(
      styleDeclaration('--monteby-grid-template-columns-tablet', gridTemplateColumns.tablet || 'none'),
      styleDeclaration('--monteby-grid-template-columns-mobile', gridTemplateColumns.mobile || 'none')
    );
  }

  for (const [axis, cssAxis] of [['Column', 'column'], ['Row', 'row']]) {
    let start = cssGridLineValue(props[`grid${axis}Start`]);
    let span = cssGridSpanValue(props[`grid${axis}Span`]);
    for (const viewport of ['Tablet', 'Mobile']) {
      const viewportStart = cssGridLineValue(props[`grid${axis}Start${viewport}`]);
      const viewportSpan = cssGridSpanValue(props[`grid${axis}Span${viewport}`]);
      start = viewportStart || start;
      span = viewportSpan || span;
      if (viewportStart || viewportSpan) {
        rules.push(styleDeclaration(`--monteby-grid-${cssAxis}-${viewport.toLowerCase()}`, gridPlacement(start, span)));
      }
    }
  }
  return rules;
}

function gridTemplateColumnsFromProps(props) {
  const safeToken = (value) => {
    const token = String(value || '').trim();
    return token === 'two-proportional' || GRID_COLUMNS.has(token) ? token : '';
  };
  const safePercent = (value, fallback = '') => {
    if ((typeof value !== 'number' && typeof value !== 'string')
      || (typeof value === 'string' && value.trim() === '')) {
      return fallback;
    }
    const number = Number(value);
    return Number.isFinite(number)
      ? String(Math.round(Math.min(Math.max(number, 10), 90)))
      : fallback;
  };
  const resolve = (token, percent) => token === 'two-proportional'
    ? `minmax(0,${percent}fr) minmax(0,${100 - Number(percent)}fr)`
    : GRID_COLUMNS.get(token) || '';

  const baseToken = safeToken(props.gridTemplateColumns);
  const tabletToken = safeToken(props.gridTemplateColumnsTablet);
  const mobileToken = safeToken(props.gridTemplateColumnsMobile);
  const effectiveTabletToken = tabletToken || baseToken;
  const effectiveMobileToken = mobileToken || effectiveTabletToken;
  const basePercent = safePercent(props.gridFirstColumnPercent, '50');
  const tabletPercent = safePercent(props.gridFirstColumnPercentTablet, basePercent);
  const mobilePercent = safePercent(props.gridFirstColumnPercentMobile, tabletPercent);
  const responsive = Boolean(
    tabletToken
    || mobileToken
    || (safePercent(props.gridFirstColumnPercentTablet) && effectiveTabletToken === 'two-proportional')
    || (safePercent(props.gridFirstColumnPercentMobile) && effectiveMobileToken === 'two-proportional')
  );

  return {
    base: resolve(baseToken, basePercent),
    tablet: resolve(effectiveTabletToken, tabletPercent),
    mobile: resolve(effectiveMobileToken, mobilePercent),
    responsive,
  };
}

function styleDeclaration(name, value) {
  return value ? `${name}:${value}` : '';
}

function backgroundLayerV2Entry(layer) {
  if (!layer || typeof layer !== 'object') return null;
  const kind = String(layer.type || layer.kind || '').toLowerCase();
  if (kind === 'image') {
    const img = backgroundUrlValue(layer.image || layer.src || layer.url);
    if (!img) return null;
    return {
      image: img,
      size: cssValue(layer.size) || 'cover',
      position: cssValue(layer.position) || 'center',
      repeat: cssValue(layer.repeat) || 'no-repeat',
    };
  }
  if (kind === 'solid' || kind === 'color' || kind === 'colorwash') {
    const c = cssColorValue(layer.color1 || layer.color);
    if (!c) return null;
    return { image: `linear-gradient(${c},${c})`, size: 'auto', position: 'center', repeat: 'no-repeat' };
  }
  if (kind === 'linear' || kind === 'linear-gradient' || kind === 'gradient' || kind === 'radial' || kind === 'radial-gradient') {
    const flatStops = [];
    for (let index = 1; index <= 5; index += 1) {
      const c = cssColorValue(layer[`color${index}`]);
      if (!c) break;
      const rawStop = layer[`color${index}Stop`];
      let stopPos = '';
      if (typeof rawStop === 'number' && Number.isFinite(rawStop)) {
        stopPos = `${rawStop}%`;
      } else if (typeof rawStop === 'string' && rawStop.trim() !== '') {
        const trimmed = rawStop.trim();
        stopPos = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed) ? `${trimmed}%` : (cssValue(trimmed) || '');
      }
      flatStops.push(stopPos ? `${c} ${stopPos}` : c);
    }
    const rawStops = flatStops.length >= 2
      ? flatStops
      : (Array.isArray(layer.stops)
        ? layer.stops.map((stop) => {
          if (typeof stop === 'string') return cssColorValue(stop);
          const c = cssColorValue(stop?.color);
          if (!c) return '';
          const pos = typeof stop?.position === 'number' ? `${stop.position}%` : cssValue(stop?.position);
          return pos ? `${c} ${pos}` : c;
        }).filter(Boolean)
        : [cssColorValue(layer.color1 || layer.from), cssColorValue(layer.color2 || layer.to)].filter(Boolean));
    if (rawStops.length < 2) return null;
    if (kind === 'radial' || kind === 'radial-gradient') {
      const shape = ['circle', 'ellipse'].includes(layer.shape) ? layer.shape : 'ellipse';
      const posX = cssValue(layer.positionX);
      const posY = cssValue(layer.positionY);
      const pos = (posX || posY) ? `${posX || '50%'} ${posY || '50%'}` : (cssValue(layer.position) || '50% 50%');
      return {
        image: `radial-gradient(${shape} at ${pos}, ${rawStops.join(', ')})`,
        size: cssValue(layer.size) || 'auto',
        position: 'center',
        repeat: 'no-repeat',
      };
    }
    const angle = Number.isFinite(Number(layer.angle)) ? `${Number(layer.angle)}deg` : '180deg';
    return {
      image: `linear-gradient(${angle}, ${rawStops.join(', ')})`,
      size: cssValue(layer.size) || 'auto',
      position: cssValue(layer.position) || 'center',
      repeat: 'no-repeat',
    };
  }
  return null;
}

function backgroundLayerStyles(props) {
  const layers = [];
  if (Number(props.backgroundModelVersion) === 2 && Array.isArray(props.backgroundLayers) && props.backgroundLayers.length > 0) {
    for (const rawLayer of props.backgroundLayers) {
      const parsed = backgroundLayerV2Entry(rawLayer);
      if (parsed) layers.push(parsed);
    }
  }
  const overlay = backgroundOverlayValue(props.backgroundOverlay);
  const image = backgroundUrlValue(props.backgroundImage);

  if (overlay && image) {
    layers.push({
      image: overlay,
      size: 'auto',
      position: 'center',
      repeat: 'no-repeat',
    });
  }
  if (image) {
    layers.push({
      image,
      size: cssValue(props.backgroundSize),
      position: backgroundPositionValue(props),
      repeat: cssValue(props.backgroundRepeat),
    });
  }
  if (!image && props.backgroundType === 'gradient') {
    const accent = radialAccentValue(props);
    const gradient = gradientValue(props);
    if (accent) {
      layers.push({
        image: accent,
        size: 'auto',
        position: 'center',
        repeat: 'no-repeat',
      });
    }
    if (gradient) {
      layers.push({
        image: gradient,
        size: 'auto',
        position: 'center',
        repeat: 'no-repeat',
      });
    }
  }

  return {
    image: layers.map((layer) => layer.image).join(','),
    size: layeredBackgroundValue(layers, 'size'),
    position: layeredBackgroundValue(layers, 'position'),
    repeat: layeredBackgroundValue(layers, 'repeat'),
    layerCount: layers.length,
  };
}

function layeredBackgroundValue(layers, key) {
  if (layers.length === 0) {
    return '';
  }

  if (layers.length === 1) {
    return layers[0][key] || '';
  }

  const fallback = key === 'repeat' ? 'repeat' : key === 'position' ? 'center' : 'auto';
  return layers.map((layer) => layer[key] || fallback).join(',');
}

function backgroundPositionValue(props) {
  const explicit = cssValue(props.backgroundPosition);
  if (explicit) {
    return explicit;
  }

  const x = cssValue(props.backgroundPositionX);
  const y = cssValue(props.backgroundPositionY);
  return x || y ? `${x || '50%'} ${y || '50%'}` : '';
}

function backgroundUrlValue(value) {
  const url = safeUrlValue(value, BACKGROUND_MEDIA_URL_SCHEMES);
  if (!url || hasUnsafeCssSyntax(url) || /["']/.test(url)) {
    return '';
  }
  return `url("${url}")`;
}

function backgroundOverlayValue(value) {
  const color = cssColorValue(value);
  return color ? `linear-gradient(${color},${color})` : '';
}

function radialAccentValue(props) {
  if (props.backgroundAccentType !== 'radial') {
    return '';
  }

  const color1 = cssColorValue(props.backgroundAccentColor1);
  const color2 = cssColorValue(props.backgroundAccentColor2) || 'transparent';
  if (!color1) {
    return '';
  }

  const x = cssValue(props.backgroundAccentPositionX) || '50%';
  const y = cssValue(props.backgroundAccentPositionY) || '50%';
  const size = cssValue(props.backgroundAccentSize) || '50%';
  return `radial-gradient(circle at ${x} ${y},${color1} 0,${color2} ${size})`;
}

function gradientValue(props) {
  const color1 = cssColorValue(props.gradientColor1);
  const color2 = cssColorValue(props.gradientColor2);
  if (!color1 || !color2) {
    return '';
  }

  if (props.gradientType === 'radial') {
    return `radial-gradient(circle,${color1},${color2})`;
  }

  return `linear-gradient(${gradientAngleValue(props.gradientAngle)},${color1},${color2})`;
}

function gradientAngleValue(value) {
  const angle = typeof value === 'number' ? value : Number(String(value || '').trim());
  return Number.isFinite(angle) && angle >= 0 && angle <= 360 ? `${angle}deg` : '135deg';
}

function cssColorValue(value) {
  const css = cssValue(value);
  if (!css || /url\s*\(/i.test(css)) {
    return '';
  }
  return css;
}

function gridPlacement(start, span) {
  const normalizedStart = cssGridLineValue(start);
  const normalizedSpan = cssGridSpanValue(span);
  if (normalizedStart && normalizedSpan) {
    return `${normalizedStart} / span ${normalizedSpan}`;
  }
  if (normalizedStart) {
    return normalizedStart;
  }
  if (normalizedSpan) {
    return `span ${normalizedSpan}`;
  }
  return '';
}

function cssGridLineValue(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : '';
}

function cssGridSpanValue(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : '';
}

function boxShadowValue(value, props = {}) {
  const color = cssColorValue(props.boxShadowColor);
  if (color) {
    const rules = [
      [props.boxShadowOffsetX, '0px', -9999, Number.POSITIVE_INFINITY],
      [props.boxShadowOffsetY, '8px', -9999, Number.POSITIVE_INFINITY],
      [props.boxShadowBlur, '24px', 0, 2000],
      [props.boxShadowSpread, '0px', -9999, 9999],
    ];
    const lengths = rules.map(([rawValue, fallback, min, max]) => {
      const normalized = cssValue(rawValue) || fallback;
      const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(px|rem|em)$/iu.exec(normalized === '0' ? '0px' : normalized);
      const number = match ? Number(match[1]) : NaN;
      return match && Number.isFinite(number) && number >= min && number <= max
        ? `${match[1]}${match[2]}`
        : '';
    });
    if (lengths.every(Boolean)) {
      return `${props.boxShadowInset === true ? 'inset ' : ''}${lengths.join(' ')} ${color}`;
    }
  }
  return SHADOWS.get(String(value || '')) || cssValue(value);
}

function cssNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : cssValue(value);
}

function cssFontFamilyValue(value, primaryOnly = false) {
  if (typeof value !== 'string') {
    return '';
  }

  const systemStack = SYSTEM_FONT_STACKS.get(value.trim());
  const input = systemStack || value;

  const families = [];
  let family = '';
  let quote = '';
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quote) {
      family += character;
      if (character === '\\') {
        if (index + 1 >= input.length) return '';
        family += input[index += 1];
        continue;
      }
      if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'") {
      if (family.trim() === '') quote = character;
      family += character;
      continue;
    }
    if (character === ',') {
      if (family.trim() !== '') families.push(family.trim());
      family = '';
      continue;
    }
    family += character;
  }
  if (quote) return '';
  if (family.trim() !== '') families.push(family.trim());

  if (families.length === 0) {
    return '';
  }

  const normalized = [];
  for (const family of families) {
    const quote = family[0];
    const quoted = (quote === '"' || quote === "'") && family[family.length - 1] === quote;
    const rawName = (quoted ? family.slice(1, -1).trim() : family).replace(/_/g, ' ');
    if (/\\(?!["'\\])/u.test(rawName)) return '';
    const name = rawName.replace(/\\(["'\\])/gu, '$1');
    if (!name || !/^[\p{L}\p{M}\p{N} _.,'"-]+$/u.test(name)) {
      return '';
    }
    const escapedName = name.replace(/\\/gu, '\\\\').replace(/"/gu, '\\"');
    normalized.push(quoted || /[ .,'"]/u.test(name) ? `"${escapedName}"` : name);
  }

  if (primaryOnly) return normalized[0].startsWith('"') ? normalized[0] : `"${normalized[0]}"`;

  if (normalized.length === 1 && !NON_GOOGLE_FONT_NAMES.has(normalized[0].replace(/"/g, '').toLowerCase())) {
    normalized.push('sans-serif');
  }

  return normalized.join(',');
}

function cssValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed || hasUnsafeCssSyntax(trimmed)) {
    return '';
  }
  return trimmed;
}

function safeUrlValue(value, allowedSchemes) {
  if (typeof value !== 'string') {
    return '';
  }

  const trimmed = value.trim();
  if (!trimmed || CONTROL_CHARACTER_PATTERN.test(trimmed)) {
    return '';
  }

  const scheme = trimmed.match(URL_SCHEME_PATTERN);
  if (scheme && !allowedSchemes.has(scheme[1].toLowerCase())) {
    return '';
  }

  return trimmed;
}

function safeExpertHref(value, absoluteOnly = false) {
  if (typeof value !== 'string' || /[\u0000-\u0020\u007f]/.test(value)) {
    return '';
  }
  const href = value.trim();
  if (!href) {
    return '';
  }
  const allowed = absoluteOnly
    ? /^https?:\/\//i.test(href)
    : /^(?:https?:\/\/|\/|\.\.?\/|\?|mailto:|tel:|#)/i.test(href);
  return allowed ? href : '';
}

function safeExpertImageSource(value) {
  if (typeof value !== 'string' || /[\u0000-\u0020\u007f]/.test(value)) {
    return '';
  }
  const source = value.trim();
  return /^(?:https?:\/\/|\/|\.\.?\/|data:image\/(?:png|jpe?g|gif|webp|svg\+xml|avif)[;,])/i.test(source)
    ? source
    : '';
}

function normalizeExpertDate(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const candidate = value.trim();
  const match = /^([1-9][0-9]{3})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.exec(candidate);
  if (!match) {
    return '';
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? candidate
    : '';
}

function safeTextValue(value, fallback = '') {
  if (typeof value !== 'string' || CONTROL_CHARACTER_PATTERN.test(value)) {
    return fallback;
  }
  return value.replace(/^ +| +$/gu, '');
}

function safeMaterialIcon(value) {
  const icon = safeTextValue(value);
  return /^[a-z][a-z0-9_]{0,63}$/.test(icon) ? icon : '';
}

function safeIdentifier(value) {
  const identifier = safeTextValue(value);
  return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(identifier) ? identifier : '';
}

function safeFieldName(value, index) {
  return safeIdentifier(value) || `field_${index + 1}`;
}

function formOptions(value) {
  if (typeof value !== 'string') {
    return [];
  }
  return value.split(/\r?\n/).map((line) => {
    const [rawLabel, ...rawValue] = line.split('|');
    const label = safeTextValue(rawLabel);
    const valuePart = safeTextValue(rawValue.join('|'));
    if (!label || (valuePart && !/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,127}$/.test(valuePart))) {
      return null;
    }
    return { label, value: valuePart || label };
  }).filter(Boolean);
}

function formBorderWidth(value) {
  return new Map([['border', '1px'], ['border-2', '2px'], ['border-4', '4px'], ['border-8', '8px']]).get(String(value || '').trim()) || cssValue(value);
}

function formBorderRadius(value) {
  return new Map([['rounded-sm', '0.125rem'], ['rounded', '0.25rem'], ['rounded-lg', '0.5rem'], ['rounded-xl', '0.75rem'], ['rounded-2xl', '1rem'], ['rounded-full', '9999px']]).get(String(value || '').trim()) || cssValue(value);
}

function formFontWeight(value) {
  const token = String(value || '').trim();
  const mapped = new Map([['font-thin', '100'], ['font-extralight', '200'], ['font-light', '300'], ['font-normal', '400'], ['font-medium', '500'], ['font-semibold', '600'], ['font-bold', '700'], ['font-extrabold', '800'], ['font-black', '900']]).get(token);
  return mapped || (/^(?:normal|bold|bolder|lighter|[1-9]00)$/.test(token) ? token : '');
}

function formLetterSpacing(value) {
  return new Map([['tracking-tighter', '-0.05em'], ['tracking-tight', '-0.025em'], ['tracking-normal', '0'], ['tracking-wide', '0.025em'], ['tracking-wider', '0.05em'], ['tracking-widest', '0.1em']]).get(String(value || '').trim()) || '';
}

function formTextTransform(value) {
  return ['uppercase', 'lowercase', 'capitalize'].includes(String(value || '').trim()) ? String(value).trim() : 'none';
}

function hasUnsafeCssSyntax(value) {
  return CONTROL_CHARACTER_PATTERN.test(value)
    || /[;<>{}\\]/.test(value)
    || /\/\*|\*\//.test(value)
    || UNSAFE_CSS_PAYLOAD_PATTERN.test(value);
}

function textProp(props) {
  return String(props.text || props.content || props.children || '');
}

function safeHeadingTag(value) {
  return ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div'].includes(value) ? value : 'h2';
}

function safeExpertHeadingTag(value) {
  return ['h2', 'h3', 'h4', 'h5', 'h6'].includes(value) ? value : 'h2';
}

function safeSectionTag(value) {
  return ['section', 'header', 'footer', 'main', 'aside', 'nav'].includes(value) ? value : 'section';
}

function safeContainerTag(value) {
  return ['div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'a'].includes(value)
    ? value
    : 'div';
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

function baseCss() {
  return [
    '*,*::before,*::after{box-sizing:border-box}',
    'body{margin:0;background:#f7f7f4;color:#111;font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}',
    '.monteby-preview{width:100%;overflow:hidden}',
    '.monteby-preview p,.monteby-preview h1,.monteby-preview h2,.monteby-preview h3,.monteby-preview h4,.monteby-preview h5,.monteby-preview h6{margin-top:0;margin-bottom:0}',
    '@media (max-width:900px){.monteby-preview-section__inner{--monteby-section-inner-padding-x:var(--monteby-section-inner-padding-x-tablet)!important}}',
    '@media (max-width:767px){.monteby-preview-section__inner{--monteby-section-inner-padding-x:var(--monteby-section-inner-padding-x-mobile)!important}}',
    '@media (max-width:900px){.gotoweb-margin-left--responsive{margin-left:var(--gotoweb-margin-left-tablet,var(--gotoweb-margin-left-base))!important}}',
    '@media (max-width:767px){.gotoweb-margin-left--responsive{margin-left:var(--gotoweb-margin-left-mobile,var(--gotoweb-margin-left-tablet,var(--gotoweb-margin-left-base)))!important}}',
    '.monteby-preview a{cursor:pointer}',
    '.material-symbols-rounded{font-family:"Material Symbols Rounded";font-weight:normal;font-style:normal;font-size:24px;line-height:1;letter-spacing:normal;text-transform:none;display:inline-block;white-space:nowrap;word-wrap:normal;direction:ltr;-webkit-font-feature-settings:"liga";font-feature-settings:"liga";-webkit-font-smoothing:antialiased;vertical-align:middle;font-variation-settings:"FILL" 0,"wght" 500,"GRAD" 0,"opsz" 24}',
    'img{display:block}',
    '.monteby-preview-form-control:focus{outline:2px solid var(--monteby-preview-form-focus-color,#2563eb);outline-offset:2px}',
    '.monteby-preview-form textarea{min-height:120px;resize:vertical}',
    '.gotoweb-tabs{min-width:0}.gotoweb-tabs__bar{min-width:0}.gotoweb-tabs__bar button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}.gotoweb-tabs__bar button[aria-selected="true"]{color:var(--monteby-tabs-active-color,#fff)!important;background-color:var(--monteby-tabs-active-background,#18181b)!important;border-color:var(--monteby-tabs-active-border-color,transparent)!important;border-width:var(--monteby-tabs-active-border-width,0)!important}.gotoweb-tabs__bar button[aria-selected="true"] .gotoweb-tabs__tab-meta{color:var(--monteby-tabs-active-meta-color,currentColor)!important}.gotoweb-tabs__panel[hidden]{display:none!important}.gotoweb-tabs__panel,.gotoweb-tabs__content,.gotoweb-tabs__image{min-width:0}',
    '@media (max-width:1023px){.gotoweb-tabs[data-panel-stack-at="tablet"] .gotoweb-tabs__panel--with-image{grid-template-columns:minmax(0,1fr)!important}}',
    '@media (min-width:768px) and (max-width:1023px){.gotoweb-tabs[data-tabs-responsive].gotoweb-tabs--vertical{grid-template-columns:minmax(0,var(--gotoweb-tabs-tab-bar-width-tablet,var(--gotoweb-tabs-tab-bar-width-base,320px))) minmax(0,1fr)!important}.gotoweb-tabs[data-tabs-responsive]>.gotoweb-tabs__bar{width:var(--gotoweb-tabs-tab-bar-width-tablet,var(--gotoweb-tabs-tab-bar-width-base,100%))!important}.gotoweb-tabs[data-tabs-responsive]>.gotoweb-tabs__bar>button{width:var(--gotoweb-tabs-tab-width-tablet,var(--gotoweb-tabs-tab-width-base,auto))!important;min-height:var(--gotoweb-tabs-tab-min-height-tablet,var(--gotoweb-tabs-tab-min-height-base,44px))!important;font-size:var(--gotoweb-tabs-tab-font-size-tablet,var(--gotoweb-tabs-tab-font-size-base,inherit))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__panel{padding:var(--gotoweb-tabs-panel-padding-tablet,var(--gotoweb-tabs-panel-padding-base,20px))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__panel--with-image{gap:var(--gotoweb-tabs-panel-gap-tablet,var(--gotoweb-tabs-panel-gap-base,24px))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__content{padding-top:var(--gotoweb-tabs-panel-content-padding-top-tablet,var(--gotoweb-tabs-panel-content-padding-top-base,0))!important;padding-right:var(--gotoweb-tabs-panel-content-padding-x-tablet,var(--gotoweb-tabs-panel-content-padding-x-base,0))!important;padding-bottom:var(--gotoweb-tabs-panel-content-padding-bottom-tablet,var(--gotoweb-tabs-panel-content-padding-bottom-base,0))!important;padding-left:var(--gotoweb-tabs-panel-content-padding-x-tablet,var(--gotoweb-tabs-panel-content-padding-x-base,0))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__title{font-size:var(--gotoweb-tabs-panel-title-font-size-tablet,var(--gotoweb-tabs-panel-title-font-size-base,inherit))!important;line-height:var(--gotoweb-tabs-panel-title-line-height-tablet,var(--gotoweb-tabs-panel-title-line-height-base,normal))!important;margin-bottom:var(--gotoweb-tabs-panel-title-margin-bottom-tablet,var(--gotoweb-tabs-panel-title-margin-bottom-base,0))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__eyebrow{line-height:var(--gotoweb-tabs-panel-eyebrow-line-height-tablet,var(--gotoweb-tabs-panel-eyebrow-line-height-base,normal))!important;margin-bottom:var(--gotoweb-tabs-panel-eyebrow-margin-bottom-tablet,var(--gotoweb-tabs-panel-eyebrow-margin-bottom-base,0))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__image{height:var(--gotoweb-tabs-panel-image-height-tablet,var(--gotoweb-tabs-panel-image-height-base,auto))!important;object-position:var(--gotoweb-tabs-panel-image-object-position-x-tablet,var(--gotoweb-tabs-panel-image-object-position-x-base,50%)) var(--gotoweb-tabs-panel-image-object-position-y-tablet,var(--gotoweb-tabs-panel-image-object-position-y-base,50%))!important}}',
    '@media (max-width:767px){.gotoweb-tabs--vertical{grid-template-columns:minmax(0,1fr)!important}.gotoweb-tabs--mobile-scroll>.gotoweb-tabs__bar,.gotoweb-tabs[data-mobile-tab-layout="scroll"]>.gotoweb-tabs__bar{width:var(--gotoweb-tabs-tab-bar-width-mobile,var(--gotoweb-tabs-tab-bar-width-tablet,var(--gotoweb-tabs-tab-bar-width-base,100%)))!important;max-width:100%;flex-direction:row!important;flex-wrap:nowrap!important;align-items:stretch!important;overflow-x:auto;overscroll-behavior-inline:contain;scroll-snap-type:x proximity;scrollbar-width:thin}.gotoweb-tabs--mobile-scroll>.gotoweb-tabs__bar>button,.gotoweb-tabs[data-mobile-tab-layout="scroll"]>.gotoweb-tabs__bar>button{width:var(--gotoweb-tabs-tab-width-mobile,var(--gotoweb-tabs-tab-width-tablet,var(--gotoweb-tabs-tab-width-base,auto)))!important;flex:0 0 auto!important;scroll-snap-align:start}.gotoweb-tabs--mobile-wrap>.gotoweb-tabs__bar,.gotoweb-tabs[data-mobile-tab-layout="wrap"]>.gotoweb-tabs__bar{width:100%!important;flex-direction:row!important;flex-wrap:wrap!important;align-items:stretch!important}.gotoweb-tabs--mobile-stack>.gotoweb-tabs__bar,.gotoweb-tabs[data-mobile-tab-layout="stack"]>.gotoweb-tabs__bar{width:100%!important;flex-direction:column!important;align-items:stretch!important}.gotoweb-tabs--mobile-stack>.gotoweb-tabs__bar>button,.gotoweb-tabs[data-mobile-tab-layout="stack"]>.gotoweb-tabs__bar>button{width:100%!important}.gotoweb-tabs[data-tabs-responsive]>.gotoweb-tabs__bar>button{min-height:var(--gotoweb-tabs-tab-min-height-mobile,var(--gotoweb-tabs-tab-min-height-tablet,var(--gotoweb-tabs-tab-min-height-base,44px)))!important;font-size:var(--gotoweb-tabs-tab-font-size-mobile,var(--gotoweb-tabs-tab-font-size-tablet,var(--gotoweb-tabs-tab-font-size-base,inherit)))!important}.gotoweb-tabs__panel--with-image{grid-template-columns:minmax(0,1fr)!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__panel{padding:var(--gotoweb-tabs-panel-padding-mobile,var(--gotoweb-tabs-panel-padding-tablet,var(--gotoweb-tabs-panel-padding-base,20px)))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__panel--with-image{gap:var(--gotoweb-tabs-panel-gap-mobile,var(--gotoweb-tabs-panel-gap-tablet,var(--gotoweb-tabs-panel-gap-base,24px)))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__content{max-width:100%!important;padding-top:var(--gotoweb-tabs-panel-content-padding-top-mobile,var(--gotoweb-tabs-panel-content-padding-top-tablet,var(--gotoweb-tabs-panel-content-padding-top-base,0)))!important;padding-right:var(--gotoweb-tabs-panel-content-padding-x-mobile,var(--gotoweb-tabs-panel-content-padding-x-tablet,var(--gotoweb-tabs-panel-content-padding-x-base,0)))!important;padding-bottom:var(--gotoweb-tabs-panel-content-padding-bottom-mobile,var(--gotoweb-tabs-panel-content-padding-bottom-tablet,var(--gotoweb-tabs-panel-content-padding-bottom-base,0)))!important;padding-left:var(--gotoweb-tabs-panel-content-padding-x-mobile,var(--gotoweb-tabs-panel-content-padding-x-tablet,var(--gotoweb-tabs-panel-content-padding-x-base,0)))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__title{font-size:var(--gotoweb-tabs-panel-title-font-size-mobile,var(--gotoweb-tabs-panel-title-font-size-tablet,var(--gotoweb-tabs-panel-title-font-size-base,inherit)))!important;line-height:var(--gotoweb-tabs-panel-title-line-height-mobile,var(--gotoweb-tabs-panel-title-line-height-tablet,var(--gotoweb-tabs-panel-title-line-height-base,normal)))!important;margin-bottom:var(--gotoweb-tabs-panel-title-margin-bottom-mobile,var(--gotoweb-tabs-panel-title-margin-bottom-tablet,var(--gotoweb-tabs-panel-title-margin-bottom-base,0)))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__eyebrow{line-height:var(--gotoweb-tabs-panel-eyebrow-line-height-mobile,var(--gotoweb-tabs-panel-eyebrow-line-height-tablet,var(--gotoweb-tabs-panel-eyebrow-line-height-base,normal)))!important;margin-bottom:var(--gotoweb-tabs-panel-eyebrow-margin-bottom-mobile,var(--gotoweb-tabs-panel-eyebrow-margin-bottom-tablet,var(--gotoweb-tabs-panel-eyebrow-margin-bottom-base,0)))!important}.gotoweb-tabs[data-tabs-responsive] .gotoweb-tabs__image{width:100%!important;height:var(--gotoweb-tabs-panel-image-height-mobile,var(--gotoweb-tabs-panel-image-height-tablet,var(--gotoweb-tabs-panel-image-height-base,auto)))!important;object-position:var(--gotoweb-tabs-panel-image-object-position-x-mobile,var(--gotoweb-tabs-panel-image-object-position-x-tablet,var(--gotoweb-tabs-panel-image-object-position-x-base,50%))) var(--gotoweb-tabs-panel-image-object-position-y-mobile,var(--gotoweb-tabs-panel-image-object-position-y-tablet,var(--gotoweb-tabs-panel-image-object-position-y-base,50%)))!important}}',
    '@media (max-width:900px){.monteby-preview-navbar__inner{padding-top:var(--monteby-navbar-inner-padding-y-tablet,var(--monteby-navbar-inner-padding-y-base))!important;padding-bottom:var(--monteby-navbar-inner-padding-y-tablet,var(--monteby-navbar-inner-padding-y-base))!important}}',
    '@media (max-width:767px){.monteby-preview-navbar__inner{padding-top:var(--monteby-navbar-inner-padding-y-mobile,var(--monteby-navbar-inner-padding-y-tablet,var(--monteby-navbar-inner-padding-y-base)))!important;padding-bottom:var(--monteby-navbar-inner-padding-y-mobile,var(--monteby-navbar-inner-padding-y-tablet,var(--monteby-navbar-inner-padding-y-base)))!important}}',
    '@media (max-width:1023px){.monteby-preview-navbar--hide-links-wide .monteby-preview-navbar__menu{display:none!important}.monteby-preview-navbar--hide-links-wide .monteby-preview-navbar__inner{flex-wrap:nowrap!important}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__desktop{display:none!important}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__toggle{display:inline-flex!important;margin-left:auto}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__drawer{width:100%;flex:1 0 100%;flex-direction:column;align-items:stretch;justify-content:flex-start}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__drawer:not([hidden]){display:flex}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__menu{width:100%;flex-direction:column;align-items:stretch}.monteby-preview-navbar--drawer-wide .monteby-preview-navbar__actions{width:100%}}',
    '@media (max-width:900px){.monteby-preview-navbar--hide-links-tablet .monteby-preview-navbar__menu{display:none!important}.monteby-preview-navbar--hide-links-tablet .monteby-preview-navbar__inner{flex-wrap:nowrap!important}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__desktop{display:none!important}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__toggle{display:inline-flex!important;margin-left:auto}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__drawer{width:100%;flex:1 0 100%;flex-direction:column;align-items:stretch;justify-content:flex-start}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__drawer:not([hidden]){display:flex}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__menu{width:100%;flex-direction:column;align-items:stretch}.monteby-preview-navbar--drawer-tablet .monteby-preview-navbar__actions{width:100%}}',
    '@media (max-width:767px){.monteby-preview-navbar--hide-links-mobile .monteby-preview-navbar__menu{display:none!important}.monteby-preview-navbar--hide-links-mobile .monteby-preview-navbar__inner{flex-wrap:nowrap!important}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__desktop{display:none!important}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__toggle{display:inline-flex!important;margin-left:auto}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__drawer{width:100%;flex:1 0 100%;flex-direction:column;align-items:stretch;justify-content:flex-start}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__drawer:not([hidden]){display:flex}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__menu{width:100%;flex-direction:column;align-items:stretch}.monteby-preview-navbar--drawer-mobile .monteby-preview-navbar__actions{width:100%}.monteby-preview-form--two-columns{grid-template-columns:minmax(0,1fr)!important}.monteby-preview-form--two-columns>*{grid-column:auto!important}}',
    '@media (min-width: 901px){.monteby-show-tablet-down-only{display:none!important}}',
    '@media (min-width: 768px){.monteby-show-mobile-only{display:none!important}}',
    '@media (max-width: 900px){.monteby-stack-tablet{flex-direction:column!important;grid-template-columns:minmax(0,1fr)!important}.monteby-stack-tablet>*{width:100%!important;max-width:100%!important;flex-basis:auto!important}.monteby-hide-tablet-down{display:none!important}}',
    '@media (max-width: 767px){.monteby-stack-mobile{flex-direction:column!important;grid-template-columns:minmax(0,1fr)!important}.monteby-stack-mobile>*{width:100%!important;max-width:100%!important;flex-basis:auto!important}.monteby-hide-mobile{display:none!important}}',
    '@media (max-width: 900px){.monteby-sticky-reset-tablet{position:static!important;top:auto!important}}',
    '@media (max-width: 767px){.monteby-sticky-reset-mobile{position:static!important;top:auto!important}}',
    '@media (max-width: 900px){.gotoweb-grid-template-columns--responsive{grid-template-columns:var(--gotoweb-grid-template-columns-tablet,var(--gotoweb-grid-template-columns-base))!important}}',
    '@media (max-width: 767px){.gotoweb-grid-template-columns--responsive{grid-template-columns:var(--gotoweb-grid-template-columns-mobile,var(--gotoweb-grid-template-columns-tablet,var(--gotoweb-grid-template-columns-base)))!important}}',
    '@media (max-width: 900px){[style*="--monteby-font-size-tablet"]{font-size:var(--monteby-font-size-tablet)!important}[style*="--monteby-min-height-tablet"]{min-height:var(--monteby-min-height-tablet)!important}[style*="--monteby-padding-top-tablet"]{padding-top:var(--monteby-padding-top-tablet)!important}[style*="--monteby-padding-right-tablet"]{padding-right:var(--monteby-padding-right-tablet)!important}[style*="--monteby-padding-bottom-tablet"]{padding-bottom:var(--monteby-padding-bottom-tablet)!important}[style*="--monteby-padding-left-tablet"]{padding-left:var(--monteby-padding-left-tablet)!important}[style*="--monteby-margin-top-tablet"]{margin-top:var(--monteby-margin-top-tablet)!important}[style*="--monteby-margin-bottom-tablet"]{margin-bottom:var(--monteby-margin-bottom-tablet)!important}[style*="--monteby-gap-tablet"]{gap:var(--monteby-gap-tablet)!important}[style*="--monteby-max-width-tablet"]{max-width:var(--monteby-max-width-tablet)!important}[style*="--monteby-line-height-tablet"]{line-height:var(--monteby-line-height-tablet)!important}[style*="--monteby-text-align-tablet"]{text-align:var(--monteby-text-align-tablet)!important}[style*="--monteby-background-position-x-tablet"]{background-position-x:var(--monteby-background-position-x-tablet)!important}[style*="--monteby-background-position-y-tablet"]{background-position-y:var(--monteby-background-position-y-tablet)!important}[style*="--monteby-flex-direction-tablet"]{flex-direction:var(--monteby-flex-direction-tablet)!important}[style*="--monteby-flex-wrap-tablet"]{flex-wrap:var(--monteby-flex-wrap-tablet)!important}[style*="--monteby-justify-content-tablet"]{justify-content:var(--monteby-justify-content-tablet)!important}[style*="--monteby-align-items-tablet"]{align-items:var(--monteby-align-items-tablet)!important}[style*="--monteby-grid-template-columns-tablet"]{grid-template-columns:var(--monteby-grid-template-columns-tablet)!important}[style*="--monteby-grid-column-tablet"]{grid-column:var(--monteby-grid-column-tablet)!important}[style*="--monteby-grid-row-tablet"]{grid-row:var(--monteby-grid-row-tablet)!important}}',
    '@media (max-width: 767px){[style*="--monteby-font-size-mobile"]{font-size:var(--monteby-font-size-mobile)!important}[style*="--monteby-min-height-mobile"]{min-height:var(--monteby-min-height-mobile)!important}[style*="--monteby-padding-top-mobile"]{padding-top:var(--monteby-padding-top-mobile)!important}[style*="--monteby-padding-right-mobile"]{padding-right:var(--monteby-padding-right-mobile)!important}[style*="--monteby-padding-bottom-mobile"]{padding-bottom:var(--monteby-padding-bottom-mobile)!important}[style*="--monteby-padding-left-mobile"]{padding-left:var(--monteby-padding-left-mobile)!important}[style*="--monteby-margin-top-mobile"]{margin-top:var(--monteby-margin-top-mobile)!important}[style*="--monteby-margin-bottom-mobile"]{margin-bottom:var(--monteby-margin-bottom-mobile)!important}[style*="--monteby-gap-mobile"]{gap:var(--monteby-gap-mobile)!important}[style*="--monteby-max-width-mobile"]{max-width:var(--monteby-max-width-mobile)!important}[style*="--monteby-line-height-mobile"]{line-height:var(--monteby-line-height-mobile)!important}[style*="--monteby-text-align-mobile"]{text-align:var(--monteby-text-align-mobile)!important}[style*="--monteby-background-position-x-mobile"]{background-position-x:var(--monteby-background-position-x-mobile)!important}[style*="--monteby-background-position-y-mobile"]{background-position-y:var(--monteby-background-position-y-mobile)!important}[style*="--monteby-flex-direction-mobile"]{flex-direction:var(--monteby-flex-direction-mobile)!important}[style*="--monteby-flex-wrap-mobile"]{flex-wrap:var(--monteby-flex-wrap-mobile)!important}[style*="--monteby-justify-content-mobile"]{justify-content:var(--monteby-justify-content-mobile)!important}[style*="--monteby-align-items-mobile"]{align-items:var(--monteby-align-items-mobile)!important}[style*="--monteby-grid-template-columns-mobile"]{grid-template-columns:var(--monteby-grid-template-columns-mobile)!important}[style*="--monteby-grid-column-mobile"]{grid-column:var(--monteby-grid-column-mobile)!important}[style*="--monteby-grid-row-mobile"]{grid-row:var(--monteby-grid-row-mobile)!important}}',
    '@media (max-width: 900px){[style*="--monteby-margin-left-tablet"]{margin-left:var(--monteby-margin-left-tablet)!important}}',
    '@media (max-width: 767px){[style*="--monteby-margin-left-mobile"]{margin-left:var(--monteby-margin-left-mobile)!important}}',
  ].join('');
}

function writeFile(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    const nodeMap = extractNodeMap(readJson(options.layout));
    const contract = options.contract ? readJson(options.contract) : null;
    const rendered = renderDocument(nodeMap, options.title, contract);
    if (rendered.diagnostics.length > 0) {
      throw new Error(`Static preview cannot resolve the live design profile: ${rendered.diagnostics.join(', ')}`);
    }
    writeFile(options.out, rendered.html);
    if (options.fragmentOut) {
      writeFile(options.fragmentOut, rendered.fragment);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  googleFontToken,
  renderDocument,
};
