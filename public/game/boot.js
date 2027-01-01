// Остання лінія захисту: ловить помилки, що сталися до запуску React
// (не завантажився файл, старий браузер не зрозумів код).
(function () {
  function show(message, stack) {
    if (window.__appReady) return; // далі помилки показує сам застосунок
    var text = 'BaristaFlow 3D: помилка запуску\n' + message + '\n\n' + (stack || 'Стек недоступний') +
      '\n\nАдреса: ' + location.href + '\nБраузер: ' + navigator.userAgent;
    function draw() {
      var root = document.getElementById('root');
      if (!root) return;
      root.innerHTML = '<div id="boot-crash" role="alert"><h1>Гра не запустилася</h1><p>Точна причина:</p><pre></pre><button type="button">Скопіювати помилку</button></div>';
      root.querySelector('pre').textContent = text;
      var button = root.querySelector('button');
      button.onclick = function () {
        function select() {
          var range = document.createRange();
          range.selectNodeContents(root.querySelector('pre'));
          var selection = getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          button.textContent = document.execCommand('copy') ? 'Скопійовано' : 'Текст виділено, скопіюйте вручну';
        }
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { button.textContent = 'Скопійовано'; }, select);
        else select();
      };
    }
    if (document.getElementById('root')) draw();
    else document.addEventListener('DOMContentLoaded', draw);
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.src || t.href)) {
      if (t.tagName === 'SCRIPT') show('Не завантажився файл: ' + t.src);
      return;
    }
    show(e.message || 'Невідома помилка', e.error && e.error.stack);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    show(String((r && r.message) || r), r && r.stack);
  });
})();
