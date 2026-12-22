/* ============================================================
   MD Reader · 首頁卡片網格
   ------------------------------------------------------------
   - 關鍵字搜尋（含收合中的介紹與文件列表）
   - 標籤篩選（多選，任一符合即顯示；未選＝全部）
   - 排序：上架順序（data-added，新→舊）／筆畫順序（data-sort）
   - 點卡片原地展開整列；同時只開一張；Esc 收合
   - 狀態存於 sessionStorage，從文件返回首頁時還原
   ============================================================ */
(function () {
  'use strict';

  var grid = document.getElementById('collectionGrid');
  if (!grid) return;

  var searchInput = document.getElementById('collectionSearch');
  var sortSelect = document.getElementById('collectionSort');
  var countEl = document.getElementById('collectionCount');
  var emptyEl = document.getElementById('collectionEmpty');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.tag-chip'));
  var STATE_KEY = 'mdreader_home_v1';

  function norm(s) {
    return (s || '').normalize('NFKC').toLowerCase();
  }

  var strokeCollator;
  try {
    strokeCollator = new Intl.Collator('zh-Hant-TW-u-co-stroke');
  } catch (e) {
    strokeCollator = { compare: function (a, b) { return a.localeCompare(b, 'zh-Hant'); } };
  }

  var SUFFIX_RE = /\s*(繁體中文翻譯|繁中翻譯)\s*$/;

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.collection')).map(function (el, i) {
    var toggle = el.querySelector('.collection-toggle');
    var body = el.querySelector('.collection-body');
    var name = toggle.textContent.trim();

    // 名稱尾端「繁體中文翻譯」縮小呈現，主名稱更醒目
    var m = name.match(SUFFIX_RE);
    if (m) {
      var main = name.slice(0, m.index);
      toggle.textContent = '';
      var t = document.createElement('span');
      t.className = 'collection-title-main';
      t.textContent = main;
      var s = document.createElement('span');
      s.className = 'collection-title-suffix';
      s.textContent = m[1];
      toggle.appendChild(t);
      toggle.appendChild(s);
    }

    return {
      el: el,
      toggle: toggle,
      body: body,
      id: body.id,
      tags: (el.dataset.tags || '').split(/\s+/).filter(Boolean),
      added: el.dataset.added || '',
      sortKey: el.dataset.sort || name.replace(SUFFIX_RE, ''),
      order: i,
      text: norm(el.textContent)
    };
  });

  var state = { q: '', tags: [], sort: 'added', open: null };
  try {
    var saved = JSON.parse(sessionStorage.getItem(STATE_KEY) || 'null');
    if (saved) {
      state.q = typeof saved.q === 'string' ? saved.q : '';
      state.tags = Array.isArray(saved.tags) ? saved.tags : [];
      state.sort = saved.sort === 'stroke' ? 'stroke' : 'added';
      state.open = typeof saved.open === 'string' ? saved.open : null;
    }
  } catch (e) {}

  function save() {
    try { sessionStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function compare(a, b) {
    if (state.sort === 'stroke') {
      var c = strokeCollator.compare(a.sortKey, b.sortKey);
      return c || a.order - b.order;
    }
    if (a.added !== b.added) return a.added < b.added ? 1 : -1;
    return a.order - b.order;
  }

  function setOpen(card, scroll) {
    cards.forEach(function (c) {
      var on = c === card;
      c.el.classList.toggle('is-open', on);
      c.toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
      c.body.hidden = !on;
    });
    state.open = card ? card.id : null;
    save();
    if (card && scroll) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      card.el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  function apply() {
    var terms = norm(state.q).split(/\s+/).filter(Boolean);
    var visible = 0;

    cards.slice().sort(compare).forEach(function (c) {
      var tagOk = !state.tags.length || c.tags.some(function (t) { return state.tags.indexOf(t) !== -1; });
      var textOk = terms.every(function (t) { return c.text.indexOf(t) !== -1; });
      var show = tagOk && textOk;
      c.el.hidden = !show;
      if (show) visible++;
      grid.appendChild(c.el);
    });

    var openCard = cards.filter(function (c) { return c.id === state.open; })[0];
    if (openCard && openCard.el.hidden) setOpen(null);

    countEl.textContent = visible + ' / ' + cards.length + ' 部';
    emptyEl.hidden = visible !== 0;

    chips.forEach(function (chip) {
      var tag = chip.dataset.tag;
      var on = tag ? state.tags.indexOf(tag) !== -1 : state.tags.length === 0;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    save();
  }

  // ===== 事件 =====
  searchInput.value = state.q;
  sortSelect.value = state.sort;

  searchInput.addEventListener('input', function () {
    state.q = searchInput.value;
    apply();
  });

  sortSelect.addEventListener('change', function () {
    state.sort = sortSelect.value;
    apply();
  });

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var tag = chip.dataset.tag;
      if (!tag) {
        state.tags = [];
      } else {
        var i = state.tags.indexOf(tag);
        if (i === -1) state.tags.push(tag);
        else state.tags.splice(i, 1);
      }
      apply();
    });
  });

  cards.forEach(function (c) {
    c.toggle.addEventListener('click', function () {
      setOpen(c.el.classList.contains('is-open') ? null : c, true);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !state.open) return;
    var openCard = cards.filter(function (c) { return c.id === state.open; })[0];
    if (!openCard || openCard.el.offsetParent === null) return;
    setOpen(null);
    openCard.toggle.focus();
  });

  apply();
  var initial = cards.filter(function (c) { return c.id === state.open; })[0];
  if (initial && !initial.el.hidden) setOpen(initial, false);
})();
