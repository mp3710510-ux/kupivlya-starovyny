// Мобильное меню
(function () {
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('main-nav');
  if (!burger || !nav) return;
  function close() {
    nav.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
  }
  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  // переход по якорю на этой же странице: меню закрываем
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      close();
      burger.focus();
    }
  });
})();
