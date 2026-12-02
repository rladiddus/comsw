import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const script = readFileSync(new URL('../../assets/js/curriculum-image-viewer.js', import.meta.url), 'utf8');
const root = new URL('../../', import.meta.url);

for (const page of ['Curriculum_full.html', 'Curriculum_full_tablet.html', 'Curriculum_onepage.html', 'Curriculum_onepage_tablet.html']) {
  test(`${page}: 원본 비율 이미지 뷰어를 불러온다`, () => {
    const html = readFileSync(new URL(page, root), 'utf8');
    assert.match(html, /curriculum-image-viewer\.js\?v=4/);
  });
}

test('큰 이미지: 잘림 없이 표시하고 확대·이동·핀치·초기화한다', async () => {
  const dom = new JSDOM('<div id="lightbox-overlay" class="visible"><div id="lightbox-media-wrapper"></div></div>', { runScripts: 'outside-only' });
  const { window } = dom;
  window.eval(script);
  const wrapper = window.document.getElementById('lightbox-media-wrapper');
  const overlay = window.document.getElementById('lightbox-overlay'); // 확대 버튼은 화면 아래 가운데(큰 보기 화면에 붙음)
  const img = window.document.createElement('img');
  wrapper.append(img);
  await Promise.resolve();
  assert.ok(wrapper.classList.contains('image-viewer'));
  assert.match(window.document.head.textContent, /object-fit:contain/);
  assert.match(window.document.head.textContent, /max-height:80vh/);
  assert.match(window.document.head.textContent, /image-viewer\{[^}]*overflow:visible/);

  const pointer = (type, id, x, y) => {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.defineProperty(event, 'pointerId', { value: id });
    img.dispatchEvent(event);
  };
  overlay.querySelector('[title="확대"]').click();
  assert.match(img.style.transform, /scale\(1\.25\)/);
  pointer('pointerdown', 1, 0, 0);
  pointer('pointermove', 1, 20, 15);
  pointer('pointerup', 1, 20, 15);
  assert.match(img.style.transform, /translate\(20px,15px\)/);
  overlay.querySelector('[title="원래 크기"]').click();
  pointer('pointerdown', 1, 0, 0);
  pointer('pointerdown', 2, 100, 0);
  pointer('pointermove', 2, 200, 0);
  assert.match(img.style.transform, /scale\(2\)/);
  pointer('pointermove', 2, 50, 0);
  assert.match(img.style.transform, /scale\(1\)/);
  pointer('pointerup', 2, 50, 0);
  pointer('pointerup', 1, 0, 0);

  wrapper.replaceChildren(window.document.createElement('iframe'));
  await Promise.resolve();
  assert.ok(!wrapper.classList.contains('image-viewer'));
  assert.equal(overlay.querySelector('.curriculum-image-zoom'), null);
  dom.window.close();
});
