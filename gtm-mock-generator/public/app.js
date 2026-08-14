// Fetches the engine template, injects CONFIG from the form, and produces
// a paste-ready console snippet + bookmarklet. No build step, no deps.

const NUMBER_FIELDS = [
  'NUM_USERS', 'START_INDEX', 'MIN_TXNS_PER_USER', 'MAX_TXNS_PER_USER',
  'MIN_FAILURES_PER_USER', 'MIN_CART_ITEMS', 'MAX_CART_ITEMS',
  'MIN_STEP_DELAY_MS', 'MAX_STEP_DELAY_MS',
];

const $ = (id) => document.getElementById(id);
let templateSrc = '';

async function loadTemplate() {
  const res = await fetch('engine.template.js');
  templateSrc = await res.text();
}

function readConfig() {
  const cfg = {};

  cfg.FAILURE_URL = $('FAILURE_URL').value.trim();

  for (const id of NUMBER_FIELDS) {
    if (id === 'START_INDEX') continue; // handled below
    cfg[id] = Number($(id).value);
  }

  // Auto-continue -> START_INDEX null so the snippet reads page localStorage.
  cfg.START_INDEX = $('AUTO_START').checked ? null : Number($('START_INDEX').value);

  cfg.SEND_USER_ID = $('SEND_USER_ID').checked;
  cfg.USER_ID_PREFIX = $('USER_ID_PREFIX').value;

  cfg.RESET_PROGRESS = $('RESET_PROGRESS').checked;

  const tag = $('TEST_RUN_TAG').value.trim();
  cfg.TEST_RUN_TAG = tag || null; // null -> engine generates console_<timestamp>

  return cfg;
}

function validate(cfg) {
  const errs = [];
  if (!cfg.FAILURE_URL) errs.push('Failure URL is required.');
  if (!(cfg.NUM_USERS >= 1)) errs.push('Users per run must be at least 1.');
  if (cfg.MIN_TXNS_PER_USER > cfg.MAX_TXNS_PER_USER) errs.push('Min transactions cannot exceed max.');
  if (cfg.MIN_CART_ITEMS > cfg.MAX_CART_ITEMS) errs.push('Min cart items cannot exceed max.');
  if (cfg.MIN_STEP_DELAY_MS > cfg.MAX_STEP_DELAY_MS) errs.push('Min step delay cannot exceed max.');
  if (cfg.START_INDEX !== null && !(cfg.START_INDEX >= 1)) errs.push('Start index must be at least 1.');
  return errs;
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

  if (errs.length) {
    status.style.color = 'var(--danger)';
    status.textContent = errs.join(' ');
    $('snippet').value = '';
    return null;
  }

  status.style.color = 'var(--muted)';
  status.textContent = cfg.START_INDEX === null
    ? 'Ready. Start index: auto-continue from the page.'
    : `Ready. Start index: ${cfg.START_INDEX}.`;

  const snippet = buildSnippet(cfg);
  $('snippet').value = snippet;
  return snippet;
}

async function copy(text, okMsg) {
  const status = $('status');
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    // Fallback for permission-restricted contexts.
    const ta = $('snippet');
    ta.focus();
    ta.select();
    document.execCommand('copy');
  }
  status.style.color = 'var(--accent)';
  status.textContent = okMsg;
}

function wire() {
  // Re-render on any input change.
  $('cfg').addEventListener('input', render);

  // Toggle the manual start-index field with the auto checkbox.
  $('AUTO_START').addEventListener('change', () => {
    $('START_INDEX').disabled = $('AUTO_START').checked;
    render();
  });

  // Disable the prefix input when user identity is off.
  $('SEND_USER_ID').addEventListener('change', () => {
    $('USER_ID_PREFIX').disabled = !$('SEND_USER_ID').checked;
    render();
  });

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
  wire();
  render();
})();
