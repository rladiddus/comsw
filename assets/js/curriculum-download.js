/*
 * 커리큘럼 이미지 받기(2026-12-24). 하단 메뉴(footer-menu.js / footer-menu-tablet.js)가 불러온다.
 *
 * 하단 메뉴의 다운로드 버튼을 누르면 '지금 보고 있는 커리큘럼'만 이미지로 받는 팝업을 띄운다.
 *   - 강사님 커리큘럼에서 강사의 과목을 연 상태 → 그 과목 단계 상자
 *   - 로드맵에서 학과를 누른 상태             → 그 학과 커리큘럼 표 전체(스크롤 아래까지 한 장)
 *   - 로드맵에서 과목을 누른 상태             → 그 과목 공통 커리큘럼 한 화면
 *   - 로드맵 첫 화면                          → 로드맵 전체 한 장
 *   - 방학 특강에서 과목을 누른 상태         → 그 과목 커리큘럼 한 화면
 *   - 그 밖(커리큘럼이 없는 화면)              → 버튼 비활성화
 * 팝업: '(과목·학과) 커리큘럼' 제목 + QR + [이미지 다운로드].
 * QR에는 같은 화면을 여는 주소(…&save=1)를 담는다. 휴대폰이 그 주소를 열면 같은 이미지를 직접 만들어 저장 화면을 보여 준다
 * (서버에 올리는 것 없음). 이미지는 화면 크기와 상관없이 1920×1080 기준으로 그린다 → PC·휴대폰 결과가 같다.
 */
(function() {
  'use strict';
  if (window.ComswDownload) return;

  var QR_URL = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
  var file = (location.pathname || '').replace(/\/+$/, '').split('/').pop() || '';
  var isRoadmap = /^roadmap/i.test(file);
  var isFull = /^Curriculum_full/i.test(file);
  var isVacation = /^vacation/i.test(file);

  function $(sel, root) { return (root || document).querySelector(sel); }
  function T(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function key(v) { return T(v).replace(/\s+/g, ''); }

  // 지금 받을 수 있는 커리큘럼. 없으면 null(버튼 비활성화).
  function context() {
    if (isFull) {
      var card = $('#instructor-curriculum-lightbox.visible .img-box-mini[data-subject]');
      if (!card || !card.dataset.subject) return null;
      return {
        kind: 'instructor', name: card.dataset.subject,
        fileName: card.dataset.instructor + '-' + card.dataset.subject,
        query: { view: 'instructors', dept: card.dataset.dept, instructor: card.dataset.instructor, subject: card.dataset.subject }
      };
    }
    if (isRoadmap) {
      var dept = document.body.dataset.dlDept || '';
      if ($('#sp-popup.visible')) {
        var title = T(($('#sp-popup .sp-slide.active .sp-title') || {}).textContent);
        return title ? { kind: 'subject', name: title, fileName: title, query: { dept: dept, subject: title } } : null;
      }
      if ($('#curriculum-popup.visible')) {
        if (!$('#curriculum-popup .roadmap-curriculum-table')) return null;
        var name = dept || T($('#curriculum-popup-title').textContent).replace(/\s*CURRICULUM$/i, '');
        return { kind: 'dept', name: name, fileName: name, query: { dept: name } };
      }
      var loading = $('#loading-overlay');
      if (!$('#dept-rows .dept-row') || (loading && /\b(active|lock)\b/.test(loading.className))) return null;
      return { kind: 'roadmap', name: '로드맵', fileName: '로드맵', query: {} };
    }
    if (isVacation && $('#sp-popup.visible')) { // 방학 특강: 과목을 연 상태(로드맵 과목 화면과 같은 팝업)
      var vac = T(($('#sp-popup .sp-slide.active .sp-title') || {}).textContent);
      return vac ? { kind: 'subject', name: vac, fileName: vac, query: { subject: vac } } : null;
    }
    return null;
  }

  function titleOf(ctx) { return ctx.kind === 'roadmap' ? '커리큘럼 로드맵' : ctx.name + ' 커리큘럼'; }

  // 휴대폰이 열 주소: 같은 화면 + save=1. 태블릿 페이지에서도 PC 페이지 주소를 쓴다(주소로 화면을 여는 기능이 PC 페이지에 있음).
  function linkFor(ctx) {
    var q = new URLSearchParams();
    Object.keys(ctx.query).forEach(function(k) { if (ctx.query[k]) q.set(k, ctx.query[k]); });
    q.set('save', '1');
    return location.origin + location.pathname.replace(/_tablet(\.html)$/i, '$1') + '?' + q.toString();
  }

  // html2canvas는 object-fit:contain을 몰라 그림을 상자에 꽉 채워 찌그러뜨린다(로고 등) → 복사본에서 비율에 맞는 크기로 바꾼다
  function fitImages(doc) {
    var natural = {};
    [].forEach.call(document.images, function(i) { if (i.naturalWidth) natural[i.src] = [i.naturalWidth, i.naturalHeight]; });
    [].forEach.call(doc.images, function(img) {
      var n = img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : natural[img.src];
      var bw = img.clientWidth, bh = img.clientHeight;
      if (!n || !bw || !bh || doc.defaultView.getComputedStyle(img).objectFit !== 'contain') return;
      var r = Math.min(bw / n[0], bh / n[1]), w = n[0] * r, hh = n[1] * r;
      img.style.cssText += ';width:' + w + 'px!important;height:' + hh + 'px!important;max-width:none;max-height:none;flex:none;'
        + 'margin:' + (bh - hh) / 2 + 'px ' + (bw - w) / 2 + 'px!important;';
    });
  }

  // 강사 커리큘럼 이미지를 과목 공통 커리큘럼(로드맵 과목 화면)과 같은 틀로: 왼쪽에 과목명 + 선 + 강사 이름, 오른쪽에 단계
  // (틀 모양은 assets/js/subject-popup.js의 .sp-slide와 맞춘다)
  function frameInstructor(doc, copy, q) {
    function d(css, text) {
      var el = doc.createElement('div');
      el.style.cssText = css;
      if (text != null) el.textContent = text;
      return el;
    }
    var big = 'font-weight:900;font-size:64px;line-height:1.15;color:#111;position:relative;z-index:2;white-space:nowrap;max-width:310px;overflow:hidden;';
    var cap = 'font-weight:900;font-size:28px;letter-spacing:.5px;color:#111;';
    var steps = d('position:relative;');
    while (copy.firstChild) steps.appendChild(copy.firstChild);
    var head = d('display:flex;justify-content:space-between;padding-bottom:16px;margin-bottom:100px;');
    head.appendChild(d(cap, q.dept));
    head.appendChild(d(cap, 'CURRICULUM'));
    var left = d('position:relative;padding-left:24px;display:flex;flex-direction:column;align-items:flex-start;');
    var title = d(big, q.subject);
    left.appendChild(d('width:110px;height:110px;background:#ff512f;border-radius:50%;position:absolute;left:0;top:0;z-index:1;'));
    left.appendChild(title);
    left.appendChild(d(big, '커리큘럼'));
    left.appendChild(d('position:relative;z-index:2;margin-top:44px;padding-top:18px;border-top:3px solid #ff512f;width:260px;'
      + 'font-weight:800;font-size:28px;color:#111;', q.instructor + ' 강사'));
    var body = d('display:grid;grid-template-columns:340px 1fr;gap:80px;align-items:start;');
    body.appendChild(left);
    body.appendChild(steps);
    copy.appendChild(head);
    copy.appendChild(body);
    copy.appendChild(d('padding-top:24px;margin-top:20px;font-size:20px;font-weight:300;color:#777;letter-spacing:.5px;', 'SBS ACADEMY AIX SUWON'));
    doc.body.appendChild(copy);
    copy.style.cssText = 'position:absolute;left:0;top:0;opacity:1;transform:none;width:1920px;height:1080px;max-width:none;max-height:none;'
      + 'margin:0;border:0;border-radius:0;box-shadow:none;overflow:hidden;box-sizing:border-box;padding:60px 100px;background:#f6f6f6;'
      + 'display:grid;grid-template-rows:auto 1fr auto;text-align:left;';
    for (var size = 64; title.scrollWidth > 310 && size > 20;) title.style.fontSize = (size -= 2) + 'px'; // 긴 과목명은 글자를 줄인다
  }

  function setupFor(ctx) {
    var F = window.ComswFooter;
    if (ctx.kind === 'roadmap') {
      // 화면 크기와 상관없이 원래 크기(가로 1920)로 그린다 → PC·휴대폰 결과가 같다
      // 높이는 내용 기준. 행 상자 높이가 화면 높이에 맞춰져 있어(좁은 화면일수록 길다) 잠깐 0으로 두고 내용 높이를 잰다
      var rows = $('#dept-rows'), keep = rows.style.height;
      rows.style.height = '0px';
      var tall = Math.max(1080, rows.offsetTop + rows.scrollHeight);
      rows.style.height = keep;
      return {
        kind: 'roadmap', target: $('#canvas'), width: 1920, height: tall, naturalHeight: tall,
        scale: 1.5, windowWidth: 1920, windowHeight: tall, background: '#ffffff',
        onclone: function(doc) {
          var style = doc.createElement('style');
          style.textContent = '#comsw-footer-menu,#comsw-footer-popup{display:none!important}' // 하단 메뉴는 이미지에서 뺀다
            + '#canvas{transform:none!important;height:' + tall + 'px!important}';
          doc.head.appendChild(style);
          fitImages(doc);
        }
      };
    }
    var el = ctx.kind === 'instructor' ? $('#instructor-curriculum-box-content')
      : ctx.kind === 'subject' ? $('#sp-popup .sp-slide.active')
      : $('#curriculum-popup .curriculum-popup-panel');
    el.setAttribute('data-comsw-capture', '1');
    return {
      kind: ctx.kind === 'dept' ? 'roadmapPopup' : ctx.kind, // roadmapPopup: 하단 메뉴가 복사본에서 표 스크롤을 풀어 준다
      target: el,
      scale: ctx.kind === 'dept' ? 2 : 1.5,
      windowWidth: 1920, windowHeight: 1080,
      background: ctx.kind === 'dept' ? '#ffffff' : '#f6f6f6',
      onclone: function(doc) {
        var style = doc.createElement('style');
        style.textContent = '*{transition:none!important;animation:none!important}'
          + '.instructor-curriculum-pager,.curriculum-popup-close{display:none!important}';
        doc.head.appendChild(style);
        var copy = doc.querySelector('[data-comsw-capture]');
        if (copy && ctx.kind === 'subject') doc.body.appendChild(copy); // 화면 크기에 맞춰 줄여 둔 틀에서 꺼내 원래 크기(1920×1080)로
        // 가운데 정렬(translate)이 남으면 그림이 상자 안에서 밀려 그려진다 → 왼쪽 위에 붙인다
        if (copy && ctx.kind === 'instructor') frameInstructor(doc, copy, ctx.query);
        else if (copy && ctx.kind !== 'dept') copy.style.cssText += ';position:absolute;left:0;top:0;opacity:1;transform:none;';
        fitImages(doc);
      },
      cleanup: function() { el.removeAttribute('data-comsw-capture'); }
    };
  }

  // 휴대폰이면 세로형 이미지(태블릿·PC는 가로형)
  var isPhone = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches)
    && Math.min(window.screen.width, window.screen.height) < 600;

  // 화면에 떠 있는 커리큘럼에서 과목·강사·단계(그림·제목·설명)를 읽는다 → 세로형 이미지·단계별 이미지의 재료
  function extract(ctx) {
    function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
    function srcOf(img) { return img && img.style.display !== 'none' ? (img.currentSrc || img.src || '') : ''; }
    var out = { subject: ctx.name, steps: [], pre: [] };
    if (ctx.kind === 'instructor') {
      out.head = ctx.query.dept;
      out.instructor = ctx.query.instructor;
      all('#instructor-curriculum-box-content .week-card-mini').forEach(function(card) {
        var label = T(($('.week-label', card) || {}).textContent);
        if (label) out.steps.push({ title: label, text: ($('.week-content', card) || {}).textContent || '', img: srcOf($('.img-box-mini img', card)), cover: true });
      });
    } else {
      var slide = $('#sp-popup .sp-slide.active');
      out.head = T(($('.sp-head span', slide) || {}).textContent);
      out.pre = all('.sp-pre-item', slide).map(function(n) { return T(n.textContent); });
      all('.sp-card', slide).forEach(function(card) {
        var img = $('.sp-img img', card), style = img && img.getAttribute('style') || '';
        out.steps.push({ title: T(($('.sp-label', card) || {}).textContent), text: ($('.sp-text', card) || {}).textContent || '',
          img: srcOf(img), crop: /object-fit:\s*fill/.test(style) ? style : '' });
      });
    }
    out.steps = out.steps.slice(0, 4);
    return out;
  }

  // 이미지용 틀을 화면 밖에 만들어 찍는다. kind: 'pm' 세로 메인, 'ps' 세로 단계별, 'ls' 가로 단계별
  function shoot(data, kind, at) {
    var waits = [];
    function d(css, text, parent) {
      var el = document.createElement('div');
      el.style.cssText = css;
      if (text != null) el.textContent = text;
      if (parent) parent.appendChild(el);
      return el;
    }
    // 그림: w×h 상자에 맞춘다(강사 = 꽉 채움, 공통 = 전체 보이게·자른 영역). h가 없으면 가로 w에 원래 비율. fit이면 상자 없이 w×h 안에.
    function picture(step, w, h, parent, fit) {
      var box = d('position:relative;overflow:hidden;width:' + w + 'px;' + (h && !fit ? 'height:' + h + 'px;' : '')
        + (fit ? '' : 'background:#eaeaea;') + 'border-radius:0 30px 0 30px;display:flex;align-items:center;justify-content:center;'
        + 'font-size:22px;color:#aaa;', null, parent);
      if (!step.img) { box.textContent = '참고 이미지 없음'; if (!h || fit) box.style.height = '300px'; return box; }
      var img = document.createElement('img');
      img.alt = '';
      if (step.crop && h && !fit) img.style.cssText = step.crop;
      waits.push(new Promise(function(resolve) {
        img.onload = function() {
          var nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
          if (!h) { img.style.cssText = 'display:block;width:' + w + 'px;height:' + (nh * w / nw) + 'px;'; }
          else if (fit) {
            var f = Math.min(w / nw, h / nh);
            box.style.width = nw * f + 'px';
            img.style.cssText = 'display:block;width:' + nw * f + 'px;height:' + nh * f + 'px;';
          } else if (!step.crop) {
            var r = (step.cover ? Math.max : Math.min)(w / nw, h / nh);
            img.style.cssText = 'position:absolute;max-width:none;width:' + nw * r + 'px;height:' + nh * r + 'px;left:' + (w - nw * r) / 2 + 'px;top:' + (h - nh * r) / 2 + 'px;';
          }
          resolve();
        };
        img.onerror = function() { img.remove(); box.textContent = '참고 이미지 없음'; if (!h || fit) box.style.height = '300px'; resolve(); };
      }));
      img.src = step.img;
      box.appendChild(img);
      return box;
    }
    function shrink(el, max) { for (var size = parseFloat(el.style.fontSize); el.scrollWidth > max && size > 20;) el.style.fontSize = (size -= 2) + 'px'; }

    var wide = kind === 'ls', step = data.steps[at];
    var cap = 'font-weight:900;font-size:28px;letter-spacing:.5px;color:#111;';
    var host = d('position:absolute;left:-30000px;top:0;box-sizing:border-box;background:#f6f6f6;color:#111;text-align:left;line-height:1.3;'
      + 'font-family:"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;word-break:keep-all;'
      + (wide ? 'width:1920px;height:1080px;padding:60px 100px;display:grid;grid-template-rows:auto 1fr auto;overflow:hidden;' : 'width:1080px;padding:60px;'));
    host.setAttribute('data-comsw-capture', '1');
    document.body.appendChild(host);
    var head = d('display:flex;justify-content:space-between;' + (wide ? 'padding-bottom:16px;margin-bottom:100px;' : ''), null, host);
    d(cap + 'text-transform:uppercase;', data.head, head);
    d(cap, wide ? 'CURRICULUM' : data.instructor ? data.instructor + ' 강사님' : '', head);
    var foot = 'font-size:20px;font-weight:300;color:#777;letter-spacing:.5px;';

    if (wide) {
      var big = 'font-weight:900;font-size:64px;line-height:1.15;position:relative;z-index:2;white-space:nowrap;max-width:310px;overflow:hidden;';
      var body = d('display:grid;grid-template-columns:340px 1fr;gap:80px;align-items:start;', null, host);
      var left = d('position:relative;padding-left:24px;display:flex;flex-direction:column;align-items:flex-start;', null, body);
      d('width:110px;height:110px;background:#ff512f;border-radius:50%;position:absolute;left:0;top:0;z-index:1;', null, left);
      var name = d(big, data.subject, left);
      d(big, '커리큘럼', left);
      if (data.instructor || data.pre.length) {
        var under = d('position:relative;z-index:2;margin-top:44px;padding-top:18px;border-top:3px solid #ff512f;width:260px;', null, left);
        d('font-weight:800;font-size:28px;', data.instructor ? data.instructor + ' 강사' : '선수강 과목', under);
        data.pre.forEach(function(n) { d('font-weight:500;font-size:22px;line-height:1.5;margin-top:4px;', n, under); });
      }
      var right = d('display:flex;gap:60px;align-items:flex-start;', null, body);
      picture(step, 700, 700, right, true).style.flex = 'none';
      var words = d('flex:1;min-width:0;', null, right);
      d('font-weight:900;font-size:52px;', step.title, words);
      d('height:3px;background:#ff512f;margin:18px 0 24px;', null, words);
      d('font-size:30px;font-weight:500;line-height:1.6;color:#333;white-space:pre-line;', step.text, words);
      d('padding-top:24px;margin-top:20px;' + foot, 'SBS ACADEMY AIX SUWON', host);
      shrink(name, 310);
    } else {
      var titleRow = d('position:relative;margin-top:50px;padding:18px 0 18px 24px;', null, host);
      d('width:110px;height:110px;background:#ff512f;border-radius:50%;position:absolute;left:0;top:0;', null, titleRow);
      var title = d('position:relative;font-weight:900;font-size:64px;line-height:74px;white-space:nowrap;overflow:hidden;', data.subject + ' 커리큘럼', titleRow);
      if (data.pre.length) d('margin:14px 0 0 24px;font-size:24px;font-weight:500;color:#555;', '선수강 과목 · ' + data.pre.join(', '), host);
      if (kind === 'pm') {
        var grid = d('margin-top:50px;display:grid;grid-template-columns:460px 460px;gap:50px 40px;', null, host);
        data.steps.forEach(function(st) {
          var card = d('', null, grid);
          picture(st, 460, st.crop ? 669 : 0, card); // 그림 원래 비율대로(위아래 빈 띠 없이). 자른 영역이 정해진 그림만 홈페이지와 같은 상자
          d('margin-top:24px;font-size:48px;font-weight:800;', st.title, card);
          d('height:3px;background:#ff512f;margin:10px 0 14px;', null, card);
          d('font-size:48px;font-weight:500;line-height:1.4;color:#555;white-space:pre-line;', st.text, card);
        });
      } else {
        picture(step, 960, 0, d('margin-top:50px;', null, host));
        d('margin-top:60px;font-weight:900;font-size:56px;', data.subject + ' ' + step.title, host);
        d('height:4px;background:#ff512f;margin:24px 0 30px;', null, host);
        d('font-size:48px;line-height:1.5;white-space:pre-line;', step.text, host);
      }
      d('margin-top:60px;' + foot, 'SBS ACADEMY AIX SUWON', host);
      shrink(title, 936);
    }
    var loaded = Promise.race([Promise.all(waits), new Promise(function(r) { setTimeout(r, 6000); })]);
    return loaded.then(function() {
      return blobOf({
        kind: 'frame', target: host, scale: 1.5, windowWidth: 1920, windowHeight: 1080, background: '#f6f6f6',
        onclone: function(doc) { // 복사본에서는 화면 안(왼쪽 위)으로
          var copy = doc.querySelector('[data-comsw-capture]');
          if (copy) { copy.style.left = '0'; copy.style.zIndex = '2147483647'; }
        },
        cleanup: function() { host.remove(); }
      });
    }, function(err) { host.remove(); throw err; });
  }

  // 받을 이미지들: 메인 1장 + (강사·공통 커리큘럼이면) 단계별
  function plan(ctx) {
    var rich = ctx.kind === 'instructor' || ctx.kind === 'subject';
    var data = rich ? extract(ctx) : null;
    var base = fileNameOf(ctx).replace(/\.png$/, '');
    return {
      main: { name: base + '.png', make: function() { return rich && isPhone ? shoot(data, 'pm') : blobOf(setupFor(ctx)); } },
      steps: !rich ? [] : data.steps.map(function(st, i) {
        return { name: base + '-' + (i + 1) + '단계.png', make: function() { return shoot(data, isPhone ? 'ps' : 'ls', i); } };
      })
    };
  }

  // 차례로 만든다(한꺼번에 만들면 휴대폰에서 메모리가 모자랄 수 있다). each(파일, 번호)
  function makeAll(items, each) {
    return items.reduce(function(chain, item, i) {
      return chain.then(function() { return item.make(); }).then(function(blob) { return each({ name: item.name, blob: blob }, i); });
    }, Promise.resolve());
  }

  function checkbox(card, count) {
    var label = h('label', 'dl-check');
    var box = document.createElement('input');
    box.type = 'checkbox';
    label.appendChild(box);
    label.appendChild(document.createTextNode(' 단계별 이미지도 받기(' + count + '장)'));
    card.appendChild(label);
    return box;
  }

  function fileNameOf(ctx) {
    return (ctx.fileName + '-커리큘럼').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-') + '.png';
  }

  function blobOf(setup) {
    return window.ComswFooter.capture(setup).then(function(canvas) {
      return new Promise(function(resolve, reject) {
        canvas.toBlob(function(blob) { blob ? resolve(blob) : reject(new Error('image export failed')); }, 'image/png');
      });
    });
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.download = name;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
  }

  var scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function() { delete scripts[src]; reject(new Error('script load failed')); };
      document.head.appendChild(s);
    });
    return scripts[src];
  }

  function injectCSS() {
    if (document.getElementById('comsw-dl-css')) return;
    var style = document.createElement('style');
    style.id = 'comsw-dl-css';
    style.textContent = ''
      + '#comsw-footer-menu .comsw-download-item:disabled{opacity:.35;cursor:default;transform:none;box-shadow:none;background:#fff}'
      + '#comsw-dl{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;'
      + 'background:rgba(0,0,0,.45);font-family:"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;color:#111}'
      + '#comsw-dl.full{background:#f6f6f6;align-items:flex-start;overflow:auto}'
      + '#comsw-dl .dl-card{position:relative;width:340px;max-width:100%;padding:40px 32px 32px;box-sizing:border-box;background:#fff;border-radius:32px;'
      + 'text-align:center;box-shadow:0 24px 80px rgba(0,0,0,.3)}'
      + '#comsw-dl.full .dl-card{width:100%;max-width:900px;margin:auto;border-radius:20px;padding:28px 16px 24px;box-shadow:none}'
      + '#comsw-dl .dl-title{font-size:24px;font-weight:700;line-height:1.35;word-break:keep-all;margin:0 0 24px}'
      + '#comsw-dl .dl-qr{width:160px;height:160px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#999}'
      + '#comsw-dl .dl-qr img{width:100%;height:100%;image-rendering:pixelated}'
      + '#comsw-dl .dl-hint{font-size:14px;line-height:1.5;color:#777;margin:0 0 22px;word-break:keep-all}'
      + '#comsw-dl .dl-btn{display:inline-block;min-width:200px;padding:12px 28px;border:0;border-radius:999px;background:#ff512f;color:#fff;'
      + 'font:inherit;font-size:20px;font-weight:600;cursor:pointer}'
      + '#comsw-dl .dl-btn:disabled{opacity:.6;cursor:default}'
      + '#comsw-dl .dl-btn.sub{background:#fff;color:#111;box-shadow:inset 0 0 0 1px #ccc;margin-left:8px;min-width:0}'
      + '#comsw-dl .dl-check{display:block;margin:0 0 16px;font-size:17px;font-weight:600;cursor:pointer}'
      + '#comsw-dl .dl-check input{width:18px;height:18px;vertical-align:-3px;accent-color:#ff512f}'
      // 휴대폰 저장 화면: 페이지가 넓은 화면 기준이라 글자·버튼이 작게 보인다 → 2.5배(2026-12-24)
      + '#comsw-dl.full .dl-check{font-size:42px;margin:10px 0 36px}'
      + '#comsw-dl.full .dl-check input{width:46px;height:46px;vertical-align:-8px;margin-right:10px}'
      + '#comsw-dl.full .dl-btn{font-size:50px;padding:30px 70px;min-width:0}'
      + '#comsw-dl.full .dl-btn.sub{margin-left:20px}'
      + '#comsw-dl.full .dl-hint{font-size:30px}'
      + '#comsw-dl .dl-status{min-height:20px;margin:14px 0 0;font-size:14px;color:#c0392b}'
      + '#comsw-dl .dl-close{position:absolute;right:16px;top:14px;width:34px;height:34px;border:0;border-radius:50%;background:#2a2a2a;color:#fff;'
      + 'font-size:18px;line-height:1;cursor:pointer}'
      + '#comsw-dl .dl-image{display:block;max-width:100%;margin:0 auto 18px;border:1px solid #ddd;border-radius:8px}';
    document.head.appendChild(style);
  }

  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function close() {
    var old = document.getElementById('comsw-dl');
    if (old) old.remove();
  }

  function shell(full) {
    close();
    injectCSS();
    var wrap = h('div', full ? 'full' : '');
    wrap.id = 'comsw-dl';
    wrap.setAttribute('data-html2canvas-ignore', 'true');
    var card = h('div', 'dl-card');
    wrap.appendChild(card);
    if (!full) wrap.addEventListener('click', function(e) { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
    return card;
  }

  // PC·태블릿: 다운로드 버튼 → 팝업(QR + [이미지 다운로드])
  function open() {
    var ctx = context();
    if (!ctx) return;
    var card = shell(false);
    var x = h('button', 'dl-close', '×');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', close);
    var qrBox = h('div', 'dl-qr', 'QR 만드는 중…');
    var button = h('button', 'dl-btn', '이미지 다운로드');
    button.type = 'button';
    var status = h('p', 'dl-status');
    card.appendChild(x);
    card.appendChild(h('h2', 'dl-title', titleOf(ctx)));
    card.appendChild(qrBox);
    card.appendChild(h('p', 'dl-hint', '휴대폰 카메라로 QR을 찍으면 휴대폰에 저장할 수 있습니다.'));
    var todo = plan(ctx);
    var more = todo.steps.length ? checkbox(card, todo.steps.length) : null;
    card.appendChild(button);
    card.appendChild(status);

    loadScript(QR_URL).then(function() {
      var qr = window.qrcode(0, 'M');
      qr.addData(linkFor(ctx));
      qr.make();
      var img = document.createElement('img');
      img.alt = titleOf(ctx) + ' QR코드';
      img.src = qr.createDataURL(8, 0);
      qrBox.textContent = '';
      qrBox.appendChild(img);
    }).catch(function() { qrBox.textContent = 'QR을 만들지 못했습니다'; });

    button.addEventListener('click', function() {
      button.disabled = true;
      button.textContent = '이미지 만드는 중…';
      status.textContent = '';
      var items = [todo.main].concat(more && more.checked ? todo.steps : []);
      makeAll(items, function(file, i) {
        saveBlob(file.blob, file.name);
        if (i + 1 < items.length) {
          button.textContent = '이미지 만드는 중… ' + (i + 2) + '/' + items.length;
          return new Promise(function(r) { setTimeout(r, 400); }); // 연달아 저장하면 브라우저가 막는다
        }
      })
        .catch(function(err) {
          if (window.console) console.error('[curriculum-download]', err);
          status.textContent = '이미지를 만들지 못했습니다. 잠시 후 다시 눌러주세요.';
        })
        .then(function() { button.disabled = false; button.textContent = '이미지 다운로드'; });
    });
  }

  // 휴대폰: QR 주소(…&save=1)로 들어오면 그 화면이 열리기를 기다렸다가 이미지를 만들어 저장 화면을 보여 준다
  function autoSave() {
    var q = new URLSearchParams(location.search);
    if (q.get('save') !== '1' || (!isRoadmap && !isFull && !isVacation)) return;
    var want = isFull ? 'instructor' : q.get('subject') ? 'subject' : q.get('dept') ? 'dept' : 'roadmap';
    // 이미지 만드는 도구를 화면 자료와 함께 미리 받아 둔다(나중에 받으면 그만큼 늦어진다)
    var pre = document.createElement('link');
    pre.rel = 'preload';
    pre.as = 'script';
    pre.href = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    document.head.appendChild(pre);
    var card = shell(true);
    var message = h('h2', 'dl-title', '커리큘럼 이미지를 준비하는 중입니다…');
    card.appendChild(message);
    var leave = function(text) {
      message.textContent = text;
      var b = h('button', 'dl-btn', '화면으로 가기');
      b.type = 'button';
      b.addEventListener('click', close);
      card.appendChild(b);
    };
    var tries = 0;
    var timer = setInterval(function() {
      var ctx = context();
      if (ctx && ctx.kind === 'subject' && want === 'subject' && key(ctx.name) !== key(q.get('subject'))) {
        // 한 단계에 과목이 묶여 있으면 첫 과목이 열린다 → 주소의 과목 화면으로 넘긴다
        var at = [].findIndex.call(document.querySelectorAll('#sp-popup .sp-slide'), function(s) {
          return key(($('.sp-title', s) || {}).textContent) === key(q.get('subject'));
        });
        var dot = document.querySelectorAll('#sp-popup .sp-dot')[at];
        if (dot) { dot.click(); return; }
      }
      if (ctx && ctx.kind === want) {
        clearInterval(timer);
        setTimeout(function() { show(ctx); }, 200); // 그림·글꼴이 자리 잡을 틈
      } else if (++tries > 300) { // 30초
        clearInterval(timer);
        leave('커리큘럼을 열지 못했습니다.');
      }
    }, 100);

    function show(ctx) {
      var todo = plan(ctx);
      var files = [], stepFiles = [];
      todo.main.make().then(function(blob) {
        files.push({ name: todo.main.name, blob: blob });
        var picture = function(file, parent) {
          var img = h('img', 'dl-image');
          img.alt = file.name.replace(/\.png$/, '');
          img.src = URL.createObjectURL(file.blob);
          parent.appendChild(img);
        };
        var hint = h('p', 'dl-hint', '버튼이 안 되면 이미지를 길게 눌러 저장하세요.');
        hint.style.margin = '16px 0 0';
        var save = h('button', 'dl-btn', '이미지 저장');
        save.type = 'button';
        save.addEventListener('click', function() {
          var list = files.concat(more && more.checked ? stepFiles : []);
          var shared = null;
          try { shared = list.map(function(f) { return new File([f.blob], f.name, { type: 'image/png' }); }); } catch (e) {}
          if (shared && navigator.canShare && navigator.canShare({ files: shared })) {
            navigator.share({ files: shared }).catch(function() {});
          } else {
            list.forEach(function(f, i) { setTimeout(function() { saveBlob(f.blob, f.name); }, i * 400); });
          }
        });
        var back = h('button', 'dl-btn sub', '닫기');
        back.type = 'button';
        // 저장하러 들어온 화면이라 닫으면 홈페이지를 보여 주지 않는다: 창을 닫아 보고, 안 닫히면(브라우저가 막음) 빈 화면으로
        back.addEventListener('click', function() {
          window.close();
          setTimeout(function() { location.replace('about:blank'); }, 150);
        });
        message.textContent = titleOf(ctx);
        picture(files[0], card);
        var stepsBox = h('div');
        card.appendChild(stepsBox);
        var more = todo.steps.length ? checkbox(card, todo.steps.length) : null;
        var started = false;
        if (more) more.addEventListener('change', function() {
          stepsBox.style.display = more.checked ? '' : 'none';
          if (!more.checked || started) return;
          started = true; // 체크했을 때 한 번만 만든다
          save.disabled = true;
          var note = function(n) { save.textContent = '단계별 이미지 준비 중 ' + n + '/' + todo.steps.length; };
          note(1);
          makeAll(todo.steps, function(file, i) {
            stepFiles.push(file);
            picture(file, stepsBox);
            if (i + 1 < todo.steps.length) note(i + 2);
          }).catch(function(err) {
            if (window.console) console.error('[curriculum-download]', err);
            hint.textContent = '단계별 이미지를 다 만들지 못했습니다. 만들어진 것만 저장됩니다.';
          }).then(function() { save.disabled = false; save.textContent = '이미지 저장'; });
        });
        card.appendChild(save);
        card.appendChild(back);
        card.appendChild(hint);
      }).catch(function(err) {
        if (window.console) console.error('[curriculum-download]', err);
        leave('이미지를 만들지 못했습니다.');
      });
    }
  }

  // 받을 커리큘럼이 없으면 버튼을 끈다. 하단 메뉴가 버튼을 다시 그리기도 해서 매번 찾아 맞춘다.
  // ponytail: 0.5초마다 확인(화면 상태를 알려 주는 이벤트가 페이지마다 달라서). 느려지면 MutationObserver로.
  function syncButton() {
    var ok = !!context();
    [].forEach.call(document.querySelectorAll('#comsw-footer-menu .comsw-download-item'), function(b) {
      var label = ok ? '지금 보는 커리큘럼을 이미지로 받기' : '과목이나 학과를 선택하면 커리큘럼을 받을 수 있습니다';
      if (b.disabled === !ok && b.getAttribute('title') === label) return;
      b.disabled = !ok;
      b.setAttribute('title', label);
      b.setAttribute('aria-label', label);
    });
  }

  window.ComswDownload = { open: open, extract: extract, context: context, linkFor: linkFor, titleOf: titleOf, fileNameOf: fileNameOf };
  injectCSS();
  syncButton();
  setInterval(syncButton, 500);
  autoSave();
})();
