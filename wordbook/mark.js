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

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.marks)) return s;
    } catch (e) { /* fall through */ }
    return { v: 1, marks: [], known: [], rewarded: [], coins: 0, flipDaily: null, bookmark: { pos: 0 }, studyDays: [], streakPaid: {}, mission: null, dayStats: null, conquered: [], ikusei: null };
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
  }

  var style = document.createElement('style');
  style.textContent =
    '.wbk-toggle{margin-top:8px;padding:6px 12px;border-radius:8px;border:1px solid #3a3f44;' +
    'background:#fff;color:#26292d;cursor:pointer;font-size:.92rem}' +
    '.wbk-toggle.on{background:#3a3f44;color:#fff;font-weight:700}' +
    '.wbk-open{margin:14px 0 0}' +
    '.wbk-open a{color:#26292d;font-weight:700}';
  document.head.appendChild(style);

  var wrap = document.querySelector('.term-cards');
  if (wrap && wrap.parentNode) {
    var p = document.createElement('p');
    p.className = 'wbk-open';
    p.innerHTML = '<a href="/wordbook/">📖 自作単語帳を開く</a>（★を付けたカードだけを集めた、自分の単語帳です）';
    wrap.parentNode.insertBefore(p, wrap);
  }

  function paint(btn, ref) {
    var s = load();
    var on = s.marks.indexOf(ref) >= 0;
    btn.textContent = on ? '★ 単語帳に入っています' : '☆ 自作単語帳に入れる';
    btn.classList.toggle('on', on);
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
      if (idx >= 0) { s.marks.splice(idx, 1); } else { s.marks.push(ref); }
      save(s);
      paint(btn, ref);
    });
    el.appendChild(btn);
  });
})();
