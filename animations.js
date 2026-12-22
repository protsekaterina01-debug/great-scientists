/* =========================================================================
   SCROLL-REVEAL АНИМАЦИИ
   Плавное появление блоков и карточек при прокрутке
   ========================================================================= */
(function() {
  'use strict';

  // Уважаем настройку системы — если пользователь отключил анимации, не мешаем
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  // ---------- CSS ----------
  const style = document.createElement('style');
  style.id = 'vu-reveal-styles';
  style.textContent = `
    /* Отдельный блок */
    .vu-reveal {
      opacity: 0;
      transform: translateY(28px);
      transition: opacity 0.75s cubic-bezier(0.16, 1, 0.3, 1),
                  transform 0.75s cubic-bezier(0.16, 1, 0.3, 1);
      will-change: opacity, transform;
    }
    .vu-reveal.vu-revealed {
      opacity: 1;
      transform: translateY(0);
    }

    /* Сетка карточек — со сдвижкой по очереди */
    .vu-stagger > * {
      opacity: 0;
      transform: translateY(20px);
      transition: opacity 0.65s cubic-bezier(0.16, 1, 0.3, 1),
                  transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vu-stagger.vu-revealed > * {
      opacity: 1;
      transform: translateY(0);
    }
    .vu-stagger.vu-revealed > *:nth-child(1)  { transition-delay: 0.04s; }
    .vu-stagger.vu-revealed > *:nth-child(2)  { transition-delay: 0.08s; }
    .vu-stagger.vu-revealed > *:nth-child(3)  { transition-delay: 0.12s; }
    .vu-stagger.vu-revealed > *:nth-child(4)  { transition-delay: 0.16s; }
    .vu-stagger.vu-revealed > *:nth-child(5)  { transition-delay: 0.20s; }
    .vu-stagger.vu-revealed > *:nth-child(6)  { transition-delay: 0.24s; }
    .vu-stagger.vu-revealed > *:nth-child(7)  { transition-delay: 0.28s; }
    .vu-stagger.vu-revealed > *:nth-child(8)  { transition-delay: 0.32s; }
    .vu-stagger.vu-revealed > *:nth-child(9)  { transition-delay: 0.36s; }
    .vu-stagger.vu-revealed > *:nth-child(n+10) { transition-delay: 0.40s; }
  `;
  document.head.appendChild(style);

  // ---------- Наблюдатель ----------
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('vu-revealed');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -50px 0px'
  });

  // ---------- Что анимируем ----------
  // Небольшие сетки (карточки выезжают по очереди)
  const staggerSelectors = [
    '#featuredScientistsGrid',   // 6 карточек на главной
    '#directionsGrid',           // 8 карточек
    '#labExperimentsGrid'        // 21 карточка лаборатории
  ];

  // Большие блоки (появляются целиком, fade-in)
  // ВАЖНО: #scientistsGrid тут НЕТ — карточки рендерятся из script.js,
  // и если сетка окажется пустой в момент observe(), она останется невидимой.
  const blockSelectors = [
    '.tm-shell',
    '#quiz .surface-card',
    '#about .surface-card',
    '#scientistOfDay .sotd-card',
    '#labView > .surface-card',
    '.pt-shell'
  ];

  function applyReveal() {
    // Сетки — со сдвижкой карточек по очереди
    staggerSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(grid => {
        if (!grid.classList.contains('vu-stagger')) {
          grid.classList.add('vu-stagger');
          observer.observe(grid);
        }
      });
    });

    // Блоки — fade-in целиком
    blockSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (!el.classList.contains('vu-reveal')) {
          el.classList.add('vu-reveal');
          observer.observe(el);
        }
      });
    });
  }

  // ---------- Страховка ----------
  // Если через 1.2 сек после загрузки какой-то .vu-reveal / .vu-stagger
  // остался без .vu-revealed, но при этом реально виден на экране —
  // принудительно показываем его. Защита от «залипших» скрытых блоков.
  function safetyCheck() {
    const all = document.querySelectorAll('.vu-reveal, .vu-stagger');
    all.forEach(el => {
      if (el.classList.contains('vu-revealed')) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      // Элемент пересекает viewport — значит должен быть виден
      if (rect.top < vh && rect.bottom > 0 && rect.height > 0) {
        el.classList.add('vu-revealed');
        observer.unobserve(el);
      }
    });
  }

  function init() {
    applyReveal();

    // На случай если контент добавляется позже (каталог учёных, лаборатория и т. д.)
    if ('MutationObserver' in window) {
      const mo = new MutationObserver(() => {
        applyReveal();
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    // Страховка — сработает через 1.2 сек после загрузки
    setTimeout(safetyCheck, 1200);
    // И ещё раз через 3 сек — на случай очень долгой загрузки данных
    setTimeout(safetyCheck, 3000);

    // Страховка при прокрутке (throttled)
    let scrollTimer = null;
    window.addEventListener('scroll', () => {
      if (scrollTimer) return;
      scrollTimer = setTimeout(() => {
        safetyCheck();
        scrollTimer = null;
      }, 400);
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

document.addEventListener("DOMContentLoaded", () => {
    // Создаем контейнер и добавляем его на страницу
    const container = document.createElement("div");
    container.className = "bg-bubbles";
    document.body.prepend(container);

    const bubbleCount = 18; // Количество шариков (можешь поменять)

    for (let i = 0; i < bubbleCount; i++) {
        const bubble = document.createElement("div");
        bubble.className = "bubble";

        // Случайный размер от 30px до 120px
        const size = Math.random() * 90 + 30;
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;

        // Случайная позиция по ширине экрана
        bubble.style.left = `${Math.random() * 100}%`;

        // Случайная скорость всплытия (от 12 до 25 секунд)
        const duration = Math.random() * 13 + 12;
        bubble.style.animationDuration = `${duration}s`;

        // Отрицательная задержка, чтобы шарики были на экране сразу при загрузке
        const delay = Math.random() * -25;
        bubble.style.animationDelay = `${delay}s`;

        container.appendChild(bubble);
    }
});