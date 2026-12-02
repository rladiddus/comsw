(function () {
  var wrapper = document.getElementById('lightbox-media-wrapper');
  if (!wrapper) return;
  // 확대 버튼은 이미지 크기와 상관없이 화면 아래 가운데(하단 메뉴 바로 위)에 둔다 → 이미지 상자가 아니라 큰 보기 화면에 붙인다
  var overlay = document.getElementById('lightbox-overlay') || wrapper.parentNode;

  var style = document.createElement('style');
  style.textContent =
    '.lightbox-media-wrapper.image-viewer{width:auto;height:auto;max-width:45vw;max-height:80vh;aspect-ratio:auto;background:none;overflow:visible;box-shadow:none;z-index:4;touch-action:none}' +
    '.lightbox-media-wrapper.image-viewer img{display:block;width:auto;height:auto;max-width:45vw;max-height:80vh;object-fit:contain;border-radius:8px;box-shadow:0 20px 60px rgba(0,0,0,.5);transform-origin:center;user-select:none;-webkit-user-drag:none;touch-action:none;cursor:zoom-in}' +
    '.lightbox-media-wrapper.image-viewer.zoomed img{cursor:grab}' +
    '.lightbox-media-wrapper.image-viewer.dragging img{cursor:grabbing}' +
    '.curriculum-image-zoom{position:absolute;left:50%;bottom:calc(4vh + 64px);transform:translateX(-50%);z-index:5;display:flex;gap:6px}' +
    '.curriculum-image-zoom button{border:0;border-radius:5px;padding:7px 10px;background:rgba(25,25,25,.8);color:#fff;font:600 14px sans-serif;cursor:pointer}';
  document.head.appendChild(style);

  var scale = 1, x = 0, y = 0, pointers = new Map(), pinch = null, drag = null;
  var image = function () { return wrapper.querySelector('img'); };
  function apply() {
    var img = image();
    if (!img) return;
    img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    wrapper.classList.toggle('zoomed', scale > 1);
  }
  function reset() { scale = 1; x = 0; y = 0; pointers.clear(); pinch = null; drag = null; wrapper.classList.remove('dragging'); apply(); }
  function zoom(factor, clientX, clientY) {
    var next = Math.max(1, Math.min(8, scale * factor));
    if (next === scale) return;
    var rect = wrapper.getBoundingClientRect();
    var cx = (clientX == null ? rect.left + rect.width / 2 : clientX) - rect.left - rect.width / 2;
    var cy = (clientY == null ? rect.top + rect.height / 2 : clientY) - rect.top - rect.height / 2;
    x = cx - (cx - x) * next / scale;
    y = cy - (cy - y) * next / scale;
    scale = next;
    if (scale === 1) { x = 0; y = 0; }
    apply();
  }
  function pair() {
    var p = Array.from(pointers.values());
    return { distance: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1,
      x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
  }
  function sync() {
    var img = image();
    wrapper.classList.toggle('image-viewer', !!img);
    overlay.querySelectorAll('.curriculum-image-zoom').forEach(function (bar) { bar.remove(); });
    reset();
    if (!img) return;
    img.draggable = false;
    var bar = document.createElement('div');
    bar.className = 'curriculum-image-zoom';
    [['−', '축소', function () { zoom(.8); }], ['＋', '확대', function () { zoom(1.25); }],
      ['원래대로', '원래 크기', reset]].forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button'; button.textContent = item[0]; button.title = item[1];
      button.addEventListener('click', function (event) { event.stopPropagation(); item[2](); });
      bar.appendChild(button);
    });
    overlay.appendChild(bar);
  }
  new MutationObserver(function (records) {
    if (records.some(function (record) { return Array.from(record.addedNodes).concat(Array.from(record.removedNodes))
      .some(function (node) { return node.nodeName === 'IMG' || node.nodeName === 'IFRAME' || node.className === 'no-img'; }); })) sync();
  }).observe(wrapper, { childList: true });
  sync();

  wrapper.addEventListener('wheel', function (event) {
    if (!image()) return;
    event.preventDefault();
    zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX, event.clientY);
  }, { passive: false });
  wrapper.addEventListener('dblclick', function (event) {
    if (!image() || event.target.closest('button')) return;
    if (scale > 1) reset(); else zoom(2, event.clientX, event.clientY);
  });
  wrapper.addEventListener('pointerdown', function (event) {
    if (!image() || event.target.closest('button')) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (wrapper.setPointerCapture) wrapper.setPointerCapture(event.pointerId);
    if (pointers.size === 2) { pinch = pair(); drag = null; wrapper.classList.remove('dragging'); event.preventDefault(); }
    else if (pointers.size === 1 && scale > 1) {
      drag = { x: event.clientX - x, y: event.clientY - y };
      wrapper.classList.add('dragging'); event.preventDefault();
    }
  });
  wrapper.addEventListener('pointermove', function (event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size === 2) {
      var now = pair();
      zoom(now.distance / pinch.distance, now.x, now.y);
      if (scale > 1) { x += now.x - pinch.x; y += now.y - pinch.y; apply(); }
      pinch = now;
    } else if (drag && pointers.size === 1) { x = event.clientX - drag.x; y = event.clientY - drag.y; apply(); }
  });
  function stop(event) {
    pointers.delete(event.pointerId); pinch = null;
    var remaining = Array.from(pointers.values())[0];
    drag = remaining && scale > 1 ? { x: remaining.x - x, y: remaining.y - y } : null;
    wrapper.classList.toggle('dragging', !!drag);
  }
  wrapper.addEventListener('pointerup', stop);
  wrapper.addEventListener('pointercancel', stop);
  document.addEventListener('keydown', function (event) {
    if (!document.getElementById('lightbox-overlay').classList.contains('visible') || !image()) return;
    if (event.key === '+' || event.key === '=') zoom(1.25);
    if (event.key === '-') zoom(.8);
    if (event.key === '0') reset();
  });
})();
