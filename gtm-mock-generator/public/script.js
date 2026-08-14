// Generated: 2026-07-27
//
// Outcome-driven checkout mock. You declare how many transactions should
// succeed, fail at payment, and abandon at each funnel step; the script builds
// that exact mix and walks through it.
//
// Products are assigned round-robin so coverage stays even across the catalogue
// regardless of how many transactions you ask for. Excluded products are
// dropped from the pool entirely; included ones can each carry their own
// quantity.
//
// Events carry no user identity or membership fields — every dataLayer push
// is anonymous ecommerce data only.
(async function () {
  // CONFIG is injected by test-users.html. Do not edit by hand here.
  const CONFIG = /*__CONFIG__*/;

  // The 8 purchasable products from query.md (postage items #6, #9, #11 are
  // excluded — they're never bought directly, they're auto-attached below).
  // `tax`, `shipping`, `quantity` and `included` are per-item defaults; the
  // generator UI can override any of them via CONFIG.productSettings (applied
  // below), or edit them directly here for snippets built by hand. Setting
  // `included: false` drops a product from the round-robin pool entirely.
  const PRODUCTS = [
    { id: 'fc118899-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 1: Investment Environment - learning materials (23rd Edition)', price: 135, tax: 0, shipping: 45, quantity: 1, included: true, category: 'Material' },
    { id: '233351b9-3bf2-f011-8406-002248c89427', name: 'IMC OTM Volume 2: Investment Practice - learning materials (23rd Edition)', price: 145, tax: 0, shipping: 7.5, quantity: 1, included: true, category: 'Material' },
    { id: '133584cf-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Bundle (3rd Edition)', price: 545, tax: 0, shipping: 0, quantity: 1, included: true, category: 'MixedBundle' },
    { id: '0be9f43d-02ce-4112-a597-24fb3d34e3bb', name: 'Certificate in Impact Investing Exam', price: 390, tax: 0, shipping: 0, quantity: 1, included: true, category: 'Exam' },
    { id: '111d2b9c-e9fd-f011-8406-002248c89e18', name: 'Certificate in Impact Investing eLearning Materials (3rd Edition)', price: 155, tax: 0, shipping: 0, quantity: 1, included: true, category: 'Material' },
    { id: '6254b131-01fe-f011-8406-002248c89e18', name: 'Certificate in Impact Investing Hard Copy Learning Materials (3rd Edition)', price: 115, tax: 0, shipping: 45, quantity: 1, included: true, category: 'Material' },
    { id: '64b0f948-8527-470a-b3b8-0868c1abf9bf', name: 'IMC Unit 1: Investment Environment Exam', price: 350, tax: 0, shipping: 0, quantity: 1, included: true, category: 'Exam' },
    { id: '7ec903f5-bf6d-4ea8-bd8b-dfa55f0590ec', name: 'IMC Unit 2: Investment Practice Exam', price: 375, tax: 0, shipping: 0, quantity: 1, included: true, category: 'Exam' },
  ];

  // Postage is attached automatically when a product with `shipping > 0` is
  // bought — it only appears as its own line item at the final
  // view_payment_success step, matching the real examples in query.md. Its
  // price always mirrors the product's own `shipping` value above.
  const POSTAGE_MAP = {
    'fc118899-3bf2-f011-8406-002248c89427': { item_id: '95d1c370-3df2-f011-8406-002248c89427', item_name: 'Postage IMC - RW - OTM Volume 1: Investment Environment (23rd Edition)', category: 'Postage' },
    '233351b9-3bf2-f011-8406-002248c89427': { item_id: '142da226-3ef2-f011-8406-002248c89427', item_name: 'Postage IMC - UK - OTM Volume 2: Investment Practice (23rd Edition)', category: 'Postage' },
    '6254b131-01fe-f011-8406-002248c89e18': { item_id: '838a932b-6100-f111-8407-002248c89e18', item_name: 'Postage IIC - RW - OTM Certificate in Impact Investing Hard Copy Learning Materials (3rd edition)', category: 'Postage' },
  };

  // Generator UI overrides land here — one entry per product, keyed by id.
  (CONFIG.productSettings || []).forEach((s) => {
    const p = PRODUCTS.find((x) => x.id === s.id);
    if (p) {
      p.tax = s.tax;
      p.shipping = s.shipping;
      p.quantity = s.quantity;
      p.included = s.included;
    }
  });

  // Excluded products never enter the round-robin pool below.
  const ACTIVE_PRODUCTS = PRODUCTS.filter((p) => p.included);
  if (ACTIVE_PRODUCTS.length === 0) {
    throw new Error('No products included — enable at least one product before running.');
  }

  // Order is fixed and never shuffled — a transaction always walks these by
  // ascending index. Only whether a step fires can vary, never its position.
  const FUNNEL_STEPS = ['view_add_learning_materials', 'view_your_details', 'view_survey_questions', 'view_checkout_summary', 'view_payment_details'];

  // Steps the real site can bypass. Indices map into FUNNEL_STEPS above.
  const SKIPPABLE = { 0: 'skipAddMaterialsPct', 2: 'skipSurveyPct' };

  // Only one real failure example exists in query.md — reused verbatim since
  // it's confirmed to match the GTM trigger on the failure URL.
  const FAILURE_REASONS = [{ status: 'NotAuthed', code: '2000', desc: 'undefined' }];

  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function stepDelay() { return delay(randInt(CONFIG.MIN_STEP_DELAY_MS, CONFIG.MAX_STEP_DELAY_MS)); }

  function makeTransactionId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function makeFailureTransactionId() { return crypto.randomUUID().toUpperCase(); }

  function pushDataLayer(obj) {
    window.dataLayer = window.dataLayer || [];
    // Each real funnel step is its own page load with a fresh dataLayer.
    // Firing every step on one page would otherwise let GTM's recursive
    // ecommerce merge bleed stale items from the previous step into this
    // one, so clear it first (this push has no `event`, so no tags fire).
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(obj);
    console.log('   [push]', obj.event, '|', obj.ecommerce.transaction_id, '|', obj.ecommerce.value);
  }

  // Expand the configured counts into one entry per transaction, then shuffle
  // so successes/failures/abandons interleave the way real traffic would.
  function buildPlan() {
    const plan = [];
    for (let i = 0; i < CONFIG.successCount; i++) plan.push({ type: 'success' });
    for (let i = 0; i < CONFIG.failureCount; i++) plan.push({ type: 'failure' });
    CONFIG.abandonCounts.forEach((count, stepIndex) => {
      for (let i = 0; i < count; i++) plan.push({ type: 'abandon', stepIndex });
    });

    if (CONFIG.shuffle) {
      for (let i = plan.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [plan[i], plan[j]] = [plan[j], plan[i]];
      }
    }
    return plan;
  }

  function chance(pct) { return Math.random() * 100 < pct; }

  // Returns the step indices this transaction will fire, always ascending.
  // A skippable step is dropped at its configured rate, except when it is the
  // step being abandoned at — a transaction has to reach the step it abandons.
  function plannedSteps(outcome) {
    const lastStep = outcome.type === 'abandon' ? outcome.stepIndex : FUNNEL_STEPS.length - 1;
    const steps = [];
    for (let i = 0; i <= lastStep; i++) {
      if (SKIPPABLE[i] && i !== lastStep && chance(CONFIG[SKIPPABLE[i]])) continue;
      steps.push(i);
    }
    return steps;
  }

  function describe(outcome) {
    if (outcome.type === 'abandon') return `ABANDON after ${FUNNEL_STEPS[outcome.stepIndex]}`;
    return outcome.type === 'failure' ? 'FAILURE at payment' : 'SUCCESS';
  }

  async function runTransaction(outcome, product, n, total) {
    const quantity = product.quantity || 1;
    const items = [{ item_name: product.name, item_id: product.id, price: product.price, quantity, item_category: product.category }];
    const postage = product.shipping > 0 ? POSTAGE_MAP[product.id] || null : null;
    const tax = product.tax || 0;
    const isFailure = outcome.type === 'failure';
    const transactionId = isFailure ? makeFailureTransactionId() : makeTransactionId();

    // Abandoners stop after their chosen step; everyone else walks the funnel.
    const steps = plannedSteps(outcome);
    const skipped = FUNNEL_STEPS.map((_, i) => i)
      .filter((i) => SKIPPABLE[i] && i <= steps[steps.length - 1] && steps.indexOf(i) === -1)
      .map((i) => FUNNEL_STEPS[i]);

    console.log(
      `--- [${n}/${total}] ${describe(outcome)} | ${product.name}` +
        (skipped.length ? ` | skipped: ${skipped.join(', ')}` : '') + ' ---'
    );

    // steps is ascending, so the emitted order always matches FUNNEL_STEPS.
    // value is the sum of (price * quantity) across items — tax/shipping are
    // separate fields and never folded into it, per GA4's own event reference.
    for (const i of steps) {
      const shipping = i >= 2 && postage ? product.shipping : 0;
      const value = product.price * quantity;
      pushDataLayer({
        event: FUNNEL_STEPS[i],
        ecommerce: { transaction_id: transactionId, value, currency: 'GBP', tax, shipping, items },
        test_run: CONFIG.testRunTag,
      });
      await stepDelay();
    }

    if (outcome.type === 'abandon') return;

    if (isFailure) {
      const reason = FAILURE_REASONS[randInt(0, FAILURE_REASONS.length - 1)];
      const url = `${CONFIG.failureUrl}?transactionId=${transactionId}&status=${reason.status}&code=${reason.code}&desc=${reason.desc}`;
      console.warn('   [failure] opening', url);
      window.open(url, '_blank');
      await stepDelay();
      return;
    }

    // Postage becomes its own line item here (quantity always 1, regardless
    // of the product's own quantity), so summing (price * quantity) across
    // finalItems is (product.price * quantity) + product.shipping — value
    // follows that sum, not the shipping field itself.
    const finalShipping = postage ? product.shipping : 0;
    const finalValue = product.price * quantity + finalShipping;
    const finalItems = postage ? [...items, { item_name: postage.item_name, item_id: postage.item_id, price: product.shipping, quantity: 1, item_category: postage.category }] : items;
    pushDataLayer({
      event: 'view_payment_success',
      ecommerce: { transaction_id: transactionId, value: finalValue, currency: 'GBP', tax, shipping: finalShipping, items: finalItems },
      test_run: CONFIG.testRunTag,
    });
    await stepDelay();
  }

  if (typeof window.google_tag_manager === 'undefined') {
    console.warn('window.google_tag_manager not found on this page - GTM may not be loaded here. Events will still push to dataLayer but may not fire tags.');
  }

  const plan = buildPlan();
  const abandonTotal = CONFIG.abandonCounts.reduce((a, b) => a + b, 0);

  console.log(`Generated ${CONFIG.generatedDate} — test_run="${CONFIG.testRunTag}"`);
  console.log(`Plan: ${plan.length} transactions — ${CONFIG.successCount} success, ${CONFIG.failureCount} failure, ${abandonTotal} abandoned.`);
  if (CONFIG.failureCount > 0) {
    console.warn(`${CONFIG.failureCount} failure(s) will each open a new tab. Allow pop-ups for this origin or they will be silently blocked.`);
  }

  for (let i = 0; i < plan.length; i++) {
    await runTransaction(plan[i], ACTIVE_PRODUCTS[i % ACTIVE_PRODUCTS.length], i + 1, plan.length);
  }

  console.log(`DONE. Ran ${plan.length} transactions. test_run tag for this batch:`, CONFIG.testRunTag);
})();
