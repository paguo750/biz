/* 自作単語帳 マーク用共有スクリプト (biz.pug-o.jp)
 * 単語カードページ（.term-cards の .term-card があるページ）でのみ動作し、
 * それ以外のページでは何もしません。
 * セーブは本体アプリ /wordbook/ と共通キー paguo-biz-wordbook-v1。
 * 保存するのは「setId:カード番号」の参照だけです（カード本文は保存しません）。
 * カード番号は、そのページでの表示順（1始まり）です。
 */
(function () {
  'use strict';
  var KEY = 'paguo-biz-wordbook-v1';

  var cardEls = document.querySelectorAll('.term-cards .term-card');
  if (!cardEls.length) return;

  var setId = location.pathname.replace(/^\//, '').replace(/\.html$/, '');

  /* 計測（2026-12-13）: 資格 mark.js と同形。全イベントに
     site/host/page_path/set_id を付ける。保存データには触れない。 */
  function gaFs(name, extra) {
    try {
      if (typeof window.gtag !== 'function') return;
      var p = { site: location.hostname, host: location.hostname,
                page_path: location.pathname, set_id: setId };
      if (extra) for (var k in extra) p[k] = extra[k];
      window.gtag('event', name, p);
    } catch (e) { /* ignore */ }
  }

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.marks)) return s;
    } catch (e) { /* fall through */ }
    return { v: 1, marks: [], known: [], rewarded: [], coins: 0, flipDaily: null, bookmark: { pos: 0 }, studyDays: [], streakPaid: {}, mission: null, dayStats: null, conquered: [], ikusei: null };
  }
  function save(s) {
    /* 複数単語帳（2026-12-12）: 使用中の単語帳へ marks を同期する */
    if (Array.isArray(s.books) && s.books.length) {
      var active = null;
      s.books.forEach(function (b) { if (b.id === s.activeBookId) active = b; });
      if (active) active.marks = s.marks.slice();
    }
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
  }

  var style = document.createElement('style');
  style.textContent =
    '.wbk-toggle{margin-top:8px;padding:6px 12px;border-radius:8px;border:1px solid #3a3f44;' +
    'background:#fff;color:#26292d;cursor:pointer;font-size:.92rem}' +
    '.wbk-toggle.on{background:#3a3f44;color:#fff;font-weight:700}' +
    '.wbk-open{margin:14px 0 0}' +
    '.wbk-open a{color:#26292d;font-weight:700}' +
    '.wbk-bulk{margin:10px 0 0}' +
    '.wbk-bulk button{padding:8px 14px;border-radius:8px;border:1px solid #3a3f44;' +
    'background:#fff;color:#26292d;cursor:pointer;font-size:.92rem;font-weight:700}' +
    '.wbk-bulk .wbk-bulk-remove{margin-left:8px}' +
    '.wbk-bulk-msg{display:block;margin-top:6px;font-size:.9rem}' +
    '.wbk-bulk-msg button{margin-left:8px;padding:2px 10px;font-weight:400}' +
    '.wbk-bulk button.wbk-armed{background:#fdf6e3;color:#7a5b12;border-color:#d9a441}' +
    '.wbk-fs{margin-top:8px}' +
    'html.wbk-fs-lock{overflow:hidden}' +
    '.term-cards.wbk-pseudo-fs{position:fixed;top:0;left:0;right:0;bottom:0;height:100dvh;z-index:9999;margin:0;overflow:auto;background:#fdfbf7;color:#26292d;padding:56px 12px 24px;box-sizing:border-box}' +
    '.term-cards:fullscreen{margin:0;overflow:auto;background:#fdfbf7;color:#26292d;padding:56px 12px 24px;box-sizing:border-box}' +
    '.wbk-exit{display:none;position:fixed;top:12px;left:12px;z-index:10000;padding:10px 16px;border-radius:999px;border:1px solid #3a3f44;background:#fff;color:#26292d;font-weight:700;cursor:pointer}' +
    '.term-cards.wbk-pseudo-fs .wbk-exit,.term-cards:fullscreen .wbk-exit{display:block}';
  document.head.appendChild(style);

  var bulkPaint = null;
  var wrap = document.querySelector('.term-cards');
  if (wrap && wrap.parentNode) {
    var p = document.createElement('p');
    p.className = 'wbk-open';
    var drillMap = { 'excel/practice-cards': '/excel/practice-drill.html',
      'ai/cards': '/ai/drill.html', 'terms/cards': '/terms/drill.html',
      'management/cards': '/management/drill.html', 'manners/cards': '/manners/drill.html',
      'tenshoku/cards': '/tenshoku/drill.html', 'marketing/cards': '/marketing/drill.html',
      'accounting/cards': '/accounting/drill.html', 'finance/cards': '/finance/drill.html' };
    p.innerHTML = '<a href="/wordbook/?set=' + setId + '">📖 自作単語帳を開く</a>（覚えたいカードの「☆ 単語帳に入れる」を押すと★に変わって追加完了。★を付けたカードだけを集めた、自分の単語帳です）'
      + (drillMap[setId] ? '／<a href="' + drillMap[setId] + '">実践ドリル（一問一答）で試す →</a>' : '');
    wrap.parentNode.insertBefore(p, wrap);
    addBulkButton(p);
    /* 全画面で読む（資格カード頁と同形の計測つき、2026-12-13）。
       開始=wordbook_fullscreen / 終了=wordbook_fullscreen_exit（duration_sec）。
       終了は左上の「元の画面に戻す」。対応環境は Fullscreen API、
       iOS Safari 等は疑似全画面。 */
    var fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = 'wbk-toggle wbk-fs';
    fsBtn.id = 'wbk-fullscreen';
    fsBtn.textContent = '⛶ 全画面で読む';
    p.appendChild(fsBtn);
    var exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'wbk-exit';
    exitBtn.id = 'wbk-exit';
    exitBtn.textContent = '← 元の画面に戻す';
    wrap.appendChild(exitBtn);
    var fsWasActive = false, fsStartedAt = 0;
    function fsActive() {
      return !!(document.fullscreenElement || wrap.classList.contains('wbk-pseudo-fs'));
    }
    function fsPaint() {
      var lock = fsActive();
      if (lock && !fsWasActive) {
        fsStartedAt = Date.now();
        gaFs('wordbook_fullscreen', { total: cardEls.length });
      } else if (!lock && fsWasActive) {
        gaFs('wordbook_fullscreen_exit',
             { duration_sec: fsStartedAt ? Math.round((Date.now() - fsStartedAt) / 1000) : 0,
               total: cardEls.length });
        fsStartedAt = 0;
      }
      fsWasActive = lock;
      document.documentElement.classList.toggle('wbk-fs-lock', lock);
    }
    function toggleFs() {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (wrap.classList.contains('wbk-pseudo-fs')) {
        wrap.classList.remove('wbk-pseudo-fs'); fsPaint(); return;
      }
      if (wrap.requestFullscreen) {
        var pr = wrap.requestFullscreen();
        if (pr && pr.catch) pr.catch(function () {
          wrap.classList.add('wbk-pseudo-fs'); fsPaint();
        });
      } else { wrap.classList.add('wbk-pseudo-fs'); fsPaint(); }
    }
    fsBtn.addEventListener('click', toggleFs);
    exitBtn.addEventListener('click', toggleFs);
    document.addEventListener('fullscreenchange', fsPaint);
  }

  function paint(btn, ref) {
    var s = load();
    var on = s.marks.indexOf(ref) >= 0;
    btn.textContent = on ? '★ 入っています' : '☆ 単語帳に入れる';
    btn.classList.toggle('on', on);
  }

  var starBtns = [];
  function setRefs() {
    var refs = [];
    for (var i = 0; i < cardEls.length; i++) refs.push(setId + ':' + (i + 1));
    return refs;
  }
  function repaintAll() {
    starBtns.forEach(function (pair) { paint(pair[0], pair[1]); });
    if (bulkPaint) bulkPaint();
  }
  function addBulkButton(anchor) {
    var wrap2 = document.createElement('p');
    wrap2.className = 'wbk-bulk';
    var bulk = document.createElement('button');
    bulk.type = 'button';
    bulk.id = 'wbk-bulk-add';
    var bulkRm = document.createElement('button');
    bulkRm.type = 'button';
    bulkRm.id = 'wbk-bulk-remove';
    bulkRm.className = 'wbk-bulk-remove';
    var msg = document.createElement('span');
    msg.className = 'wbk-bulk-msg';
    var armAdd = 0, armRm = 0, armTimer = null;
    function disarm() {
      armAdd = 0; armRm = 0;
      if (armTimer) clearTimeout(armTimer);
      bulk.classList.remove('wbk-armed');
      bulkRm.classList.remove('wbk-armed');
    }
    function arm(which, n) {
      disarm();
      if (which === 'add') {
        armAdd = n; bulk.classList.add('wbk-armed');
        bulk.textContent = 'もう一度押すと' + n + '枚を追加';
      } else {
        armRm = n; bulkRm.classList.add('wbk-armed');
        bulkRm.textContent = 'もう一度押すと' + n + '枚を外す（コインは減りません）';
      }
      msg.textContent = 'よければ同じボタンをもう一度押してください（15秒で自動で戻ります）';
      armTimer = setTimeout(function () { disarm(); paintBulk(); msg.textContent = ''; }, 15000);
    }
    function paintBulk() {
      disarm();
      var refs = setRefs();
      var s = load();
      var have = refs.filter(function (r) { return s.marks.indexOf(r) >= 0; }).length;
      bulk.textContent = 'このセットを全部単語帳に追加（全' + refs.length + '枚／追加済み' + have + '枚）';
      bulk.disabled = (have >= refs.length);
      bulkRm.textContent = 'このセットを全部単語帳から外す（追加済み' + have + '枚）';
      bulkRm.disabled = (have === 0);
    }
    function afterBulk(s, text, undoFn) {
      save(s);
      repaintAll();
      msg.textContent = text;
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = '取り消す';
      undo.addEventListener('click', function () {
        var s2 = load();
        undoFn(s2);
        save(s2);
        repaintAll();
        msg.textContent = '取り消しました（単語帳は合計' + s2.marks.length + '枚）';
      });
      msg.appendChild(undo);
    }
    bulk.addEventListener('click', function () {
      var refs = setRefs();
      var s = load();
      var missing = refs.filter(function (r) { return s.marks.indexOf(r) < 0; });
      if (!missing.length) { paintBulk(); return; }
      if (armAdd !== missing.length) { arm('add', missing.length); return; }
      disarm();
      missing.forEach(function (r) { s.marks.push(r); });
      gaFs('wordbook_create', { source: 'card_page_bulk', total: s.marks.length });
      afterBulk(s, missing.length + '枚追加しました（単語帳は合計' + s.marks.length + '枚）', function (s2) {
        s2.marks = s2.marks.filter(function (r) { return missing.indexOf(r) < 0; });
      });
    });
    bulkRm.addEventListener('click', function () {
      var refs = setRefs();
      var s = load();
      var present = refs.filter(function (r) { return s.marks.indexOf(r) >= 0; });
      if (!present.length) { paintBulk(); return; }
      if (armRm !== present.length) { arm('remove', present.length); return; }
      disarm();
      s.marks = s.marks.filter(function (r) { return present.indexOf(r) < 0; });
      gaFs('wordbook_bulk_remove', { source: 'card_page_bulk', total: present.length });
      afterBulk(s, present.length + '枚外しました（単語帳は合計' + s.marks.length + '枚）', function (s2) {
        present.forEach(function (r) { if (s2.marks.indexOf(r) < 0) s2.marks.push(r); });
      });
    });
    wrap2.appendChild(bulk);
    wrap2.appendChild(bulkRm);
    wrap2.appendChild(msg);
    anchor.parentNode.insertBefore(wrap2, anchor.nextSibling);
    paintBulk();
    bulkPaint = paintBulk;
  }

  Array.prototype.forEach.call(cardEls, function (el, i) {
    var ref = setId + ':' + (i + 1);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wbk-toggle';
    paint(btn, ref);
    btn.addEventListener('click', function () {
      var s = load();
      var idx = s.marks.indexOf(ref);
      if (idx >= 0) { s.marks.splice(idx, 1); } else {
        s.marks.push(ref);
        gaFs('wordbook_create', { source: 'card_page', total: s.marks.length });
      }
      save(s);
      paint(btn, ref);
      if (bulkPaint) bulkPaint();
    });
    starBtns.push([btn, ref]);
    el.appendChild(btn);
  });
})();
