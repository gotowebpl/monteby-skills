#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const skillPath = path.join(root, 'monteby-site-authoring', 'SKILL.md');
const references = path.join(root, 'monteby-site-authoring', 'references');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

const skill = read(skillPath);

test('current widget guidance distinguishes typed live capabilities from legacy escape hatches', () => {
  const guidance = read(path.join(root, 'monteby-widget-development', 'SKILL.md'));
  const playbook = read(path.join(root, 'monteby-widget-development', 'references', 'widget-development-playbook.md'));
  assert.match(guidance, /current generated contract and live host extensions/);
  assert.match(guidance, /legacy raw `motion` object/);
  assert.match(playbook, /live `insert_tree`\/`update_props`/);
  assert.match(playbook, /removed AI Chat and `add_tree`\/`modify_props`/);
  assert.doesNotMatch(guidance, /custom attributes, positioning, transforms, visibility, hover\/active props/);
});

test('brief workflow requires source-bound content and a separate qualitative visual review', () => {
  const brief = read(path.join(references, 'brief-to-monteby.md'));
  const handoff = read(path.join(references, 'design-handoff.md'));
  assert.match(brief, /monteby-client-content-document` v2/);
  assert.match(brief, /`complete: true` oraz `sourceBound: true`/);
  assert.match(brief, /`expectedModifiedGmt` i `expectedLayoutSha256`/);
  assert.match(brief, /samo HTTP 200 nie jest dowodem/);
  assert.match(brief, /inwentarz treści przed `composition-plan`/);
  assert.match(brief, /nagłówki grup, etykiety nawigacji i pary `label`\/`href`/);
  assert.match(brief, /po zapisie z publicznym WordPress\/PHP/);
  assert.match(brief, /Brak odpowiedniego slotu nie uprawnia do pominięcia nagłówka/);
  assert.match(brief, /sąsiedni link i CTA o tym samym celu/);
  assert.match(brief, /jedyną dostępną akcją na telefonie/);
  assert.match(brief, /faktycznie używanym foncie/);
  assert.match(brief, /Sam `font-family` w computed style/);
  assert.match(brief, /nie jest dowodem pobrania fontu/);
  assert.match(brief, /`global-styles-compose` scala profil z bieżącymi ustawieniami/);
  assert.match(brief, /przed każdym\s+demo przywróć i odczytaj dokładnie ten sam stan bazowy/);
  assert.match(brief, /również po błędzie, przywróć bazowy snapshot/);
  assert.doesNotMatch(brief, /Papier Studio|Orbit Desk|Forma Wnętrz/);
  assert.match(handoff, /passing tests are necessary but do not\s+prove premium design/);
  assert.match(handoff, /reviewer who did not build the\s+page/);
  assert.match(handoff, /only then use the existing explicit-brief motion plan/);
});

test('site-authoring skill is a compact one-mode router with fixed verdicts', () => {
  const skill = read(skillPath);
  const lines = skill.split('\n');
  const modes = [
    'live-page-edit',
    'owned-html-reconstruction',
    'external-reference-benchmark',
    'handoff',
    'custom-widget',
    'product-gap',
  ];

  assert.ok(lines.length < 500, `SKILL.md must stay below 500 lines, received ${lines.length}`);
  assert.match(skill, /Choose exactly one base mode/);
  assert.match(skill, /Do not combine modes in one run/);
  assert.match(skill, /Modes do not stack/);
  for (const mode of modes) {
    assert.match(skill, new RegExp(`\\| \\\`${mode}\\\` \\|`), `router lists ${mode}`);
  }

  assert.match(skill, /execute only the `nextAction`/);
  assert.match(skill, /references\/mechanical-workflow-protocol\.md/);
  assert.match(skill, /For `live-page-edit` and `owned-html-reconstruction`/);
  assert.match(skill, /read-only\s+contract bootstrap happens before the mutation state machine/);
  assert.match(skill, /other four modes[\s\S]*do not use the page-mutation state machine/);
  assert.match(skill, /`diagnostic_passed`: local\/static iteration passed; no canonical claim/);
  assert.match(skill, /`canonical_verified_1_to_1`/);
  assert.match(skill, /complete full-page comparison at 1440, 834, and 390 pixels/);
  assert.match(skill, /A script exit code, static preview[\s\S]*can yield only a diagnostic verdict/);
});

test('site-authoring hard stops protect secrets, source rights, legal copy, and product boundaries', () => {
  const skill = read(skillPath);

  assert.match(skill, /would contain a password, application password, cookie, nonce,\s+bearer value, or authorization header value/);
  assert.match(skill, /commands may name an environment\s+variable but never contain its value/);
  assert.match(skill, /Ownership or reuse rights[\s\S]*Reclassify the work as `external-reference-benchmark`/);
  assert.match(skill, /do\s+not use `--preserve-source-text`/);
  assert.match(skill, /Third-party HTML, classes, scripts, asset URLs,\s+brand identity, contact data, legal text/);
  assert.match(skill, /Return `blocked_product_gap`/);
  assert.match(skill, /Return `blocked_legal_copy` for that form/);
  assert.match(skill, /Never invent\s+legal wording, create a legal page, or expand the task's legal scope/);
  assert.match(skill, /Residual CSS is forbidden\s+by default/);
});

test('site-authoring keeps live contract, REST concurrency, and presentation canonical', () => {
  const skill = read(skillPath);

  assert.match(skill, /Read `references\/site-contract-compatibility\.json` before authoring/);
  assert.match(skill, /exact-live-contract compatibility policy/);
  assert.match(skill, /Always fetch `GET \/wp-json\/monteby\/v1\/contract` for the target site/);
  assert.match(skill, /Never use the compatibility policy[\s\S]*as a substitute for the live response/);
  assert.match(skill, /Discover validation,\s+page-layout read\/write, and preview methods, paths, carriers, and context fields\s+from the live `layoutPersistence\.resources` document/);
  assert.match(skill, /Current Builder versions\s+publish `\/monteby\/v1\/validate`, `\/monteby\/v1\/pages\/\{postId\}\/layout`, and\s+`\/monteby\/v1\/preview`/);
  assert.match(skill, /missing, malformed, or unsupported\s+descriptor is a hard stop/);
  assert.match(skill, /never fall back to a guessed endpoint or payload key/);
  assert.match(skill, /layoutPersistence\.operations/);
  assert.match(skill, /references\/partial-layout-operations\.md/);
  assert.match(skill, /`patch-validate`/);
  assert.match(skill, /canonical operations\s+SHA-256/);
  assert.match(skill, /never retry `409` or `428`/);
  assert.match(skill, /field named by `layoutPersistence\.writePreconditionField`/);
  assert.match(skill, /`postModifiedGmt` and\s+`expectedModifiedGmt`; they are live-contract examples, not fixed client keys/);
  assert.match(skill, /A save returns `428` or `409`/);
  assert.match(skill, /not proven by an arbitrary `2xx` or `\{ "saved": true \}`/);
  assert.match(skill, /readback token must equal the\s+write response token and the readback node-map SHA-256 must equal the saved\s+write-response representation SHA-256/);
  assert.match(skill, /separately validated candidate\s+SHA-256/);
  assert.match(skill, /send presentation\s+in the same versioned layout PUT/i);
  assert.match(skill, /live contract advertises presentation persistence/);
  assert.match(skill, /Never call the legacy page-settings route/);
  assert.match(skill, /never send Custom CSS\/JS through this API/);
  assert.match(skill, /Send `seo` only when the same live\s+layout resource advertises `layoutPersistence\.seo`/);
  assert.match(skill, /`full-width` for edge-to-edge page bands/);
  assert.match(skill, /`canvas` with `"disableGlobalTemplates": true`/);
  assert.match(skill, /public `anchorId` prop advertised by the live/);
  assert.match(skill, /Never use\s+the blocked\/runtime-only `cssId`/);
  assert.match(skill, /pair every `href: "#target"` or `TableOfContents\.items\[\]\.anchor: "target"`/);
  assert.match(skill, /exactly one matching `anchorId: "target"`/);
});

test('content-brief guidance treats every same-page link as one contract-backed anchor pair', () => {
  const brief = read(path.join(references, 'brief-to-monteby.md'));

  assert.match(brief, /## Kotwice i spis treści/);
  assert.match(brief, /`Section`, `Container` lub `Heading` wystawia kontrolowane pole\s+`anchorId`/);
  assert.match(brief, /bez `#` w `anchorId` oraz `TableOfContents\.items\[\]\.anchor`/);
  assert.match(brief, /z jednym `#` w `ButtonBlock\.href`, `Heading\.href`/);
  assert.match(brief, /musi wystąpić jako `anchorId` dokładnie raz/);
  assert.match(brief, /`cssId` pozostaje zablokowanym polem zgodności wstecznej/);
});

test('skill gates provider-rendered host widgets and separates them from product widgets', () => {
  const customWidgets = read(path.join(references, 'custom-widget-registration.md'));
  assert.match(skill, /providerRenderedWidgetSave: true/);
  assert.match(skill, /blocked_plugin_version/);
  assert.match(skill, /blocked_contract_inconsistency/);
  assert.match(customWidgets, /Product widgets shipped by Monteby Builder\/Core/);
  assert.match(customWidgets, /Canonical save HTML is generated by the Builder's PHP renderer/);
  assert.match(customWidgets, /do not submit authored\s+HTML/);
});

test('custom-widget guidance publishes an editable bounded repeater in the correct inspector panel', () => {
  const customWidgets = read(path.join(references, 'custom-widget-registration.md'));

  assert.match(customWidgets, /'panel' => 'content'/);
  assert.match(customWidgets, /'panel' => 'style'/);
  assert.match(customWidgets, /'type' => 'repeater'[\s\S]*'ofProp' => 'highlights'/);
  assert.match(customWidgets, /'minItems' => 1[\s\S]*'maxItems' => 6/);
  assert.match(customWidgets, /'itemLabelProp' => 'title'/);
  assert.match(customWidgets, /'itemFields' => \[[\s\S]*'prop' => 'title'[\s\S]*'prop' => 'description'/);
  assert.match(customWidgets, /Never use `prop` for the repeater itself/);
  assert.match(customWidgets, /`prop` remains correct for each field inside `itemFields`/);
});

test('canonical evidence guidance cannot change WordPress routes or guess srcset file dimensions', () => {
  assert.match(skill, /append only the\s+neutral `_monteby_probe` query parameter/);
  assert.match(skill, /Never use WordPress routing variables\s+such as `s`, `p`, `page_id`, or `preview` for cache busting/);
  assert.match(skill, /final\s+URL or route that no longer identifies the requested page invalidates the\s+evidence/);
  assert.match(skill, /Do not infer the physical pixel dimensions of the selected `srcset` candidate\s+from `naturalWidth` divided by the CSS-rendered rectangle/);
  assert.match(skill, /selected-candidate descriptor or decoded-resource evidence/);
  assert.match(skill, /record image-resolution status as `unknown` and fail\s+open/);
});

test('global styles are an explicit site-wide GET merge save task with no imports or custom JS', () => {
  const guidance = read(path.join(references, 'global-styles-authoring.md'));
  const brief = read(path.join(references, 'brief-to-monteby.md'));
  const benchmark = read(path.join(references, 'visual-benchmark-loop.md'));
  assert.match(skill, /references\/global-styles-authoring\.md/);
  assert.match(guidance, /GET → merge → full save|Fetch[\s\S]*Merge[\s\S]*Save/);
  assert.match(guidance, /`@import` is invalid/);
  assert.match(guidance, /Do not write Custom JS/);
  assert.match(skill, /render-monteby-preview\.js --contract contract\.json/);
  assert.match(skill, /`fontCatalog` for system, Google and local font origins/);
  assert.match(brief, /render-monteby-preview\.js \\\n  --contract \.monteby\/contract\.json/);
  assert.match(benchmark, /render-monteby-preview\.js --contract contract\.json/);
  assert.match(brief, /Typ kontrolki nie zwalnia z walidacji/);
  assert.doesNotMatch(brief, /ButtonBlock` ma wyłącznie `fontSize`|nie są sprawdzane/);
});

test('global templates use activePostId and snapshots use the layout identity resource', () => {
  const production = read(path.join(references, 'production-site-benchmark.md'));
  const headerSettings = read(path.join(references, 'header-template-settings.md'));

  assert.match(skill, /globalTemplates\.header\/footer\.activePostId/);
  assert.match(skill, /selectionSource: canonical\|host-filter/);
  assert.match(skill, /`id`, `postType`, `viewUrl`, and the token field named by the live\s+`versionField` \(currently `postModifiedGmt`\)/);
  assert.match(skill, /--render-context-url/);
  assert.match(skill, /never assume a document is a\s+`page` or call `\/wp\/v2\/pages\/\{id\}`/);
  assert.match(production, /Creation publishes the document but does not activate it/);
  assert.match(production, /selectionResource[\s\S]*`postId`[\s\S]*`expectedRevision`/);
  assert.match(production, /resulting `activePostId` as `\{postId\}`/);
  assert.match(production, /`patch-validate` followed by the emitted `patch-save`/);
  assert.match(production, /layout's\s+`postModifiedGmt` is not the selection revision/);
  assert.match(production, /exactly one\s+public Monteby header or footer/);
  assert.match(production, /templates\.resources\.title[\s\S]*expectedRevision/);
  assert.ok(skill.includes('references/header-template-settings.md'));
  assert.ok(production.includes('header-template-settings.md'));
  assert.match(headerSettings, /globalTemplates\.header\.settingsResource/);
  assert.match(headerSettings, /`readMethod`, `writeMethod`, `path`, `versionField`/);
  assert.match(headerSettings, /`shrink_targets`[\s\S]*saved\s+direct root Section/);
  assert.match(headerSettings, /A `200` alone does not prove the change/);
  assert.match(headerSettings, /JavaScript disabled/);
});

test('production runbook diagnoses icon profiles without a permanent cache workaround', () => {
  const production = read(path.join(references, 'production-site-benchmark.md'));

  assert.match(production, /standard Builder layout save invalidates the font\s+dependency profile/);
  assert.match(production, /`font_profile`/);
  assert.match(production, /`documents`[\s\S]*`icons`[\s\S]*`unknownIcons`\/`reasons`[\s\S]*`iconsComplete`/);
  assert.match(production, /not permission for a permanent\s+flush workaround/);
});

test('global logo authoring is bounded to the discovered Monteby Branding resource', () => {
  const production = read(path.join(references, 'production-site-benchmark.md'));

  assert.match(skill, /Global site branding is a separate, explicitly authorized site-wide task/);
  assert.match(skill, /wordpress-layout-client\.js branding-snapshot/);
  assert.match(skill, /emitted `branding-save` action/);
  assert.match(skill, /discover\s+`siteBranding\.resource` from the full live contract/);
  assert.match(skill, /`\/monteby\/v1\/site\/branding`, `revision`, and `expectedRevision` exactly/);
  assert.match(skill, /approved public WordPress media URL/);
  assert.match(skill, /Never use\s+`\/wp\/v2\/settings`, `custom_logo`, `site_logo`, `set_theme_mod`\/theme mods/);
  assert.match(skill, /full `\/gotoweb-craft\/v1\/settings` resource, post meta/);
  assert.match(skill, /layout-local `logoAttachmentId`[\s\S]*one-off responsive SiteBranding widget override/);
  assert.match(skill, /never retry automatically/);
  assert.match(skill, /canonical public `SiteBranding` render/);
  assert.match(production, /send only `logoUrl` plus `expectedRevision`/);
  assert.match(production, /A branding `409` or `428` requires a new snapshot and manual review/);
});

test('subpixel and source-text policies preserve strict verdict semantics', () => {
  assert.match(skill, /1\.00px/);
  assert.match(skill, /0\.50px/);
  assert.match(skill, /--subpixel-authorization FILE/);
  assert.match(skill, /This verdict is never 1:1/);
  assert.match(skill, /`missing`, `truncatedOrChanged`, or\s+`duplicateCountMismatch`/);
  assert.match(skill, /does not maintain a shared or\s+automatic cross-site residual registry/);
});

test('mechanical guidance binds icons, client copy, batch saves, and public props to executable gates', () => {
  const protocol = read(path.join(references, 'mechanical-workflow-protocol.md'));
  const quickStart = read(path.join(references, 'quick-start-runbook.md'));
  const workflow = read(path.join(root, '.github', 'workflows', 'windows-browser-preflight.yml'));
  const requiredScripts = [
    'browser-preflight.js',
    'batch-layout-client.js',
    'icon-mapping.js',
    'verify-client-content.js',
    'verify-public-props.js',
  ];

  for (const script of requiredScripts) {
    assert.equal(fs.existsSync(path.join(root, 'monteby-site-authoring', 'scripts', script)), true, `${script} exists`);
    assert.match(`${skill}\n${protocol}\n${quickStart}`, new RegExp(script.replace('.', '\\.')));
  }
  assert.match(skill, /monteby-client-content-document` v2/);
  assert.match(skill, /U\+00A0 non-breaking spaces remain distinct/);
  assert.match(protocol, /patch-validates every page before the first save/);
  assert.match(protocol, /Resume re-preflights every unapplied page/);
  assert.match(protocol, /1440\/834\/390.*375px/s);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s*(?:push|schedule):/m);
  assert.match(workflow, /MONTEBY_PREFLIGHT_URL: \$\{\{ inputs\.url \}\}/);
  assert.match(workflow, /shell: pwsh/);
  assert.match(workflow, /shell: bash/);
  assert.match(workflow, /--url "\$MONTEBY_PREFLIGHT_URL"/);
  assert.doesNotMatch(workflow, /shell:\s*true|npx\.cmd/);
});

test('Builder 1.6 guidance gates composition resources and bounds request-scoped render filters', () => {
  const protocol = read(path.join(references, 'mechanical-workflow-protocol.md'));
  const brief = read(path.join(references, 'brief-to-monteby.md'));

  assert.match(brief, /`compositionPlan` przed[\s\S]*`compositionInstantiate` przed/);
  assert.match(brief, /deskryptora w `authoring\.compositions\.resources`/);
  assert.match(brief, /sama flaga capability nie[\s\S]*zapamiętanego adresu/);
  assert.match(protocol, /explicitly publishes `abilities: false`[\s\S]*`feature_unavailable`/);
  assert.match(protocol, /missing or malformed value remains[\s\S]*`blocked_contract_inconsistency`/);
  assert.match(protocol, /Trusted request-scoped render filters/);
  assert.match(protocol, /authenticated the request and checked the relevant edit or[\s\S]*design capability/);
  assert.match(protocol, /never enable one from an arbitrary[\s\S]*public query parameter, cookie or page payload/);
  assert.match(protocol, /`monteby\/render\/layout_json`/);
  assert.match(protocol, /`monteby\/render\/global_styles`/);
  assert.match(protocol, /`monteby\/render\/global_template_post_id`/);
  assert.match(protocol, /must not persist layouts, selections or styles/);
  assert.match(protocol, /bypass[\s\S]*caches and must not populate them/);
  assert.match(protocol, /canonical completion still requires the[\s\S]*versioned write/);
});

test('site-authoring uses the live company profile instead of hardcoded identity data', () => {
  const skill = read(skillPath);

  assert.match(skill, /live response includes `companyProfile`/);
  assert.match(skill, /authoritative public identity/);
  assert.match(skill, /`dynamicFields\.fields` keys that\s+start with `company_`/);
  assert.match(skill, /Do not\s+copy those values into static widget props/);
  assert.match(skill, /Never infer missing identity data from screenshots/);
  assert.match(skill, /`company_phone_url`\s+or `company_email_url` binding is the canonical link target/);
  assert.match(skill, /do not construct a\s+`tel:` or `mailto:` value from display text/);
});

test('page-role guidance binds AI SEO writes to the live contract and canonical graph', () => {
  const skill = read(skillPath);
  const brief = read(path.join(references, 'brief-to-monteby.md'));
  const guidance = read(path.join(references, 'page-role-and-schema.md'));

  assert.match(skill, /references\/page-role-and-schema\.md/);
  assert.match(skill, /Never infer a role from a slug, write raw JSON-LD/);
  assert.match(brief, /`seo`, `seoOwnership` i `seoGraph`/);
  assert.match(brief, /nie\s+wyprowadzaj jej ze slugu ani długości treści/);
  assert.match(guidance, /`layoutPersistence\.seo\.owner` i jego `authorable`/);
  assert.match(guidance, /`blocked_seo_owner`/);
  assert.match(guidance, /Wyślij kompletny obiekt `seo` zgodny z\s+live `required`/);
  assert.match(guidance, /surowego JSON-LD ani własnego `@graph`/);
  assert.match(guidance, /Rola jest decyzją treściową, nie heurystyką URL/);
  assert.match(guidance, /Article, TechArticle i Service nie zastępują WebPage/);
  assert.match(guidance, /organizacja nie jest\s+osobą zastępczą/);
  assert.match(guidance, /FAQ musi pochodzić z widocznych pytań i odpowiedzi Buildera/);
  assert.match(guidance, /`role\.authored`, `role\.effective`, `role\.schemaType`, `role\.pageType`/);
  assert.match(guidance, /`yoast-adapter-projection`/);
  assert.match(guidance, /publiczną stronę renderowaną przez WordPress\/PHP\s+bez wykonywania JavaScriptu/);
  assert.match(guidance, /dokładnie jeden dokument\/graf standardowego JSON-LD/);
  assert.match(guidance, /Bez tej bramki wynik pozostaje `diagnostic_passed`/);
});

test('expert-content guidance binds authoring to evidence and the live widget contract', () => {
  const skill = read(skillPath);
  const brief = read(path.join(references, 'brief-to-monteby.md'));
  const guidance = read(path.join(references, 'expert-content-authoring.md'));

  assert.match(skill, /references\/expert-content-authoring\.md/);
  assert.match(skill, /never invent an author, reviewer, verification\s+date, source, profile, or factual answer/);
  assert.match(skill, /server-published expert directory/);
  assert.match(skill, /layoutPersistence\.contentQualityAudit/);
  assert.match(skill, /`passed`, `complete` and\s+`serverRendered` are all true/);
  assert.match(brief, /`QuickAnswer`, `PostInfo`, `AuthorBox` i `Sources`/);
  assert.match(brief, /tylko wtedy, gdy publikuje je\s+żywy kontrakt/);
  assert.match(guidance, /`GET \/wp-json\/monteby\/v1\/contract`/);
  assert.match(guidance, /właściwości, typy,\s+limity repeaterów, dozwoleni rodzice i kontrolki/);
  assert.match(guidance, /To `blocked_product_gap`/);
  assert.match(guidance, /`contract\.layoutPersistence\.editorial`/);
  assert.match(guidance, /GET \/wp-json\/monteby\/v1\/pages\/\{postId\}\/editorial/);
  assert.match(guidance, /`expectedContentSha256` z `verification\.currentContentSha256`/);
  assert.match(guidance, /Status `409` oznacza, że treść zmieniła się od odczytu/);
  assert.match(guidance, /`verification\.status` przechodzi na `stale`/);
  assert.match(guidance, /nie kopiuj wtedy\s+`verifiedAt`/);
  assert.match(guidance, /`contract\.layoutPersistence\.editorial\.automation`/);
  assert.match(guidance, /pierwsza pasująca reguła wygrywa/);
  assert.match(guidance, /Masowe przypisanie rozpocznij przez zasób `bulkPreview`/);
  assert.match(guidance, /pobierz następną od `nextOffset`/);
  assert.match(guidance, /Do `bulkApply` przekaż bez zmian `rulesRevision`, `previewToken`/);
  assert.match(guidance, /Nie buduj operacji samodzielnie/);
  assert.match(guidance, /bulk_assignment_never_confirms_review/);
  assert.match(guidance, /`contentQualityAudit`/);
  assert.match(guidance, /`roleRequirements`/);
  assert.match(guidance, /znalezienie nie jest patchem ani zgodą na automatyczną zmianę/);
  assert.match(guidance, /`complete: false` oznacza, że brak kolejnych znalezisk nie jest zaliczeniem/);
  assert.match(guidance, /`serverRendered: true`/);
  assert.match(guidance, /`missing_sources` nie pozwala dodać prawdopodobnego linku/);
  for (const widget of ['QuickAnswer', 'PostInfo', 'AuthorBox', 'Sources']) {
    assert.ok(guidance.includes('### `' + widget + '`'), `guidance documents ${widget}`);
  }
  assert.match(guidance, /Nie ustawiaj `verifiedDate` tylko dlatego, że agent zbudował lub zapisał stronę/);
  assert.match(guidance, /organizacja\s+nie jest osobą zastępczą/);
  assert.match(guidance, /pusty tekst alternatywny jest błędem\s+dostępności/);
  assert.match(guidance, /`primary: true` oznacza materiał pierwotny/);
  assert.match(guidance, /nie jest zgodą na zapisanie wadliwego URL/);
  assert.match(guidance, /`2026-02-30`/);
  assert.match(guidance, /dokładnie jedno właściwe H1/);
  assert.match(guidance, /pochodzenie danych autora\/recenzenta/);
});

test('IndexNow guidance separates queue acceptance, provider response, and indexing', () => {
  const skill = read(skillPath);
  const guidance = read(path.join(references, 'indexnow.md'));

  assert.match(skill, /indexing\.indexNow/);
  assert.match(skill, /page-save acceptance and IndexNow delivery as\s+separate facts/);
  assert.match(guidance, /A `202` from Monteby's manual-submit resource means the queue accepted/);
  assert.match(guidance, /Never report “submitted to IndexNow” from the page-save response alone/);
  assert.match(guidance, /Drafts, private content, password-protected content, templates, revisions/);
  assert.match(guidance, /do not run the worker automatically after queue acceptance/);
  assert.match(guidance, /Never equate any of these with “indexed by a search engine.”/);
});

test('llms.txt guidance binds one owner, exact preview evidence, and public bytes', () => {
  const skill = read(skillPath);
  const guidance = read(path.join(references, 'llms-txt.md'));

  assert.match(skill, /indexing\.llmsTxt/);
  assert.match(skill, /references\/llms-txt\.md/);
  assert.match(skill, /authenticated preview's exact bytes and SHA-256/);
  assert.match(skill, /never\s+permission to crawl or train, proof of AI use\/citation, or an AEO verdict/);
  assert.match(guidance, /`disabled` — Builder intentionally serves no generated `\/llms\.txt`/);
  assert.match(guidance, /`external` — another component owns the address/);
  assert.match(guidance, /Never switch the owner, enable a section or change a case-study post-type map/);
  assert.match(guidance, /ordinary unauthenticated GET without cookies or a WordPress nonce/);
  assert.match(guidance, /bytes identical to the authenticated preview/);
  assert.match(guidance, /Never infer a service, contact page, author or case study from a title, slug/);
  assert.match(guidance, /When `sameSiteUrlsOnly` is true/);
  assert.match(guidance, /`llms_txt_public_verified`/);
  assert.match(guidance, /Never rewrite these as “visible to AI”, “indexed by AI” or “AEO complete”/);
});

test('traffic-source guidance uses one live classifier and label-boundary evidence', () => {
  const skill = read(skillPath);
  const guidance = read(path.join(references, 'traffic-sources.md'));

  assert.match(skill, /analytics\.trafficSources/);
  assert.match(skill, /references\/traffic-sources\.md/);
  assert.match(skill, /one classifier shared by analytics and attribution/);
  assert.match(skill, /Never classify from a product name, screenshot, arbitrary substring or User\s+Agent/);
  assert.match(skill, /never publish a raw campaign value, referrer path or unknown host/);
  assert.match(guidance, /live ordered `rules`, closed channel\s+lists, precedence and parameter names are authoritative/);
  assert.match(guidance, /must not add a second script, data-layer lookup, theme\s+condition or form-specific mapping/);
  assert.match(guidance, /Raw UTM values, click identifiers, query strings,\s+referrer paths and arbitrary hosts/);
  assert.match(guidance, /campaign or click identifier is classified before the referrer/);
  assert.match(guidance, /A newly observed campaign\s+replaces the complete campaign record/);
  assert.match(guidance, /`chatgpt\.com` may match `chatgpt\.com` and `share\.chatgpt\.com`/);
  assert.match(guidance, /must not match\s+`evilchatgpt\.com` or `chatgpt\.com\.evil\.example`/);
  assert.match(guidance, /Never classify traffic by User Agent/);
  assert.match(guidance, /does not prove that an AI crawler visited the page/);
  assert.match(guidance, /destination still inherits\s+the consent policy published by the analytics runtime/);
  assert.match(guidance, /Changing `analytics\.trafficSources` affects the whole site/);
  assert.match(guidance, /verify that\s+analytics and attribution expose the same normalized rule order/);
});

test('Environment Doctor guidance keeps diagnostics bounded and repairs separately authorized', () => {
  const skill = read(skillPath);
  const guidance = read(path.join(references, 'environment-doctor.md'));

  assert.match(skill, /contract\.environmentDoctor/);
  assert.match(skill, /references\/environment-doctor\.md/);
  assert.match(skill, /Fetch its passive\s+report first/);
  assert.match(skill, /Run the active resource only when the user explicitly requested/);
  assert.match(skill, /finding is evidence, never repair authority/);
  assert.match(guidance, /advertised resources, modes, groups and\s+safety flags are authoritative/);
  assert.match(guidance, /bounded `evidence` containing no secret and no absolute filesystem path/);
  assert.match(guidance, /A `warning` is not an error/);
  assert.match(guidance, /does not authorize overwriting it/);
  assert.match(guidance, /does not discover every reverse-proxy limit/);
  assert.match(guidance, /not proof that HTTP can\s+download the file/);
  assert.match(guidance, /Call `resources\.run` only when the user explicitly requested/);
  assert.match(guidance, /only persistent-content exercise must be a newly created draft/);
  assert.match(guidance, /unconditional deletion in a\s+`finally` path/);
  assert.match(guidance, /`temporaryDraftCreated: true`/);
  assert.match(guidance, /`temporaryDraftDeleted: true`/);
  assert.match(guidance, /must not submit an external request, clear caches, edit an\s+existing post/);
  assert.match(guidance, /`blocked_environment_doctor_safety`/);
  assert.match(guidance, /Never repair from the report automatically/);
});

test('query-loop guidance binds every public control to live host choices and one exact graph', () => {
  const skill = read(skillPath);
  const brief = read(path.join(references, 'brief-to-monteby.md'));
  const guidance = read(path.join(references, 'query-loop-authoring.md'));

  assert.match(skill, /references\/query-loop-authoring\.md/);
  assert.match(skill, /authoring\.relationshipRules\.queryControls/);
  assert.match(brief, /`QueryLoop`, `FilterBar`,\s+`SearchControl`, `SortControl` i `ActiveFilters`/);
  assert.match(guidance, /`GET \/wp-json\/monteby\/v1\/contract`/);
  assert.match(guidance, /`hostChoices\.queryLoop\.templates`, `emptyTemplates`, `postTypes`/);
  assert.match(guidance, /dokładnie jeden `QueryLoop` w całej node mapie/);
  assert.match(guidance, /Nie dołączaj publicznych kontrolek do pętli z `source="inherit"`/);
  assert.match(guidance, /`FilterBar\.postType` musi być zgodny z `QueryLoop\.postType`/);
  assert.match(guidance, /REST-visible, skalarne pola/);
  assert.match(guidance, /Publiczny adres przenosi wyłącznie identyfikator zapisanej opcji/);
  assert.match(guidance, /surowe `orderBy`, `order`,\s+`metaKey`/);
  assert.match(guidance, /Domyślnie traktuj warianty filtrowane jako `noindex`/);
  assert.match(guidance, /nie traktuj podzbioru jako zgody na indeksowanie\s+supersetu/);
  assert.match(guidance, /Tryb\s+`infinite`[\s\S]*serwerowy link progresywnego\s+fallbacku/);
  assert.match(guidance, /`patch-validate`, potem wyłącznie\s+emitowany `patch-save`/);
  assert.match(guidance, /z JavaScriptem i bez niego/);
});

test('partial operation guidance binds preflight evidence and forbids inferred API shapes', () => {
  const guidance = read(path.join(references, 'partial-layout-operations.md'));
  assert.match(guidance, /operationSchemas/);
  assert.match(guidance, /never remember or construct endpoints/);
  assert.match(guidance, /`unsetProps` only\s+when the live `update_props` schema exposes it/);
  assert.match(guidance, /postModifiedGmt/);
  assert.match(guidance, /operationsSha256/);
  assert.match(guidance, /candidateLayoutSha256/);
  assert.match(guidance, /Never automatically retry/);
  assert.match(
    guidance,
    /layout\/restore \{ revisionId, expectedModifiedGmt,\s+expectedDocumentSha256 \}/,
  );
  assert.match(guidance, /currentPostModifiedGmt[^]*currentDocumentSha256/);
  assert.match(guidance, /`hasLayout: true`/);
  assert.match(guidance, /rejects a missing or corrupt target layout before\s+mutation/);
});

test('accessibility fix guidance requires exact diff review and the canonical operation preflight', () => {
  const skill = read(skillPath);
  const partial = read(path.join(references, 'partial-layout-operations.md'));
  const guidance = read(path.join(references, 'accessibility-audit-fixes.md'));

  assert.match(skill, /references\/accessibility-audit-fixes\.md/);
  assert.match(skill, /show every advertised `changes` entry, obtain\s+explicit approval/);
  assert.match(skill, /Never invent a fix for a\s+finding, apply one to another `documentId`, auto-apply it, or auto-save it/);
  assert.match(partial, /audit's operation and exact diff are\s+immutable evidence/);
  assert.match(guidance, /`layoutPersistence\.accessibilityAudit`/);
  assert.match(guidance, /`complete: false`[\s\S]*absence of a finding is not a\s+pass/);
  assert.match(guidance, /`finding\.nodeId` equals `fix\.operation\.nodeId`/);
  assert.match(guidance, /`finding\.documentId` is the document being edited/);
  assert.match(guidance, /Never invent an alternative text, label, color, ARIA value, or patch/);
  assert.match(guidance, /Require explicit approval for that exact proposal/);
  assert.match(guidance, /containing only the advertised\s+`fix\.operation`/);
  assert.match(guidance, /Run `patch-validate`/);
  assert.match(guidance, /Execute only the emitted `patch-save` action/);
  assert.match(guidance, /A version conflict invalidates both\s+the approval evidence and preflight/);
  assert.match(guidance, /open that exact\s+`documentId` as a separate authoring run/);
});

test('owned HTML route uses the measured runner, deterministic plan, and canonical PHP gate', () => {
  const skill = read(skillPath);
  const protocol = read(path.join(references, 'mechanical-workflow-protocol.md'));

  assert.match(skill, /scripts\/run-visual-iteration\.js/);
  assert.match(skill, /generic measured path in\s+`scripts\/draft-monteby-layout\.js`/);
  assert.match(skill, /mechanical plan written with\s+`--plan-out`/);
  assert.match(skill, /`allSurfacesMapped`/);
  assert.match(skill, /plan\/layout\/contract\/manifest SHA-256 bindings/);
  assert.match(skill, /scripts\/apply-layout-repair-queue\.js/);
  assert.match(skill, /never translate the\s+queue into a manual edit/);
  assert.match(skill, /runner invokes the generic measured path/);
  assert.match(skill, /[Dd]o\s+not rerun the drafter after a passing runner/);
  assert.match(skill, /Do not replace this path with a browser snippet, a hand-written `build\.mjs`/);
  assert.match(skill, /runner's `diagnostic_passed` remains non-canonical/);
  assert.match(skill, /saved canonical WordPress\/PHP page/);
  assert.match(skill, /Never select these while a page-reproduction report chain is active/);
  assert.match(protocol, /at\s+most 64 normal-flow bands, 24 meaningful media surfaces per band, 256 text\s+surfaces per band, and 3200 CSS pixels per band/);
  assert.match(protocol, /never samples or truncates the reference/);
  assert.match(protocol, /both contract files, and both manifests/);
  assert.match(protocol, /zero mismatched pixels, zero aggregate percent/);
  assert.doesNotMatch(skill, /extract-reference-spec|spec-to-layout/);
});

test('custom-widget example renders and escapes every exposed image prop', () => {
  const guidance = read(path.join(references, 'custom-widget-registration.md'));

  assert.match(guidance, /'image' => ''/);
  assert.match(guidance, /'imageAlt' => ''/);
  assert.match(guidance, /\$imageMarkup = sprintf/);
  assert.match(guidance, /esc_url\(\$image\)/);
  assert.match(guidance, /esc_attr\(\$imageAlt\)/);
  assert.match(guidance, /<section class="theme-client-hero">%s<h1 style="color:%s">%s<\/h1>/);
  assert.match(guidance, /Do not expose an editable prop that the render callback ignores/);
});

test('residual CSS is opt-in site-specific debt and never completion evidence', () => {
  const skill = read(skillPath);
  const residuals = read(path.join(references, 'child-theme-residual-styles.md'));
  const combined = `${skill}\n${residuals}`;

  assert.match(residuals, /Residual CSS is forbidden by default/);
  assert.match(residuals, /explicitly authorizes one\s+named, genuinely site-specific behavior/);
  assert.match(residuals, /If removing the residual makes the candidate fail the claimed match, the 1:1\s+verdict is unavailable/);
  assert.match(residuals, /blocked_residual_not_authorized/);
  assert.match(residuals, /scripts\/audit-reference-css\.mjs[\s\S]*does not grant authorization/);
  assert.match(residuals, /scripts\/emit-child-theme-css\.mjs/);
  assert.match(residuals, /Regenerate after every layout save/);
  assert.match(residuals, /rollback/);
  assert.doesNotMatch(combined, /residual CSS.*(?:required|prerequisite).*(?:completion|1:1)/i);
});

test('HTML and form guidance preserves contract detail without invented legal copy', () => {
  const html = read(path.join(references, 'html-to-monteby.md'));

  assert.match(html, /Decimal font weights and safe negative tracking/);
  assert.match(html, /weight\s+`437\.5` and tracking\s+`-0\.045em`/);
  assert.match(html, /`minWidth: "0px"`/);
  assert.match(html, /generic measured source/);
  assert.match(html, /`completion\.allBandsMapped: true`/);
  assert.match(html, /`completion\.truncated: false`/);
  assert.match(html, /A reset or\s+`type="button"` is not submit evidence/);
  assert.match(html, /Consent\/legal copy may be authored only when the user\/project supplied or approved/);
  assert.match(html, /Do not invent:[\s\S]*a controller or processing purpose/);
  assert.match(html, /A `428` means\s+the precondition is absent/);
  assert.match(html, /A `409` means another editor\s+changed\s+the page/);
});

test('widget-development guidance treats editor usability as a release contract', () => {
  const guidance = read(path.join(root, 'monteby-widget-development', 'SKILL.md'));

  assert.match(guidance, /Treat editor usability as part of the widget contract/);
  assert.match(guidance, /Repeaters must expose and enforce `minItems`\/`maxItems`/);
  assert.match(guidance, /preserve the active\/default item after add, move, or remove/);
  assert.match(guidance, /keep canvas state synchronized with the inspector/);
  assert.match(guidance, /support keyboard and focus behavior/);
  assert.match(guidance, /verify desktop\/tablet\/mobile preview behavior against the PHP\/compiled frontend/);
});

test('production-site benchmark guidance preserves site structure, SEO ownership, and release assets', () => {
  const guidance = read(path.join(references, 'production-site-benchmark.md'));
  const widgetGuidance = read(
    path.join(root, 'monteby-widget-development', 'references', 'widget-development-playbook.md'),
  );

  assert.match(guidance, /global header, and global footer as separate Monteby resources/);
  assert.match(guidance, /`WPMenu` must select a real host-provided WordPress menu/);
  assert.match(guidance, /generic four-side margin and padding have one owner: Advanced/);
  assert.match(guidance, /WordPress media modal as one collection/);
  assert.match(guidance, /Masonry passes only when variable image heights visibly affect both editor and frontend layout/);
  assert.match(guidance, /Yoast solely owns title, canonical, meta description, Open Graph, Twitter cards/);
  assert.match(guidance, /`dist\/settings\.js` and `dist\/settings\.css`/);
  assert.match(guidance, /Never copy Envato\/ThemeForest source, assets, demo content, classes, or scripts/);
  assert.doesNotMatch(guidance, /localhost|Społem|spolem/i);
  assert.match(widgetGuidance, /A color with zero widths renders no border/);
  assert.match(widgetGuidance, /unrelated Box\/Hover groups must not open/);
  assert.match(widgetGuidance, /fail on asset `404` or console errors/);
});

test('client-site handoff guidance keeps Codex and Claude instructions equivalent and secrets isolated', () => {
  const skill = read(skillPath);
  const handoff = read(path.join(references, 'client-site-handoff.md'));

  assert.match(skill, /references\/client-site-handoff\.md/);
  assert.match(skill, /`AGENTS\.md` and `CLAUDE\.md` semantically equivalent/);
  assert.match(handoff, /@AGENTS\.md/);
  assert.match(handoff, /one canonical body/);
  assert.match(handoff, /Run the project's actual Compose discovery and status commands/);
  assert.match(handoff, /`docker compose config --services`/);
  assert.match(handoff, /named volumes and bind mounts/);
  assert.match(handoff, /Never run or recommend `docker compose down -v`/);
  assert.match(handoff, /read-only WP-CLI/);
  assert.match(handoff, /If a project directory is not a Git repository, say so explicitly/);
  assert.match(handoff, /Do not assume an existing ignore file protects operational artifacts/);
  assert.match(handoff, /historical authoring directories as untrusted until audited and redacted/);
  assert.match(handoff, /deployment directory or package: immutable release snapshot/);
  assert.match(handoff, /Do not record administrator passwords, application passwords, cookies, nonces/);
  assert.match(handoff, /child theme as a hidden patch layer/);
  assert.match(handoff, /## Handoff Report/);
  assert.match(handoff, /origin, branch, commit SHA, upstream relation, and dirty state/);
  assert.match(handoff, /backup status, rollback procedure/);
  assert.match(handoff, /`CLAUDE\.md` resolves to the same contract as `AGENTS\.md`/);
  assert.doesNotMatch(handoff, /Społem|spolem|8194|8195|strona-projektowa/i);
});

test('legacy-components policy and WooCommerce authoring guidance match Builder 1.6.0', () => {
  const skill = read(skillPath);
  const legacyPolicy = read(path.join(references, 'legacy-components-policy.md'));
  const queryLoop = read(path.join(references, 'query-loop-authoring.md'));

  assert.doesNotMatch(legacyPolicy, /gotoweb contract/i);
  assert.match(legacyPolicy, /Monteby contract/);
  assert.doesNotMatch(legacyPolicy, /WooCommerce shells,\s+and `WPBridge`/);
  assert.match(legacyPolicy, /`WPBridge` is an active, schema-backed component/);
  assert.match(legacyPolicy, /\/monteby\/v1\/validate/);
  assert.match(legacyPolicy, /PUT \/monteby\/v1\/pages\/\{id\}\/layout/);
  assert.match(legacyPolicy, /\/operations/);
  assert.match(legacyPolicy, /legacy_component_not_authorable/);
  assert.match(legacyPolicy, /\/monteby\/v1\/preview[\s\S]*tolerates stored legacy nodes/);

  for (const doc of [skill, queryLoop]) {
    assert.match(doc, /PUT \/monteby\/v1\/pages\/\{productId\}\/layout/);
    assert.match(doc, /the_content/);
    assert.match(doc, /templateType:\s*"single-product"/);
    assert.match(doc, /WooCommerceProduct\*/);
    assert.match(doc, /archive:product/);
    assert.match(doc, /taxonomy:product_cat/);
    assert.match(doc, /price_html/);
    assert.match(doc, /add_to_cart_url/);
    assert.match(doc, /\[woocommerce_cart\]/);
    assert.match(doc, /\[woocommerce_checkout\]/);
    assert.match(doc, /\[woocommerce_my_account\]/);
  }
});
