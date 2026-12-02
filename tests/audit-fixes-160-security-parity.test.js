'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const SCRIPTS = path.join(ROOT, 'monteby-site-authoring', 'scripts');
const CLIENT_SCRIPT = path.join(SCRIPTS, 'wordpress-layout-client.js');

const {
  isAllowedFileSubresource,
  parseArgs,
  referenceBrowserUrl,
  renderedLayoutCaptureScript,
  sanitizeBrowserChildEnv,
  stripUrlCredentials,
  validatePlaywrightPackage,
} = require(path.join(SCRIPTS, 'capture-template-reference.js'));

function runClient(args) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [CLIENT_SCRIPT, ...args], {
      encoding: 'utf8',
      env: { ...process.env, MONTEBY_AUTH_HEADER: 'Basic dGVzdDp0ZXN0' },
    }, (error, stdout, stderr) => {
      if (!stdout) {
        return reject(new Error(`Client produced no stdout: ${stderr || error?.message}`));
      }
      try {
        resolve({ code: error ? error.code : 0, result: JSON.parse(stdout), stderr });
      } catch (parseError) {
        reject(new Error(`Invalid JSON output: ${parseError.message}\nstdout: ${stdout}\nstderr: ${stderr}`));
      }
    });
  });
}

function startMockServer(t, handler) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler);
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      t.after(() => server.close());
      resolve({ site: `http://127.0.0.1:${address.port}` });
    });
  });
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

function baseContractWithAbilities(abilityNames) {
  return {
    version: 1,
    product: 'Monteby Builder',
    productVersion: '1.6.0',
    source: 'live-site',
    components: [{ name: 'Section', isCanvas: true, allowedParents: ['ROOT'], props: [] }],
    authoring: {
      blockedProps: [],
      topLevelRootComponents: ['Section'],
      capabilities: {
        providerRenderedWidgetSave: true,
        abilities: true,
        documentList: true,
      },
      abilities: {
        available: true,
        namespace: 'monteby',
        category: 'monteby',
        restNamespace: 'wp-abilities/v1',
        listPath: '/wp-abilities/v1/abilities',
        runPath: '/wp-abilities/v1/abilities/{name}/run',
        names: abilityNames,
      },
    },
    layoutPersistence: {
      resources: {
        documents: {
          method: 'GET',
          path: '/monteby/v1/documents',
          queryFields: ['page', 'perPage', 'postType', 'hasLayout'],
        },
      },
    },
  };
}

test('SEC-05: layout-kit Kit.fromSite validates URL scheme, enforces redirect error + timeout, and avoids double-Base64 auth', async () => {
  const { Kit } = await import(pathToFileURL(path.join(SCRIPTS, 'layout-kit.mjs')).href);

  await assert.rejects(() => Kit.fromSite('http://example.com'), /unsafe_site_url/);
  await assert.rejects(() => Kit.fromSite('file:///etc/passwd'), /unsafe_site_url/);
  await assert.rejects(() => Kit.fromSite('https://user:pass@example.com'), /blocked_secrets/);

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      json: async () => ({ components: [], authoring: { blockedProps: [] } }),
    };
  };

  try {
    process.env.TEST_MONTEBY_BASIC = 'Basic YWxpY2U6c2VjcmV0';
    await Kit.fromSite('https://example.test/', { authEnv: 'TEST_MONTEBY_BASIC' });
    assert.equal(calls[0].url, 'https://example.test/wp-json/monteby/v1/contract');
    assert.equal(calls[0].init.headers.Authorization, 'Basic YWxpY2U6c2VjcmV0');
    assert.equal(calls[0].init.redirect, 'error');
    assert.ok(calls[0].init.signal instanceof AbortSignal);

    process.env.TEST_MONTEBY_BEARER = 'Bearer tok_live_123';
    await Kit.fromSite('http://127.0.0.1:8080', { authEnv: 'TEST_MONTEBY_BEARER' });
    assert.equal(calls[1].init.headers.Authorization, 'Bearer tok_live_123');

    process.env.TEST_MONTEBY_RAW = 'alice:app-pass';
    await Kit.fromSite('http://localhost:8080', { authEnv: 'TEST_MONTEBY_RAW' });
    assert.equal(
      calls[2].init.headers.Authorization,
      `Basic ${Buffer.from('alice:app-pass').toString('base64')}`
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.TEST_MONTEBY_BASIC;
    delete process.env.TEST_MONTEBY_BEARER;
    delete process.env.TEST_MONTEBY_RAW;
  }
});

test('SEC-05: capture-template-reference restricts playwright package, filters child env, strips URL credentials, and blocks cross-dir file:// subresources', () => {
  assert.equal(validatePlaywrightPackage('playwright'), 'playwright');
  assert.equal(validatePlaywrightPackage('playwright@1.54.1'), 'playwright@1.54.1');
  assert.equal(validatePlaywrightPackage('@playwright/test'), '@playwright/test');
  assert.equal(validatePlaywrightPackage('@playwright/test@1.54.1'), '@playwright/test@1.54.1');

  assert.throws(() => validatePlaywrightPackage('evil-pkg'), /Unsafe --playwright-package/);
  assert.throws(() => validatePlaywrightPackage('playwright@latest'), /Unsafe --playwright-package/);
  assert.throws(() => validatePlaywrightPackage('file:./evil'), /Unsafe --playwright-package/);
  assert.throws(() => parseArgs(['--url', 'https://example.test', '--playwright-package', 'malicious@1.0.0']), /Unsafe --playwright-package/);

  const filtered = sanitizeBrowserChildEnv({
    PATH: '/usr/bin',
    NODE_ENV: 'test',
    MONTEBY_AUTH_HEADER: 'Basic secret',
    GITHUB_TOKEN: 'ghp_123',
    APP_SECRET: 's3cr3t',
    WP_PASSWORD: 'pw',
    OPENAI_API_KEY: 'sk-123',
  });
  assert.deepEqual(filtered, { PATH: '/usr/bin', NODE_ENV: 'test' });

  assert.equal(stripUrlCredentials('https://admin:hunter2@example.test/page?a=1'), 'https://example.test/page?a=1');
  const parsed = parseArgs(['--url', 'https://user:pass@example.test/demo']);
  assert.equal(parsed.url, 'https://example.test/demo');
  assert.equal(referenceBrowserUrl({ url: 'https://user:pass@example.test/demo', htmlFile: '' }), 'https://example.test/demo');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-file-guard-'));
  try {
    const allowedDir = path.join(tmpDir, 'site');
    const subDir = path.join(allowedDir, 'assets');
    const siblingDir = path.join(tmpDir, 'secret');
    fs.mkdirSync(subDir, { recursive: true });
    fs.mkdirSync(siblingDir, { recursive: true });
    const insideFile = path.join(subDir, 'style.css');
    const outsideFile = path.join(siblingDir, 'credentials.txt');
    fs.writeFileSync(insideFile, 'body {}');
    fs.writeFileSync(outsideFile, 'secret');

    assert.equal(isAllowedFileSubresource(pathToFileURL(insideFile).href, allowedDir), true);
    assert.equal(isAllowedFileSubresource(pathToFileURL(outsideFile).href, allowedDir), false);
    assert.equal(isAllowedFileSubresource('file:///etc/passwd', allowedDir), false);
    assert.match(renderedLayoutCaptureScript(), /installFileSubresourceGuard/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SEC-05 & AI-06: emit-child-theme-css rejects CSS injection vectors, unsafe URLs, and uses real 1.6.0 prop names', async () => {
  const mod = await import(pathToFileURL(path.join(SCRIPTS, 'emit-child-theme-css.mjs')).href);

  assert.throws(() => mod.validateFetchUrl('http://example.com/page'), /unsafe_url/);
  assert.throws(() => mod.validateFetchUrl('file:///etc/passwd'), /unsafe_url/);
  assert.throws(() => mod.validateFetchUrl('https://user:pass@example.com'), /blocked_secrets/);
  assert.equal(mod.validateFetchUrl('http://127.0.0.1:8080/page'), 'http://127.0.0.1:8080/page');

  assert.throws(() => mod.assertSafeCssRule({ comment: 'x */ body { color: red; } /*', declarations: { color: '#000' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { color: '#000 } body { color: red' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { content: '"</style><script>alert(1)</script>"' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { color: '@import "https://evil.test/x.css"' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { color: '@\\69 mport "x.css"' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { color: '@/**/import "x.css"' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { background: 'url(https://evil.test/bg.png)' } }, '.gcb-1'), /unsafe_css/);
  assert.throws(() => mod.assertSafeCssRule({ declarations: { background: 'u\\72 l(//evil.test/bg.png)' } }, '.gcb-1'), /unsafe_css/);

  assert.doesNotThrow(() => mod.assertSafeCssRule({ comment: 'safe residual', declarations: { 'text-shadow': '0 1px 2px rgba(0,0,0,0.2)' } }, '.gcb-1'));

  const realProps = new Set(['hoverBg', 'hoverShadow', 'hoverScaleX', 'activeBg', 'boxShadowLayers', 'imageBrightness']);
  const emptyBlocked = new Set();
  assert.equal(mod.isRuleCoveredByContract({ state: 'hover', declarations: { 'background-color': '#111', 'box-shadow': '0 4px 12px #000', transform: 'scale(1.02)' } }, realProps, emptyBlocked), true);
  assert.equal(mod.isRuleCoveredByContract({ state: 'active', declarations: { 'background-color': '#000' } }, realProps, emptyBlocked), true);
  assert.equal(mod.isRuleCoveredByContract({ declarations: { 'box-shadow': '0 2px 4px #000', filter: 'brightness(1.1)' } }, realProps, emptyBlocked), true);

  const hallucinatedProps = new Set(['hoverBackgroundColor', 'hoverBoxShadow', 'hoverScale', 'activeBackgroundColor', 'mediaFilter']);
  assert.equal(mod.isRuleCoveredByContract({ state: 'hover', declarations: { 'background-color': '#111' } }, hallucinatedProps, emptyBlocked), false);
});

test('AI-01: documents-list accepts Builder 1.6.0 totalScope and permissionFilteringApplied and validates their types', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-ai01-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  let mode = 'v160';
  const server = await startMockServer(t, (request, response) => {
    if (request.url === '/wp-json/monteby/v1/contract') {
      return sendJson(response, 200, baseContractWithAbilities([]));
    }
    if (request.url.startsWith('/wp-json/monteby/v1/documents')) {
      const base = {
        items: [{
          id: 17,
          title: 'Home',
          slug: 'home',
          postType: 'page',
          documentType: 'page',
          status: 'publish',
          url: 'http://127.0.0.1/home',
          editUrl: 'http://127.0.0.1/wp-admin/post.php?post=17&action=edit',
          hasLayout: true,
          layoutState: 'stored',
          postModifiedGmt: '2026-12-02T20:00:00Z',
        }],
        page: 1,
        perPage: 50,
        total: 1,
        totalPages: 1,
      };
      if (mode === 'v160') {
        return sendJson(response, 200, { ...base, totalScope: 'query-candidates', permissionFilteringApplied: false });
      }
      if (mode === 'legacy') {
        return sendJson(response, 200, base);
      }
      return sendJson(response, 200, { ...base, totalScope: 'query-candidates', permissionFilteringApplied: 'not-a-bool' });
    }
    return sendJson(response, 404, { code: 'not_found' });
  });

  const inputPath = path.join(dir, 'docs-input.json');
  fs.writeFileSync(inputPath, JSON.stringify({ page: 1, perPage: 50 }));

  const okV160 = await runClient(['documents-list', '--site', server.site, '--input', inputPath, '--out', path.join(dir, 'out-160.json')]);
  assert.equal(okV160.result.ok, true);
  assert.equal(okV160.result.code, 'DOCUMENTS_LIST_OK');
  assert.equal(okV160.result.response.totalScope, 'query-candidates');
  assert.equal(okV160.result.response.permissionFilteringApplied, false);

  mode = 'legacy';
  const okLegacy = await runClient(['documents-list', '--site', server.site, '--input', inputPath, '--out', path.join(dir, 'out-legacy.json')]);
  assert.equal(okLegacy.result.ok, true);
  assert.equal(okLegacy.result.code, 'DOCUMENTS_LIST_OK');

  mode = 'invalid';
  const invalid = await runClient(['documents-list', '--site', server.site, '--input', inputPath, '--out', path.join(dir, 'out-invalid.json')]);
  assert.equal(invalid.result.ok, false);
  assert.equal(invalid.result.code, 'CAPABILITY_RESPONSE_INVALID');
});

test('AI-02: ability-run uses input[inputJson] for nested/null/hyphenated readonly inputs, JSON POST for non-destructive writes, and supports expanded monteby/* abilities', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monteby-ai02-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const expandedNames = [
    'monteby/validate-layout',
    'monteby/get-contract-component',
    'monteby/list-revisions',
    'monteby/create-pages',
    'monteby/get-global-styles',
    'monteby/patch-global-styles',
    'monteby/get-global-template',
    'monteby/save-global-template',
    'monteby/get-site-branding',
    'monteby/save-site-branding',
    'monteby/get-company-profile',
    'monteby/save-company-profile',
    'monteby/dry-run-write',
  ];

  const abilities = expandedNames.map((name) => {
    const isReadonly = !/create|patch|save|dry-run-write/.test(name);
    const isDestructive = /create|patch|save/.test(name);
    return {
      name,
      input_schema: {
        type: 'object',
        additionalProperties: true,
        properties: {},
      },
      output_schema: {
        type: 'object',
        required: ['ok'],
        additionalProperties: true,
        properties: { ok: { type: 'boolean' } },
      },
      meta: {
        show_in_rest: true,
        annotations: {
          readonly: isReadonly,
          destructive: isDestructive,
          idempotent: isReadonly,
        },
      },
    };
  });

  const captured = [];
  const server = await startMockServer(t, (request, response) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      captured.push({ method: request.method, url: request.url, body });
      if (request.url === '/wp-json/monteby/v1/contract') {
        return sendJson(response, 200, baseContractWithAbilities(expandedNames));
      }
      if (request.url.startsWith('/wp-json/wp-abilities/v1/abilities?')) {
        return sendJson(response, 200, abilities);
      }
      if (request.url.startsWith('/wp-json/wp-abilities/v1/abilities/monteby/validate-layout/run?')) {
        const parsedUrl = new URL(request.url, 'http://127.0.0.1');
        const inputJson = parsedUrl.searchParams.get('input[inputJson]');
        return sendJson(response, 200, { ok: true, receivedInputJson: inputJson ? JSON.parse(inputJson) : null });
      }
      if (request.url === '/wp-json/wp-abilities/v1/abilities/monteby/dry-run-write/run' && request.method === 'POST') {
        return sendJson(response, 200, { ok: true, receivedBody: JSON.parse(body || '{}') });
      }
      return sendJson(response, 404, { code: 'not_found' });
    });
  });

  const list = await runClient(['abilities-list', '--site', server.site, '--out', path.join(dir, 'abilities.json')]);
  assert.equal(list.result.ok, true);
  assert.deepEqual(list.result.evidence.names, expandedNames);

  const complexPayload = {
    layout: {
      schemaVersion: 2,
      ROOT: { parent: null, props: {}, nodes: ['hero-1'] },
      'hero-1': { type: { resolvedName: 'Section' }, props: {}, nodes: [] },
    },
  };
  const complexInputFile = path.join(dir, 'complex-input.json');
  fs.writeFileSync(complexInputFile, JSON.stringify(complexPayload));

  const readonlyRun = await runClient([
    'ability-run', '--site', server.site, '--name', 'monteby/validate-layout',
    '--input', complexInputFile, '--out', path.join(dir, 'validate-out.json'),
  ]);
  assert.equal(readonlyRun.result.ok, true);
  assert.deepEqual(readonlyRun.result.response.receivedInputJson, complexPayload);
  assert.ok(captured.some((req) => req.method === 'GET' && req.url.includes('input%5BinputJson%5D=')));

  const postRun = await runClient([
    'ability-run', '--site', server.site, '--name', 'monteby/dry-run-write',
    '--input', complexInputFile, '--out', path.join(dir, 'post-out.json'),
  ]);
  assert.equal(postRun.result.ok, true);
  assert.deepEqual(postRun.result.response.receivedBody, { input: complexPayload });
});

test('AI-06: spec-to-layout maps multi-stop/radial backgrounds to backgroundModelVersion 2 or records explicit residuals', async () => {
  const { backgroundProps } = await import(pathToFileURL(path.join(SCRIPTS, 'spec-to-layout.mjs')).href);

  const v2ContractProps = new Set(['backgroundModelVersion', 'backgroundLayers', 'backgroundMedia', 'backgroundImage']);
  const reportV2 = [];
  const mediaV2 = [];
  const outV2 = backgroundProps(
    {
      backgroundImage: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%), radial-gradient(circle at 80% 20%, rgba(56, 189, 248, 0.2) 0%, transparent 70%)',
    },
    reportV2,
    's0',
    mediaV2,
    v2ContractProps
  );

  assert.equal(reportV2.length, 0);
  assert.equal(outV2.backgroundModelVersion, 2);
  assert.equal(outV2.backgroundLayers.length, 2);
  assert.deepEqual(outV2.backgroundLayers[0], {
    type: 'linear',
    angle: 135,
    color1: '#0f172a',
    color1Stop: '0%',
    color2: '#1e293b',
    color2Stop: '50%',
    color3: '#334155',
    color3Stop: '100%',
  });
  assert.equal(outV2.backgroundLayers[1].type, 'radial');
  assert.equal(outV2.backgroundLayers[1].shape, 'circle');
  assert.equal(outV2.backgroundLayers[1].positionX, '80%');
  assert.equal(outV2.backgroundLayers[1].positionY, '20%');

  // >5 stops cannot fit flat color1..5 schema -> must be recorded explicitly in residuals, not silently dropped
  const reportOverflow = [];
  const outOverflow = backgroundProps(
    {
      backgroundImage: 'linear-gradient(90deg, #111 0%, #222 20%, #333 40%, #444 60%, #555 80%, #666 100%)',
    },
    reportOverflow,
    's1',
    [],
    v2ContractProps
  );
  assert.equal(outOverflow.backgroundLayers, undefined);
  assert.equal(reportOverflow.length, 1);
  assert.equal(reportOverflow[0].target, 'child-theme');

  // Without backgroundModelVersion/backgroundLayers -> must record residual, not silently drop
  const reportLegacy = [];
  backgroundProps(
    {
      backgroundImage: 'radial-gradient(ellipse at 50% 50%, #000 0%, transparent 70%)',
    },
    reportLegacy,
    's2',
    [],
    new Set(['backgroundType', 'background'])
  );
  assert.equal(reportLegacy.length, 1);
  assert.equal(reportLegacy[0].target, 'child-theme');
});
