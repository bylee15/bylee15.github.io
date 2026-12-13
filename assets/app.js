/* 이병주 개인 홈페이지 — 동작 스크립트
   1) 테마 전환  2) 출처 팝오버  3) 폼 전송(Formspree / 메일 앱 대체)  4) 모바일 탭 메뉴 위치
   외부 라이브러리를 쓰지 않습니다. */
(function () {
  'use strict';
  var CONTACT_EMAIL = 'bylee@khu.ac.kr';
  var root = document.documentElement;

  /* ---------- 1. 테마 전환 (기본값은 시스템 설정, 고르면 localStorage에 저장) ---------- */
  function systemDark() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    if (t === 'dark' || t === 'light') return t;
    return systemDark() ? 'dark' : 'light';
  }
  function labelThemeButtons() {
    var dark = currentTheme() === 'dark';
    var btns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var en = b.getAttribute('data-lang') === 'en';
      b.textContent = dark ? (en ? 'Light theme' : '밝은 화면') : (en ? 'Dark theme' : '어두운 화면');
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (!b) return;
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (err) { /* 저장 불가 환경 */ }
    labelThemeButtons();
  });
  labelThemeButtons();

  /* ---------- 2. 출처 팝오버 ---------- */
  var openBtn = null;
  function popFor(btn) { return document.getElementById(btn.getAttribute('aria-controls')); }
  function closePop(returnFocus) {
    if (!openBtn) return;
    var p = popFor(openBtn);
    if (p) { p.hidden = true; p.style.left = ''; }
    openBtn.setAttribute('aria-expanded', 'false');
    if (returnFocus) openBtn.focus();
    openBtn = null;
  }
  function placePop(p) {
    // 화면 밖으로 넘치지 않게 가로 위치를 맞춘다(가로 스크롤 방지)
    p.style.left = '0px';
    var r = p.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    var shift = 0;
    if (r.right > vw - 8) shift = (vw - 8) - r.right;
    if (r.left + shift < 8) shift = 8 - r.left;
    p.style.left = shift + 'px';
  }
  function openPop(btn) {
    closePop(false);
    var p = popFor(btn);
    if (!p) return;
    p.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    placePop(p);
    openBtn = btn;
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('button.src');
    if (btn) {
      if (btn === openBtn) closePop(false); else openPop(btn);
      return;
    }
    // 팝오버 안을 누른 경우는 닫지 않는다
    if (openBtn && !(e.target.closest && e.target.closest('.pop'))) closePop(false);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && openBtn) {
      e.preventDefault();
      closePop(true);
    }
  });
  window.addEventListener('resize', function () { if (openBtn) placePop(popFor(openBtn)); });

  /* ---------- 3. 폼 전송 ---------- */
  function fieldText(form) {
    var lines = [];
    var els = form.querySelectorAll('input, select, textarea');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.name || el.name.charAt(0) === '_' || el.type === 'submit') continue;
      if (el.type === 'checkbox') { lines.push(labelOf(el) + ': ' + (el.checked ? '예' : '아니오')); continue; }
      if (el.value) lines.push(labelOf(el) + ': ' + el.value);
    }
    return lines.join('\n');
  }
  function labelOf(el) {
    var l = el.id ? document.querySelector('label[for="' + el.id + '"]') : null;
    return (el.getAttribute('data-label') || (l ? l.textContent : el.name)).replace(/\s+/g, ' ').trim();
  }
  function showMsg(form, text, isErr) {
    var m = form.querySelector('.form-msg');
    if (!m) return;
    m.textContent = text;
    m.classList.toggle('err', !!isErr);
    m.hidden = false;
    m.focus();
  }
  function revealAfter(form) {
    var id = form.getAttribute('data-reveal');
    if (!id) return;
    var r = document.getElementById(id);
    if (r) r.hidden = false;
  }
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.matches || !form.matches('form[data-form]')) return;
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var action = form.getAttribute('action') || '';
    var subjectEl = form.querySelector('[name="_subject"]');
    var subject = subjectEl ? subjectEl.value : '홈페이지 문의';

    if (action.indexOf('YOUR_FORM_ID') !== -1) {
      // 폼 ID를 아직 넣지 않았으면 메일 앱으로 대신 보낸다
      var href = 'mailto:' + CONTACT_EMAIL +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(fieldText(form));
      window.location.href = href;
      showMsg(form, form.getAttribute('data-mailto-msg') || '메일 앱이 열립니다. 내용을 확인한 뒤 보내기를 눌러 주세요. 메일 앱이 열리지 않으면 ' + CONTACT_EMAIL + ' 으로 직접 보내 주세요.');
      revealAfter(form);
      return;
    }

    var btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    fetch(action, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('send failed');
        form.reset();
        showMsg(form, form.getAttribute('data-ok-msg') || '보냈습니다. 확인 후 답장 드리겠습니다.');
        revealAfter(form);
      })
      .catch(function () {
        showMsg(form, '보내지 못했습니다. 잠시 뒤 다시 시도하시거나 ' + CONTACT_EMAIL + ' 으로 메일을 보내 주세요.', true);
      })
      .then(function () { if (btn) btn.disabled = false; });
  });

  /* ---------- 4. 모바일 탭 메뉴: 현재 탭을 보이는 위치로 ---------- */
  var nav = document.querySelector('.nav');
  var cur = nav && nav.querySelector('[aria-current="page"]');
  if (nav && cur && nav.scrollWidth > nav.clientWidth) {
    var target = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
    nav.scrollLeft = Math.max(0, target);
  }
})();
