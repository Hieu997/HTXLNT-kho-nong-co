/* Ô "Đã làm" ở từng bước: nhớ trên trình duyệt này để biết đang làm tới đâu. */
(function () {
  const KEY = 'htxlnt-phan-mem-da-lam';
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { done = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* trình duyệt chặn lưu: bỏ qua */ } };
  const boxes = document.querySelectorAll('input[data-step]');
  const paint = (cb) => cb.closest('.step').classList.toggle('ok', cb.checked);
  boxes.forEach((cb) => {
    cb.checked = !!done[cb.dataset.step];
    paint(cb);
    cb.addEventListener('change', () => { done[cb.dataset.step] = cb.checked; paint(cb); save(); });
  });
  const reset = document.getElementById('reset');
  if (reset) reset.addEventListener('click', () => { done = {}; boxes.forEach((cb) => { cb.checked = false; paint(cb); }); save(); });
})();
