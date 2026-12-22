/* =========================================================================
   CURSOR GLOW — мягкое свечение, следующее за курсором
   ========================================================================= */
(function() {
  'use strict';

  // Отключаем на тач-устройствах (нет курсора) и при reduced-motion
  if (window.matchMedia && window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const SIZE = 480;       // диаметр свечения в px
  const LERP = 0.14;      // плавность (0.05 — очень плавно, 0.3 — почти мгновенно)

  // ---------- CSS ----------
  const style = document.createElement('style');
  style.id = 'vu-cursor-glow-styles';
  style.textContent = `
    #vuCursorGlow {
      position: fixed;
      top: 0;
      left: 0;
      width: ${SIZE}px;
      height: ${SIZE}px;
      margin-left: -${SIZE / 2}px;
      margin-top: -${SIZE / 2}px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 1;
      opacity: 0;
      transition: opacity 0.5s ease;
      will-change: transform;
      transform: translate3d(-2000px, -2000px, 0);
      background: radial-gradient(
        circle,
        rgba(99, 102, 241, 0.13) 0%,
        rgba(139, 92, 246, 0.09) 25%,
        rgba(56, 189, 248, 0.05) 45%,
        transparent 70%
      );
    }
    html.dark #vuCursorGlow {
      background: radial-gradient(
        circle,
        rgba(99, 102, 241, 0.20) 0%,
        rgba(139, 92, 246, 0.13) 25%,
        rgba(56, 189, 248, 0.07) 45%,
        transparent 70%
      );
    }
    #vuCursorGlow.active { opacity: 1; }
  `;
  document.head.appendChild(style);

  // ---------- Элемент ----------
  const glow = document.createElement('div');
  glow.id = 'vuCursorGlow';
  document.body.appendChild(glow);

  // ---------- Логика ----------
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let glowX = mouseX;
  let glowY = mouseY;
  let rafId = null;
  let hasMoved = false;

  function tick() {
    glowX += (mouseX - glowX) * LERP;
    glowY += (mouseY - glowY) * LERP;
    glow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0)`;

    // Если почти догнали — «щёлкнуть» и остановить цикл (экономия CPU)
    if (Math.abs(mouseX - glowX) < 0.5 && Math.abs(mouseY - glowY) < 0.5) {
      glowX = mouseX;
      glowY = mouseY;
      glow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0)`;
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function onMove(e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (!hasMoved) {
      hasMoved = true;
      glowX = mouseX;
      glowY = mouseY;
      glow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0)`;
      glow.classList.add('active');
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function onLeave() {
    glow.classList.remove('active');
  }

  function onEnter() {
    if (hasMoved) glow.classList.add('active');
  }

  window.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('mouseleave', onLeave);
  document.addEventListener('mouseenter', onEnter);
  window.addEventListener('blur', onLeave);
  window.addEventListener('focus', onEnter);

  // Пауза при переключении вкладки
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    } else if (hasMoved && !rafId) {
      rafId = requestAnimationFrame(tick);
    }
  });
})();