// Fetches script.js, injects CONFIG for the selected test user, and produces
// a paste-ready console snippet + bookmarklet. No build step, no deps.

const GENERATED_DATE = '2026-07-27';

const $ = (id) => document.getElementById(id);
let templateSrc = '';

async function loadTemplate() {
  const res = await fetch('script.js');
  templateSrc = await res.text();
}

// Labels line up with FUNNEL_STEPS in script.js — index N here is the step a
// transaction abandons after.
const STEP_NAMES = [
  'view_add_learning_materials',
  'view_your_details',
  'view_survey_questions',
  'view_checkout_summary',
  'view_payment_details',
];

// Mirrors PRODUCTS in script.js — id/name/defaults must stay in sync with
// that file. Used only to render the override fields below.
const PRODUCTS = [
  { id: 'fc118899-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 1: Investment Environment - learning materials (23rd Edition)', tax: 0, shipping: 45 },
  { id: '233351b9-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 2: Investment Practice - learning materials (23rd Edition)', tax: 0, shipping: 7.5 },
  { id: '133584cf-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Bundle (3rd Edition)', tax: 0, shipping: 0 },
  { id: '0be9f43d-02ce-4112-a597-24fb3d34e3bb', name: 'Certificate in Impact Investing Exam', tax: 0, shipping: 0 },
  { id: '111d2b9c-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing eLearning Materials (3rd Edition)', tax: 0, shipping: 0 },
  { id: '6254b131-01fe-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Hard Copy Learning Materials (3rd Edition)', tax: 0, shipping: 45 },
  { id: '64b0f948-8527-470a-b3b8-0868c1abf9bf', name: 'IMC Unit 1: Investment Environment Exam', tax: 0, shipping: 0 },
  { id: '7ec903f5-bf6d-4ea8-bd8b-dfa55f0590ec', name: 'IMC Unit 2: Investment Practice Exam', tax: 0, shipping: 0 },
];

function renderProductRows() {
  const container = $('productRows');
  container.innerHTML = PRODUCTS.map((p, i) => `
    <div class="product-row">
      <label class="mini include">
        <input type="checkbox" id="PRODUCT_INCLUDE_${i}" checked />
        <span class="product-name">${p.name}</span>
      </label>
      <label class="mini"><small>Qty</small><input type="number" step="1" min="1" id="PRODUCT_QTY_${i}" value="1" /></label>
      <label class="mini"><small>Tax</small><input type="number" step="0.01" min="0" id="PRODUCT_TAX_${i}" value="${p.tax}" /></label>
      <label class="mini"><small>Shipping</small><input type="number" step="0.01" min="0" id="PRODUCT_SHIPPING_${i}" value="${p.shipping}" /></label>
    </div>
  `).join('');
}

function num(id) {
  const v = Number($(id).value);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function money(id) {
  const v = Number($(id).value);
  return Number.isFinite(v) && v >= 0 ? v : 0;
}

function qty(id) {
  const v = Number($(id).value);
  return Number.isFinite(v) && v >= 1 ? Math.floor(v) : 1;
}

function pct(id) {
  return Math.min(100, num(id));
}

function readConfig() {
  const cfg = {};
  cfg.generatedDate = GENERATED_DATE;

  const tag = $('TEST_RUN_TAG').value.trim();
  cfg.testRunTag = tag || `test_users_${GENERATED_DATE}`;

  cfg.MIN_STEP_DELAY_MS = Number($('MIN_STEP_DELAY_MS').value);
  cfg.MAX_STEP_DELAY_MS = Number($('MAX_STEP_DELAY_MS').value);

  cfg.productSettings = PRODUCTS.map((p, i) => ({
    id: p.id,
    included: $('PRODUCT_INCLUDE_' + i).checked,
    quantity: qty('PRODUCT_QTY_' + i),
    tax: money('PRODUCT_TAX_' + i),
    shipping: money('PRODUCT_SHIPPING_' + i),
  }));

  cfg.successCount = num('SUCCESS_COUNT');
  cfg.failureCount = num('FAILURE_COUNT');
  cfg.abandonCounts = STEP_NAMES.map((_, i) => num('ABANDON_' + i));
  cfg.failureUrl = $('FAILURE_URL').value.trim();
  cfg.skipAddMaterialsPct = pct('SKIP_ADD_MATERIALS_PCT');
  cfg.skipSurveyPct = pct('SKIP_SURVEY_PCT');
  cfg.shuffle = $('SHUFFLE').checked;

  return cfg;
}

function totals(cfg) {
  const abandoned = cfg.abandonCounts.reduce((a, b) => a + b, 0);
  return { abandoned, total: cfg.successCount + cfg.failureCount + abandoned };
}

function validate(cfg) {
  const errs = [];
  if (!cfg.productSettings.some((p) => p.included)) errs.push('Include at least one product.');
  if (cfg.MIN_STEP_DELAY_MS > cfg.MAX_STEP_DELAY_MS) errs.push('Min step delay cannot exceed max.');
  if (totals(cfg).total === 0) errs.push('Configure at least one transaction.');
  if (cfg.failureCount > 0 && !cfg.failureUrl) errs.push('A failure URL is required when failures is above 0.');
  return errs;
}

function renderTotals(cfg) {
  const { abandoned, total } = totals(cfg);
  const el = $('totals');

  if (total === 0) {
    el.textContent = 'No transactions configured.';
    return;
  }

  const pct = (n) => Math.round((n / total) * 100);
  const parts = [
    `${total} transaction${total === 1 ? '' : 's'}`,
    `${cfg.successCount} success (${pct(cfg.successCount)}%)`,
    `${cfg.failureCount} failure (${pct(cfg.failureCount)}%)`,
    `${abandoned} abandoned (${pct(abandoned)}%)`,
  ];

  const breakdown = cfg.abandonCounts
    .map((n, i) => (n > 0 ? `${n} after ${STEP_NAMES[i]}` : null))
    .filter(Boolean);

  el.textContent = parts.join(' · ') + (breakdown.length ? ' — ' + breakdown.join(', ') : '');
}

function buildSnippet(cfg) {
  const json = JSON.stringify(cfg, null, 2);
  return templateSrc.replace('/*__CONFIG__*/', json);
}

function buildBookmarklet(snippet) {
  return 'javascript:' + encodeURIComponent(snippet);
}

function render() {
  const cfg = readConfig();
  const errs = validate(cfg);
  const status = $('status');

  renderTotals(cfg);
  $('FAILURE_URL').disabled = cfg.failureCount === 0;
  cfg.productSettings.forEach((p, i) => {
    $('PRODUCT_QTY_' + i).disabled = !p.included;
    $('PRODUCT_TAX_' + i).disabled = !p.included;
    $('PRODUCT_SHIPPING_' + i).disabled = !p.included;
  });

  if (errs.length) {
    status.style.color = 'var(--danger)';
    status.textContent = errs.join(' ');
    $('snippet').value = '';
    return null;
  }

  status.style.color = 'var(--muted)';
  status.textContent = `Ready. test_run: ${cfg.testRunTag}`;

  const snippet = buildSnippet(cfg);
  $('snippet').value = snippet;
  return snippet;
}

async function copy(text, okMsg) {
  const status = $('status');
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = $('snippet');
    ta.focus();
    ta.select();
    document.execCommand('copy');
  }
  status.style.color = 'var(--accent)';
  status.textContent = okMsg;
}

function wire() {
  $('cfg').addEventListener('input', render);
  $('cfg').addEventListener('change', render);

  $('copySnippet').addEventListener('click', () => {
    const s = render();
    if (s) copy(s, 'Console snippet copied — paste into the staging page console.');
  });

  $('copyBookmarklet').addEventListener('click', () => {
    const s = render();
    if (s) copy(buildBookmarklet(s), 'Bookmarklet copied — paste as a new bookmark URL, then click it on the page.');
  });
}

(async function init() {
  await loadTemplate();
  renderProductRows();
  wire();
  render();
})();
