/*
 * 과목 커리큘럼 팝업(2026-11-26): 로드맵에서 과목 블록을 누르면 학과 커리큘럼 페이지(Curriculum_onepage)의
 * 과목 팝업과 같은 모양(단계 카드 + 이미지, 이미지를 누르면 크게 보기)으로 그 과목의 공통 커리큘럼을 보여 준다.
 * 한 단계에 묶인 과목(예: 'AI포토샵' + 'AI일러스트', 'AI웹툰 1~6')은 과목마다 슬라이드를 이어 붙인다(점·휠·화살표로 넘김).
 *
 * window.ComswSubjectPopup.open({ deptName, engName, labels, index, rows })
 *   rows: '컴수원_전체수업' 시트의 값 배열들(B 학과, C 과목, D 단계, F 내용, H 이미지, 인덱스 26 선수강 과목(줄바꿈))
 *   labels: 그 학과 로드맵 블록 이름들(순서대로). 쉼표·줄바꿈으로 여러 과목, 'AI웹툰 1~6'처럼 합친 이름도 됨
 *   index: 누른 블록 번호 → 그 과목 화면부터 보이고, ‹ › 버튼·좌우 방향키·밀기(태블릿)로 학과 전체 과목을 오간다(2026-11-26)
 *   (예전처럼 label 하나만 줘도 된다)
 */
(function() {
  'use strict';
  if (window.ComswSubjectPopup) return;

  var CSS = ''
    + '#sp-popup{position:fixed;inset:0;z-index:900;background:rgba(0,0,0,.28);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s ease,visibility 0s linear .3s}'
    + '#sp-popup.visible{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .3s ease,visibility 0s linear 0s}'
    + '.sp-panel{position:absolute;top:50%;left:50%;width:min(1512px,90vw);height:min(851px,86vh);transform:translate(-50%,-50%) scale(.96);background:#f6f6f6;border-radius:8px;box-shadow:0 28px 90px rgba(0,0,0,.38);overflow:hidden;transition:transform .35s cubic-bezier(.4,0,.2,1)}'
    + '#sp-popup.visible .sp-panel{transform:translate(-50%,-50%) scale(1)}'
    + '.sp-view{position:absolute;top:5%;left:5%;right:5%;bottom:5%;overflow:hidden}'
    + '.sp-scale{position:absolute;transform-origin:top left;width:1920px;height:1080px}'
    + '.sp-slide{width:1920px;height:1080px;background:#f6f6f6;padding:60px 100px;display:grid;grid-template-rows:auto 1fr auto;overflow:hidden;position:absolute;top:0;left:0;opacity:0;pointer-events:none;transition:opacity .35s ease;color:#111;box-sizing:border-box}'
    + '.sp-slide.active{opacity:1;pointer-events:auto}'
    + '.sp-head{display:flex;justify-content:space-between;padding-bottom:16px;margin-bottom:100px}'
    + '.sp-head span{font-weight:900;font-size:28px;letter-spacing:.5px;color:#111;text-transform:uppercase}'
    + '.sp-body{display:grid;grid-template-columns:340px 1fr;gap:80px;align-items:start}'
    + '.sp-title-area{position:relative;padding-left:24px;display:flex;flex-direction:column;align-items:flex-start}'
    + '.sp-circle{width:110px;height:110px;background:#ff512f;border-radius:50%;position:absolute;left:0;top:0;z-index:1}'
    + '.sp-title,.sp-sub{font-weight:900;font-size:64px;line-height:1.15;color:#111;position:relative;z-index:2;white-space:nowrap;display:block;max-width:310px;overflow:hidden}'
    // 선수강 과목(2026-12-03): 설정된 과목만 제목 아래 주황 선 + '선수강 과목' + 과목명(누르면 그 과목 화면으로)
    + '.sp-pre{position:relative;z-index:2;margin-top:44px;padding-top:18px;border-top:3px solid #ff512f;width:260px;font-family:"Pretendard Variable",Pretendard,sans-serif}'
    + '.sp-pre-h{font-weight:800;font-size:28px;color:#111;margin-bottom:12px}'
    + '.sp-pre-item{display:block;font-family:inherit;font-weight:500;font-size:22px;line-height:1.5;color:#111;background:none;border:0;padding:0;text-align:left;cursor:pointer;transition:color .2s ease}'
    + '.sp-pre-item:hover,.sp-pre-item:focus-visible{color:#ff512f}'
    + 'span.sp-pre-item{cursor:default}span.sp-pre-item:hover{color:#111}'
    + '.sp-badge{font-size:28px;font-weight:700;color:#aaa;margin-top:10px;position:relative;z-index:2}'
    + '.sp-weeks{display:grid;grid-template-columns:repeat(4,1fr);gap:30px;width:100%}'
    + '.sp-weeks.cols-3{display:flex;justify-content:space-between;gap:30px}'
    + '.sp-weeks.cols-3 .sp-card{width:calc(25% - 22px);flex-shrink:0}'
    + '.sp-card{display:flex;flex-direction:column}'
    + '.sp-img{width:100%;aspect-ratio:269/391;background:#eaeaea;border-top-right-radius:30px;border-bottom-left-radius:30px;overflow:hidden;margin-bottom:20px;display:flex;justify-content:center;align-items:center;box-shadow:0 6px 15px rgba(0,0,0,.08);position:relative;cursor:pointer;transition:box-shadow .3s ease}'
    + '.sp-img:hover{box-shadow:0 10px 25px rgba(0,0,0,.15)}'
    + '.sp-img img{width:100%;height:100%;object-fit:contain;transition:transform .5s ease;pointer-events:none}'
    + '.sp-img:hover img{transform:scale(1.1)}'
    + '.sp-noimg{font-size:16px;color:#aaa;font-weight:500;pointer-events:none}'
    + '.sp-label{font-size:26px;font-weight:800;margin-bottom:10px;color:#111}'
    + '.sp-line{width:100%;height:3px;background:#ff512f;border-radius:2px;margin-bottom:14px}'
    + '.sp-text{font-size:18px;color:#555;line-height:1.6;word-break:keep-all;font-weight:500;white-space:pre-line}'
    + '.sp-foot{padding-top:24px;margin-top:20px;font-size:20px;font-weight:300;color:#777;letter-spacing:.5px}'
    + '.sp-dots{position:absolute;bottom:3.5%;left:56.7%;transform:translateX(-50%);display:flex;gap:10px;z-index:20}'
    + '.sp-dot{width:8px;height:8px;border-radius:50%;background:rgba(0,0,0,.2);cursor:pointer;border:0;padding:0}'
    + '.sp-dot.active{background:#ff512f;transform:scale(1.3)}'
    + '.sp-close{position:absolute;right:18px;top:18px;z-index:30;width:48px;height:48px;border:none;border-radius:50%;background:#2a2a2a;color:#f6f6f6;font-size:22px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + '.sp-close:hover{background:#444}'
    + '.sp-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:25;width:52px;height:52px;border:none;border-radius:50%;background:rgba(0,0,0,.08);color:#222;font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}'
    + '.sp-nav:hover{background:rgba(0,0,0,.16)}'
    + '.sp-nav:disabled{opacity:.25;cursor:default}'
    + '.sp-nav.prev{left:14px}.sp-nav.next{right:14px}'
    + '.sp-msg{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#999;font-size:20px}'
    + '#sp-lightbox{position:fixed;inset:0;z-index:1200;background:rgba(0,0,0,.7);backdrop-filter:blur(50px);-webkit-backdrop-filter:blur(50px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s ease,visibility 0s linear .3s}'
    + '#sp-lightbox.visible{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .3s ease,visibility 0s linear 0s}'
    + '.sp-lb-content{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:80px}'
    + '.sp-lb-media{width:70vh;height:70vh;max-width:45vw;background:#2a2a2a;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 20px 60px rgba(0,0,0,.5)}'
    + '.sp-lb-media img{width:100%;height:100%;object-fit:cover}'
    + '.sp-lb-media iframe{width:100%;height:100%;border:none}'
    // 이미지는 정사각형 상자로 자르지 않고 원본 비율 그대로(2026-12-01)
    + '.sp-lb-media.is-img{width:auto;height:auto;max-width:45vw;max-height:80vh;background:none;overflow:visible;box-shadow:none}'
    + '.sp-lb-media.is-img{position:relative;z-index:4;touch-action:none}'
    + '.sp-lb-media.is-img img{display:block;width:auto;height:auto;max-width:45vw;max-height:80vh;object-fit:contain;border-radius:8px;box-shadow:0 20px 60px rgba(0,0,0,.5);transform-origin:center;cursor:zoom-in;user-select:none;-webkit-user-drag:none;touch-action:none}'
    + '.sp-lb-media.zoomed img{cursor:grab}.sp-lb-media.dragging img{cursor:grabbing}'
    // 확대 버튼은 이미지 크기와 상관없이 화면 아래 가운데(하단 메뉴 바로 위)에 고정
    + '.sp-zoom{position:absolute;left:50%;bottom:calc(4vh + 64px);transform:translateX(-50%);display:flex;gap:6px;z-index:1202}'
    + '.sp-zoom button{min-width:34px;height:34px;padding:0 10px;border:none;border-radius:17px;background:rgba(0,0,0,.6);color:#fff;font-size:16px;font-weight:700;cursor:pointer}'
    + '.sp-zoom button:hover{background:rgba(0,0,0,.8)}'
    + '.sp-lb-media .no-img{color:#aaa;font-size:18px}'
    + '.sp-lb-text{width:min(35vw,560px);flex-shrink:0;color:#fff}'
    + '.sp-lb-title{display:flex;align-items:baseline;gap:20px;font-size:36px;font-weight:700;letter-spacing:-.02em;margin-bottom:24px;padding-bottom:24px;border-bottom:3px solid #ff512f}'
    + '.sp-lb-body{font-size:22px;line-height:1.7;color:rgba(255,255,255,.9);word-break:keep-all;white-space:pre-line}'
    + '.sp-lb-nav{position:fixed;top:50%;transform:translateY(-50%);width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.1);border:none;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:1201;font-size:26px}'
    + '.sp-lb-nav:hover{background:rgba(255,255,255,.2)}'
    + '.sp-lb-nav:disabled{opacity:.3;cursor:not-allowed}'
    + '.sp-lb-nav.prev{left:40px}.sp-lb-nav.next{right:40px}';

  var popup, scaleBox, dotsBox, msgBox, lightbox, lbMedia, lbSubject, lbWeek, lbBody, lbPrev, lbNext;
  var slides = [], current = 0, weeks = [], lbIndex = -1, firstSlide = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function T(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  // 관리 화면에서 고른 썸네일 영역(주소 끝 '#crop=x,y,w,h', 원본 대비 0~1, 269×391 비율)만 카드에 보이게(media-crop.js와 같은 방식).
  // 영역이 없는 예전 이미지는 카드에 전체를 보이고, 크게 보기는 언제나 원본.
  function cropStyle(url) {
    var m = String(url || '').match(/#crop=([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/);
    if (!m) return '';
    var x = +m[1], y = +m[2], w = +m[3], h = +m[4];
    if (!(w > 0 && h > 0)) return '';
    return ' style="position:absolute;max-width:none;object-fit:fill;width:' + (100 / w) + '%;height:' + (100 / h) + '%;left:' + (-100 * x / w) + '%;top:' + (-100 * y / h) + '%;transform-origin:' + ((x + w / 2) * 100) + '% ' + ((y + h / 2) * 100) + '%"';
  }
  function drive(url) {
    return window.ComswSupabase && window.ComswSupabase.convertDriveUrl ? window.ComswSupabase.convertDriveUrl(url) : url;
  }

  function mount() {
    if (popup) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    popup = document.createElement('div');
    popup.id = 'sp-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-modal', 'true');
    popup.innerHTML = '<div class="sp-panel"><div class="sp-view"><div class="sp-scale"></div><div class="sp-msg"></div></div>'
      + '<button type="button" class="sp-nav prev" aria-label="이전 과목 화면">‹</button><button type="button" class="sp-nav next" aria-label="다음 과목 화면">›</button>'
      + '<div class="sp-dots"></div><button type="button" class="sp-close" aria-label="닫기" title="닫기">×</button></div>';
    document.body.appendChild(popup);
    scaleBox = popup.querySelector('.sp-scale');
    dotsBox = popup.querySelector('.sp-dots');
    msgBox = popup.querySelector('.sp-msg');
    popup.querySelector('.sp-close').addEventListener('click', close);
    popup.querySelector('.sp-nav.prev').addEventListener('click', function() { go(current - 1); });
    popup.querySelector('.sp-nav.next').addEventListener('click', function() { go(current + 1); });
    // 태블릿: 좌우로 밀어서 넘기기
    var touchX = null;
    popup.addEventListener('touchstart', function(e) { touchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    popup.addEventListener('touchend', function(e) {
      if (touchX == null || lightbox.classList.contains('visible')) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) go(current + (dx < 0 ? 1 : -1));
    }, { passive: true });
    popup.addEventListener('click', function(e) { if (e.target === popup) close(); });
    popup.addEventListener('wheel', function(e) {
      if (!popup.classList.contains('visible') || slides.length <= 1 || Math.abs(e.deltaY) < 20) return;
      e.preventDefault();
      go(current + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });

    lightbox = document.createElement('div');
    lightbox.id = 'sp-lightbox';
    lightbox.innerHTML = '<button type="button" class="sp-lb-nav prev" aria-label="이전 단계">‹</button>'
      + '<div class="sp-lb-content"><div class="sp-lb-media"></div><div class="sp-lb-text"><div class="sp-lb-title"><span class="sp-lb-subject"></span><span class="sp-lb-week"></span></div><div class="sp-lb-body"></div></div></div>'
      + '<button type="button" class="sp-lb-nav next" aria-label="다음 단계">›</button>';
    document.body.appendChild(lightbox);
    lbMedia = lightbox.querySelector('.sp-lb-media');
    lbSubject = lightbox.querySelector('.sp-lb-subject');
    lbWeek = lightbox.querySelector('.sp-lb-week');
    lbBody = lightbox.querySelector('.sp-lb-body');
    lbPrev = lightbox.querySelector('.prev');
    lbNext = lightbox.querySelector('.next');
    lbPrev.addEventListener('click', function(e) { e.stopPropagation(); showLightbox(lbIndex - 1); });
    lbNext.addEventListener('click', function(e) { e.stopPropagation(); showLightbox(lbIndex + 1); });
    lightbox.querySelector('.sp-lb-content').addEventListener('click', function(e) { e.stopPropagation(); });
    lightbox.addEventListener('click', closeLightbox);

    document.addEventListener('keydown', function(e) {
      if (lightbox.classList.contains('visible')) {
        if (e.key === 'Escape') closeLightbox();
        else if (zoom.img && (e.key === '+' || e.key === '=')) zoomBy(1.25);
        else if (zoom.img && e.key === '-') zoomBy(0.8);
        else if (zoom.img && e.key === '0') resetZoom();
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); showLightbox(lbIndex - 1); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); showLightbox(lbIndex + 1); }
        e.stopImmediatePropagation();
        return;
      }
      if (!popup.classList.contains('visible')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(current - 1); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(current + 1); }
      else return;
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener('resize', fit);
  }

  // 학과의 과목별 단계(B열에 학과 이름(학과 뗀 것)이 들어 있는 줄만)
  function subjectsOf(deptName, rows) {
    var key = T(deptName).replace(/학과$/, '');
    var map = {}, order = [];
    rows.forEach(function(v) {
      var dept = T(v[1]), name = T(v[2]), title = T(v[3]);
      if (!dept || dept.indexOf(key) < 0 || !name || !title) return;
      if (!map[name]) { map[name] = { name: name, weeks: [], pre: String(v[26] == null ? '' : v[26]).split(/\r?\n/).map(T).filter(Boolean) }; order.push(name); }
      var img = T(v[7]);
      map[name].weeks.push({ title: title, content: String(v[5] == null ? '' : v[5]).trim(), img: img ? drive(img) : '' });
    });
    return order.map(function(n) { return map[n]; });
  }

  // 블록 이름 → 과목들. 'AI웹툰 1~6'·'캐드 1~2'처럼 합친 이름은 끝 숫자(또는 범위)가 그 안에 드는 과목으로 펼친다.
  function resolve(label, subjects) {
    var out = [];
    function add(s) { if (s && out.indexOf(s) < 0) out.push(s); }
    String(label || '').split(/[,\n\r/]+/).map(T).filter(Boolean).forEach(function(part) {
      var exact = subjects.filter(function(s) { return s.name === part || s.name.replace(/\s+/g, '') === part.replace(/\s+/g, ''); });
      if (exact.length) { exact.forEach(add); return; }
      var m = part.match(/^(.*?)\s*(\d+)\s*~\s*(\d+)$/);
      if (!m) return;
      var base = m[1].replace(/\s+/g, ''), lo = +m[2], hi = +m[3];
      subjects.map(function(s) {
        var n = s.name.match(/^(.*?)\s*(\d+)(?:\s*~\s*(\d+))?$/);
        return n && n[1].replace(/\s+/g, '') === base ? { s: s, a: +n[2], b: +(n[3] || n[2]) } : null;
      }).filter(function(x) { return x && x.a >= lo && x.b <= hi; })
        .sort(function(x, y) { return x.a - y.a; })
        .forEach(function(x) { add(x.s); });
    });
    return out;
  }

  function slideFor(engName, subject, chunk, badge, weekOffset) {
    var el = document.createElement('div');
    el.className = 'sp-slide';
    el.innerHTML = '<div class="sp-head"><span>' + esc(engName) + '</span><span>CURRICULUM</span></div>'
      + '<div class="sp-body"><div class="sp-title-area"><div class="sp-circle"></div>'
      + '<span class="sp-title">' + esc(subject.name) + '</span><span class="sp-sub">커리큘럼</span>'
      + (badge ? '<span class="sp-badge">' + esc(badge) + '</span>' : '')
      + (subject.pre && subject.pre.length ? '<div class="sp-pre"><div class="sp-pre-h">선수강 과목</div>' + subject.pre.map(function(n) {
        return firstSlide[n] != null
          ? '<button type="button" class="sp-pre-item" data-go="' + esc(n) + '">' + esc(n) + '</button>'
          : '<span class="sp-pre-item">' + esc(n) + '</span>';
      }).join('') + '</div>' : '') + '</div>'
      + '<div class="sp-weeks' + (chunk.length === 3 ? ' cols-3' : '') + '">'
      + chunk.map(function(w, i) {
        var media = w.img
          ? '<img src="' + esc(w.img) + '" alt=""' + cropStyle(w.img) + ' onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\';"><span class="sp-noimg" style="display:none">참고 이미지 없음</span>'
          : '<span class="sp-noimg">참고 이미지 없음</span>';
        return '<div class="sp-card"><div class="sp-img" data-i="' + (weekOffset + i) + '" role="button" tabindex="0" aria-label="' + esc(subject.name + ' ' + w.title + ' 크게 보기') + '">' + media + '</div>'
          + '<div class="sp-label">' + esc(w.title) + '</div><div class="sp-line"></div><div class="sp-text">' + esc(w.content) + '</div></div>';
      }).join('')
      + '</div></div><div class="sp-foot">SBS ACADEMY AIX SUWON</div>';
    el.querySelectorAll('.sp-pre-item[data-go]').forEach(function(b) {
      b.addEventListener('click', function() { go(firstSlide[b.dataset.go]); });
    });
    el.querySelectorAll('.sp-img').forEach(function(box) {
      box.addEventListener('click', function() { showLightbox(+box.dataset.i); });
      box.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showLightbox(+box.dataset.i); } });
    });
    var title = el.querySelector('.sp-title');
    setTimeout(function() {
      var size = 64;
      while (title.scrollWidth > 310 && size > 20) { size -= 2; title.style.fontSize = size + 'px'; }
    }, 0);
    return el;
  }

  function build(engName, list) {
    slides = [];
    weeks = [];
    firstSlide = {};
    // 선수강 과목 버튼이 갈 화면 번호를 먼저 센다(4단계 넘으면 3단계씩 여러 화면)
    var n = 0;
    list.forEach(function(s) { firstSlide[s.name] = n; n += s.weeks.length <= 4 ? 1 : Math.ceil(s.weeks.length / 3); });
    list.forEach(function(s) {
      var start = weeks.length;
      s.weeks.forEach(function(w) { weeks.push({ subject: s.name, week: w }); });
      if (s.weeks.length <= 4) { slides.push(slideFor(engName, s, s.weeks, '', start)); return; }
      var chunks = [];
      for (var i = 0; i < s.weeks.length; i += 3) chunks.push(s.weeks.slice(i, i + 3));
      chunks.forEach(function(c, i) { slides.push(slideFor(engName, s, c, (i + 1) + ' / ' + chunks.length, start + i * 3)); });
    });
    scaleBox.innerHTML = '';
    slides.forEach(function(el) { scaleBox.appendChild(el); });
    current = 0;
    if (slides[0]) slides[0].classList.add('active');
    dotsBox.innerHTML = '';
    if (slides.length > 1) slides.forEach(function(_, i) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'sp-dot';
      d.setAttribute('aria-label', (i + 1) + '번째 화면');
      d.addEventListener('click', function() { go(i); });
      dotsBox.appendChild(d);
    });
    paintDots();
    fit();
    return firstSlide;
  }
  function paintDots() {
    [].forEach.call(dotsBox.children, function(d, i) { d.classList.toggle('active', i === current); });
    popup.querySelector('.sp-nav.prev').disabled = current <= 0;
    popup.querySelector('.sp-nav.next').disabled = current >= slides.length - 1;
    popup.querySelectorAll('.sp-nav').forEach(function(b) { b.hidden = slides.length <= 1; });
  }
  function go(i) {
    if (i < 0 || i >= slides.length || i === current) return;
    slides[current].classList.remove('active');
    current = i;
    slides[current].classList.add('active');
    paintDots();
  }
  function fit() {
    if (!popup) return;
    var view = popup.querySelector('.sp-view');
    var s = Math.min(view.clientWidth / 1920, view.clientHeight / 1080) || 1;
    scaleBox.style.transform = 'scale(' + s + ')';
    scaleBox.style.left = ((view.clientWidth - 1920 * s) / 2) + 'px';
    scaleBox.style.top = ((view.clientHeight - 1080 * s) / 2) + 'px';
  }

  function youtubeId(url) {
    var m = String(url || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([^&\n?#]+)/);
    return m ? m[1] : null;
  }
  // 큰 이미지 확대·축소(휠·＋/−·키보드 + - 0)와 끌어서 옮기기, 더블클릭이나 [원래대로]로 처음 크기(2026-12-01)
  var zoom = { img: null, z: 1, x: 0, y: 0 };
  function applyZoom() {
    if (!zoom.img) return;
    zoom.img.style.transform = 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.z + ')';
    lbMedia.classList.toggle('zoomed', zoom.z > 1);
  }
  function resetZoom() { zoom.z = 1; zoom.x = 0; zoom.y = 0; applyZoom(); }
  // px·py = 이미지 가운데 기준 마우스 위치(없으면 가운데). 그 점이 제자리에 남도록 확대한다
  function zoomBy(f, px, py) {
    var z = Math.min(8, Math.max(1, zoom.z * f));
    if (z === 1) return resetZoom();
    var k = z / zoom.z;
    px = px || 0; py = py || 0;
    zoom.x = px - (px - zoom.x) * k;
    zoom.y = py - (py - zoom.y) * k;
    zoom.z = z;
    applyZoom();
  }
  function zoomable(img) {
    zoom.img = img;
    resetZoom();
    var center = function(e) { var r = lbMedia.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    lbMedia.addEventListener('wheel', function(e) {
      e.preventDefault();
      var c = center(e);
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, c[0], c[1]);
    }, { passive: false });
    img.addEventListener('dblclick', function(e) { if (zoom.z > 1) return resetZoom(); var c = center(e); zoomBy(2, c[0], c[1]); });
    // 손가락·마우스 위치(pointerId별). 하나면 끌어 옮기기(확대했을 때만), 둘이면 벌리고 오므려 확대·축소(태블릿)
    var pts = {}, drag = null, pinch = null;
    var list = function() { return Object.keys(pts).map(function(k) { return pts[k]; }); };
    var two = function() { var a = list(); return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 }; };
    lbMedia.addEventListener('pointerdown', function(e) {
      if (e.target.closest && e.target.closest('.sp-zoom')) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (lbMedia.setPointerCapture && e.pointerId != null) { try { lbMedia.setPointerCapture(e.pointerId); } catch (_) {} }
      var n = list().length;
      if (n === 2) { e.preventDefault(); drag = null; pinch = two(); return; }
      if (n > 2 || zoom.z <= 1) return;
      e.preventDefault();
      drag = { sx: e.clientX - zoom.x, sy: e.clientY - zoom.y };
      lbMedia.classList.add('dragging');
    });
    lbMedia.addEventListener('pointermove', function(e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch && list().length === 2) {
        var n = two(), c = center({ clientX: n.cx, clientY: n.cy });
        zoomBy(n.d / pinch.d, c[0], c[1]);
        if (zoom.z > 1) { zoom.x += n.cx - pinch.cx; zoom.y += n.cy - pinch.cy; applyZoom(); }
        pinch = n;
        return;
      }
      if (!drag) return;
      zoom.x = e.clientX - drag.sx; zoom.y = e.clientY - drag.sy;
      applyZoom();
    });
    var stop = function(e) {
      delete pts[e.pointerId];
      pinch = null;
      // 두 손가락 중 하나만 떼면 남은 손가락으로 이어서 옮기기
      var rest = list();
      drag = rest.length === 1 && zoom.z > 1 ? { sx: rest[0].x - zoom.x, sy: rest[0].y - zoom.y } : null;
      lbMedia.classList.toggle('dragging', !!drag);
    };
    lbMedia.addEventListener('pointerup', stop);
    lbMedia.addEventListener('pointercancel', stop);
    var bar = document.createElement('div');
    bar.className = 'sp-zoom';
    [['−', '축소', function() { zoomBy(0.8); }], ['＋', '확대', function() { zoomBy(1.25); }], ['원래대로', '원래 크기로', resetZoom]].forEach(function(b) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = b[0]; btn.setAttribute('aria-label', b[1]);
      btn.addEventListener('click', function(e) { e.stopPropagation(); b[2](); });
      bar.appendChild(btn);
    });
    lightbox.appendChild(bar);
  }
  function showLightbox(i) {
    if (i < 0 || i >= weeks.length) return;
    lbIndex = i;
    var it = weeks[i], url = it.week.img, yt = youtubeId(url);
    lbMedia = freshMedia();
    zoom.img = null;
    lightbox.querySelectorAll('.sp-zoom').forEach(function(b) { b.remove(); });
    lbMedia.classList.toggle('is-img', !yt && !!url);
    if (yt) {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube.com/embed/' + yt + '?autoplay=1&mute=1&loop=1&playlist=' + yt + '&controls=1&playsinline=1&rel=0&modestbranding=1';
      f.allow = 'autoplay; encrypted-media';
      f.allowFullscreen = true;
      lbMedia.appendChild(f);
    } else if (url) {
      var img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.onerror = function() { zoom.img = null; lightbox.querySelectorAll('.sp-zoom').forEach(function(b) { b.remove(); }); lbMedia.classList.remove('is-img', 'zoomed'); lbMedia.innerHTML = '<span class="no-img">참고 이미지 없음</span>'; };
      lbMedia.appendChild(img);
      zoomable(img);
    } else {
      lbMedia.innerHTML = '<span class="no-img">참고 이미지 없음</span>';
    }
    lbSubject.textContent = it.subject;
    lbWeek.textContent = it.week.title;
    lbBody.textContent = it.week.content || '';
    lbPrev.disabled = i === 0;
    lbNext.disabled = i >= weeks.length - 1;
    lightbox.classList.add('visible');
  }
  // 이미지마다 휠 처리가 쌓이지 않게 상자를 새로 바꿔 끼운다
  function freshMedia() {
    var m = lbMedia.cloneNode(false);
    m.className = 'sp-lb-media';
    lbMedia.parentNode.replaceChild(m, lbMedia);
    return m;
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('visible');
    lbMedia.innerHTML = '';
    zoom.img = null;
    lbIndex = -1;
  }
  function close() {
    if (!popup) return;
    popup.classList.remove('visible');
    closeLightbox();
  }

  function message(text) {
    scaleBox.innerHTML = '';
    dotsBox.innerHTML = '';
    slides = [];
    msgBox.textContent = text;
    msgBox.style.display = 'block';
  }

  window.ComswSubjectPopup = {
    resolve: resolve,
    subjectsOf: subjectsOf,
    loading: function() {
      mount();
      message('커리큘럼을 불러오는 중...');
      popup.classList.add('visible');
    },
    open: function(opts) {
      mount();
      var all = subjectsOf(opts.deptName, opts.rows || []);
      var labels = opts.labels || [opts.label];
      var index = opts.labels ? (opts.index || 0) : 0;
      var list = [];
      labels.forEach(function(l) { resolve(l, all).forEach(function(s) { if (list.indexOf(s) < 0) list.push(s); }); });
      var picked = resolve(labels[index], all);
      popup.classList.add('visible');
      if (!picked.length) { message('해당 과목의 상세 커리큘럼이 없습니다.'); return; }
      msgBox.style.display = 'none';
      var firstSlide = build(opts.engName || '', list);
      go(firstSlide[picked[0].name] || 0); // 누른 과목 화면부터
      popup.querySelector('.sp-close').focus();
    },
    error: function(text) { mount(); message(text); popup.classList.add('visible'); },
    close: close
  };
})();
