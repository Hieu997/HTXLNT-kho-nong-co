// Ô kiểm tra ở mục "Kiểm tra tại tủ": lưu trạng thái trên trình duyệt này.
(function () {
  var KEY = 'htxlnt-man-hmi-kiem-tra';
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { st = {}; }
  document.querySelectorAll('li.chk input').forEach(function (cb) {
    var k = cb.dataset.k;
    cb.checked = !!st[k];
    cb.closest('li').classList.toggle('ok', cb.checked);
    cb.addEventListener('change', function () {
      st[k] = cb.checked;
      cb.closest('li').classList.toggle('ok', cb.checked);
      try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    });
  });
})();
