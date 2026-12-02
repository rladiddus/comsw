/*
 * 커리큘럼 이미지: 관리 화면에서 원본을 올리고 썸네일 영역을 '#crop=x,y,w,h'(원본 대비 0~1)로 주소 뒤에 남긴다.
 * - 썸네일 칸(.img-box, .img-box-mini, 학과 커리큘럼의 .onepage-img-box) 안의 이미지는 그 영역만 보이게 배치한다.
 * - 크게 보기(#lightbox-media-wrapper)는 원본 그대로이고, 확대·축소·끌어 옮기기·두 손가락 확대는 curriculum-image-viewer.js가 맡는다.
 * '#crop'이 없는 예전 이미지는 썸네일 그대로.
 */
(function () {
  var RE = /#crop=([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/;
  var THUMBS = '.img-box, .img-box-mini, .onepage-img-box';

  function cropThumb(img) {
    var m = (img.getAttribute('src') || '').match(RE);
    if (!m || img.dataset.cropped || img.closest('#lightbox-media-wrapper')) return;
    var box = img.closest(THUMBS);
    if (!box) return;
    var x = +m[1], y = +m[2], w = +m[3], h = +m[4];
    if (!(w > 0 && h > 0)) return;
    img.dataset.cropped = '1';
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var s = img.style;
    s.position = 'absolute';
    s.maxWidth = 'none';
    s.objectFit = 'fill';
    s.width = (100 / w) + '%';
    s.height = (100 / h) + '%';
    s.left = (-100 * x / w) + '%';
    s.top = (-100 * y / h) + '%';
    // 마우스를 올리면 커지는 효과의 중심을 썸네일 가운데로
    s.transformOrigin = ((x + w / 2) * 100) + '% ' + ((y + h / 2) * 100) + '%';
  }

  function start() {
    document.querySelectorAll(THUMBS).forEach(function (box) {
      box.querySelectorAll('img').forEach(cropThumb);
    });
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        r.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (n.tagName === 'IMG') cropThumb(n);
          else n.querySelectorAll && n.querySelectorAll('img').forEach(cropThumb);
        });
        if (r.type === 'attributes' && r.target.tagName === 'IMG') {
          // 다른 이미지로 바뀌면 배치를 지우고 다시 계산
          if (r.target.dataset.cropped) {
            ['position', 'maxWidth', 'objectFit', 'width', 'height', 'left', 'top', 'transformOrigin'].forEach(function (k) { r.target.style[k] = ''; });
            delete r.target.dataset.cropped;
          }
          cropThumb(r.target);
        }
      });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
