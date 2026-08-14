// Lists the markdown files in public/guides/ and renders the selected one.
// The chosen guide lives in the ?doc= query param so a rendered guide is
// linkable; #hash still jumps to a heading within it.

const $ = (id) => document.getElementById(id);
let guides = [];

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function renderList(activeFile) {
  const list = $('guideList');
  list.innerHTML = '';

  if (!guides.length) {
    list.innerHTML =
      '<p class="empty">No guides yet. Drop a <code>.md</code> file into <code>public/guides/</code> and reload.</p>';
    return;
  }

  guides.forEach((g) => {
    const a = document.createElement('a');
    a.className = 'guide-link' + (g.file === activeFile ? ' active' : '');
    a.href = '?doc=' + encodeURIComponent(g.file);
    a.innerHTML =
      '<span class="guide-title"></span><span class="guide-meta"></span>';
    a.querySelector('.guide-title').textContent = g.title;
    a.querySelector('.guide-meta').textContent = fmtDate(g.modified);
    a.addEventListener('click', (e) => {
      e.preventDefault();
      select(g.file, true);
    });
    list.appendChild(a);
  });
}

function renderToc(headings) {
  const toc = $('toc');
  toc.innerHTML = '';
  if (headings.length < 2) return;

  const h = document.createElement('h2');
  h.textContent = 'On this page';
  toc.appendChild(h);

  headings.forEach((item) => {
    const a = document.createElement('a');
    a.className = 'toc-link lvl' + item.level;
    a.href = '#' + item.id;
    a.textContent = item.text;
    toc.appendChild(a);
  });
}

async function select(file, push) {
  const meta = guides.find((g) => g.file === file);
  renderList(file);

  const body = $('doc');
  body.innerHTML = '<p class="empty">Loading…</p>';

  let src;
  try {
    const res = await fetch('guides/' + encodeURIComponent(file));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    src = await res.text();
  } catch (e) {
    body.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'empty error';
    p.textContent = 'Could not load ' + file + ' — ' + e.message;
    body.appendChild(p);
    return;
  }

  const { html, headings } = Markdown.render(src);
  body.innerHTML = html;
  renderToc(headings);

  $('rawLink').href = 'guides/' + encodeURIComponent(file);
  $('docActions').hidden = false;
  document.title = (meta ? meta.title : file) + ' — Guides';

  if (push) history.pushState({ file }, '', '?doc=' + encodeURIComponent(file));

  // Honour a #heading deep link now that the content exists.
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  } else {
    body.scrollIntoView({ block: 'start' });
  }
}

function showEmpty() {
  $('doc').innerHTML = '<p class="empty">Select a guide from the list to read it here.</p>';
  $('docActions').hidden = true;
  $('toc').innerHTML = '';
}

async function init() {
  try {
    const res = await fetch('api/guides');
    guides = await res.json();
  } catch (e) {
    $('doc').innerHTML = '<p class="empty error">Could not reach the guides API. Is the server running?</p>';
    return;
  }

  const wanted = new URLSearchParams(location.search).get('doc');
  const initial = guides.find((g) => g.file === wanted) ? wanted : guides.length === 1 ? guides[0].file : null;

  renderList(initial);
  if (initial) select(initial, false);
  else showEmpty();
}

window.addEventListener('popstate', () => {
  const wanted = new URLSearchParams(location.search).get('doc');
  if (wanted) select(wanted, false);
  else {
    renderList(null);
    showEmpty();
  }
});

init();
