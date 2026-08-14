(async function () {
  // CONFIG is injected by the generator UI. Do not edit by hand here.
  const CONFIG = /*__CONFIG__*/;

  // A per-batch tag is computed at paste time so every run is uniquely
  // identifiable (used to exclude this data from real reporting later).
  if (!CONFIG.TEST_RUN_TAG) CONFIG.TEST_RUN_TAG = 'console_' + Date.now();

  // ---- Duplicate avoidance ------------------------------------------------
  // Progress is stored in THIS page's localStorage. Re-pasting the snippet in
  // a new console session auto-continues after the last completed user index,
  // so you never re-run indices that already fired. Set CONFIG.START_INDEX to
  // a number to force a start, or CONFIG.RESET_PROGRESS = true to wipe it.
  const PROGRESS_KEY = 'imc_mock_checkout_progress';
  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? JSON.parse(raw) : { lastCompletedIndex: 0 };
    } catch (e) {
      return { lastCompletedIndex: 0 };
    }
  }
  function saveProgress(lastCompletedIndex) {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify({ lastCompletedIndex }));
    } catch (e) {}
  }

  const PRODUCTS = [
    { id: 'fc118899-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 1: Investment Environment - learning materials (23rd Edition)', price: 135, category: 'Material' },
    { id: '233351b9-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 2: Investment Practice - learning materials (23rd Edition)', price: 145, category: 'Material' },
    { id: '133584cf-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Bundle (3rd Edition)', price: 545, category: 'MixedBundle' },
    { id: '0be9f43d-02ce-4112-a597-24fb3d34e3bb', name: 'Certificate in Impact Investing Exam', price: 390, category: 'Exam' },
    { id: '111d2b9c-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing eLearning Materials (3rd Edition)', price: 155, category: 'Material' },
    { id: '6254b131-01fe-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Hard Copy Learning Materials (3rd Edition)', price: 115, category: 'Material' },
    { id: '64b0f948-8527-470a-b3b8-0868c1abf9bf', name: 'IMC Unit 1: Investment Environment Exam', price: 350, category: 'Exam' },
    { id: '7ec903f5-bf6d-4ea8-bd8b-dfa55f0590ec', name: 'IMC Unit 2: Investment Practice Exam', price: 375, category: 'Exam' },
  ];

  // Postage is never picked directly - it's attached automatically when a
  // "physical" product below is in the cart, and only appears as its own
  // line item at the final success step (matches query.md: shipping value
  // appears from view_survey_questions onward, the postage item itself only
  // shows up in items[] at view_payment_success).
  const POSTAGE_MAP = {
    'fc118899-3bf2-f011-8406-002248c89427': { item_id: '95d1c370-3df2-f011-8406-002248c89427', item_name: 'Postage IMC - RW - OTM Volume 1: Investment Environment (23rd Edition)', price: 45, category: 'Postage' },
    '233351b9-3bf2-f011-8406-002248c89427': { item_id: '142da226-3ef2-f011-8406-002248c89427', item_name: 'Postage IMC - UK - OTM Volume 2: Investment Practice (23rd Edition)', price: 7.5, category: 'Postage' },
    '6254b131-01fe-f011-8406-002248c89e18': { item_id: '838a932b-6100-f111-8407-002248c89e18', item_name: 'Postage IIC - RW - OTM Certificate in Impact Investing Hard Copy Learning Materials (3rd edition)', price: 45, category: 'Postage' },
  };

  // Only one real failure example exists in query.md - reused verbatim since
  // it's confirmed to match the GTM trigger on the failure URL.
  const FAILURE_REASONS = [{ status: 'NotAuthed', code: '2000', desc: 'undefined' }];

  const FUNNEL_STEPS = ['view_add_learning_materials', 'view_your_details', 'view_survey_questions', 'view_checkout_summary', 'view_payment_details'];

  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

  function sample(arr, count) {
    const pool = [...arr];
    const picked = [];
    for (let i = 0; i < count && pool.length; i++) picked.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    return picked;
  }

  function makeUserId(index) {
    const prefix = CONFIG.USER_ID_PREFIX != null ? CONFIG.USER_ID_PREFIX : '9';
    return `${prefix}${String(index).padStart(6, '0')}${randInt(100, 999)}`;
  }

  function makeTransactionId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function makeFailureTransactionId() { return crypto.randomUUID().toUpperCase(); }

  function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function stepDelay() { return delay(randInt(CONFIG.MIN_STEP_DELAY_MS, CONFIG.MAX_STEP_DELAY_MS)); }

  function buildCartItems() {
    const count = randInt(CONFIG.MIN_CART_ITEMS, CONFIG.MAX_CART_ITEMS);
    return sample(PRODUCTS, count).map((p) => ({ item_name: p.name, item_id: p.id, price: p.price, quantity: 1, item_category: p.category }));
  }

  function findPostage(items) {
    for (const item of items) if (POSTAGE_MAP[item.item_id]) return POSTAGE_MAP[item.item_id];
    return null;
  }

  function subtotal(items) { return items.reduce((sum, i) => sum + i.price * i.quantity, 0); }

  function pushDataLayer(obj) {
    window.dataLayer = window.dataLayer || [];
    // On the real site each funnel step is its own page load with a fresh
    // dataLayer, so only one ecommerce object is ever live at a time. Here we
    // fire every step on ONE page, and GTM recursively MERGES the ecommerce
    // object across pushes - stale items/keys from a prior step would bleed
    // into the next. Pushing `ecommerce: null` first clears it, replicating
    // the fresh-page behaviour. (This push has no `event`, so it fires no tags.)
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(obj);
    console.log('[push]', obj.event, obj.ecommerce.transaction_id, obj.ecommerce.value);
  }

  function setUser(userId) {
    window.dataLayer = window.dataLayer || [];
    // user_id stays as the gtag 'set' command (unchanged from the real site):
    // gtag('set', { user_id: ... }) compiles to this dataLayer push.
    window.dataLayer.push(['set', { user_id: userId }]);
    // hashed_user_id is surfaced as a plain top-level dataLayer key so your
    // DLV `hashed_user_id` (Version 2) reads it directly. Same value as user_id.
    window.dataLayer.push({ hashed_user_id: userId });
  }

  async function runTransaction(forceFailure) {
    const items = buildCartItems();
    const postage = findPostage(items);
    const value = subtotal(items);
    const transactionId = forceFailure ? makeFailureTransactionId() : makeTransactionId();

    for (let i = 0; i < FUNNEL_STEPS.length; i++) {
      const shipping = i >= 2 && postage ? postage.price : 0;
      pushDataLayer({ event: FUNNEL_STEPS[i], ecommerce: { transaction_id: transactionId, value, currency: 'GBP', tax: 0, shipping, items }, test_run: CONFIG.TEST_RUN_TAG });
      await stepDelay();
    }

    if (forceFailure) {
      const reason = sample(FAILURE_REASONS, 1)[0];
      const url = `${CONFIG.FAILURE_URL}?transactionId=${transactionId}&status=${reason.status}&code=${reason.code}&desc=${reason.desc}`;
      console.warn('[failure] opening', url);
      window.open(url, '_blank');
      await stepDelay();
      return;
    }

    const finalShipping = postage ? postage.price : 0;
    const finalItems = postage ? [...items, { item_name: postage.item_name, item_id: postage.item_id, price: postage.price, quantity: 1, item_category: postage.category }] : items;
    pushDataLayer({ event: 'view_payment_success', ecommerce: { transaction_id: transactionId, value: value + finalShipping, currency: 'GBP', tax: 0, shipping: finalShipping, items: finalItems }, test_run: CONFIG.TEST_RUN_TAG });
    await stepDelay();
  }

  async function runUser(index) {
    const userId = makeUserId(index);
    if (CONFIG.SEND_USER_ID) setUser(userId);
    const txnCount = randInt(CONFIG.MIN_TXNS_PER_USER, CONFIG.MAX_TXNS_PER_USER);
    const failureCount = Math.min(CONFIG.MIN_FAILURES_PER_USER, txnCount);
    const flags = Array.from({ length: txnCount }, (_, i) => i < failureCount);
    for (let i = flags.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [flags[i], flags[j]] = [flags[j], flags[i]];
    }
    console.log(`=== user ${index} (${userId}) - ${txnCount} txns, ${failureCount} failures ===`);
    for (const flag of flags) await runTransaction(flag);
  }

  if (typeof window.google_tag_manager === 'undefined') {
    console.warn('window.google_tag_manager not found on this page - GTM may not be loaded here. Events will still push to dataLayer but may not fire tags.');
  }

  if (CONFIG.RESET_PROGRESS) saveProgress(0);
  const progress = loadProgress();
  const startIndex = (CONFIG.START_INDEX != null) ? CONFIG.START_INDEX : progress.lastCompletedIndex + 1;
  console.log(`Resuming from user index ${startIndex} (last completed index was ${progress.lastCompletedIndex}) - batch tag ${CONFIG.TEST_RUN_TAG}`);

  for (let i = 0; i < CONFIG.NUM_USERS; i++) {
    const userIndex = startIndex + i;
    await runUser(userIndex);
    saveProgress(userIndex);
  }

  const endIndex = startIndex + CONFIG.NUM_USERS - 1;
  console.log(`DONE. Ran users ${startIndex}-${endIndex}. Next run auto-continues from ${endIndex + 1}.`);
  console.log('test_run tag for this batch (save this to exclude later):', CONFIG.TEST_RUN_TAG);
})();
