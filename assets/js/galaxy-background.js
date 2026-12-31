/* VEX7 Labs — scroll-aware starfield. Stars are distributed through the full document,
   so new constellations enter the viewport as visitors scroll. */
(() => {
  const canvas = document.getElementById('galaxy-background');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = 0, height = 0, dpr = 1, stars = [], raf = 0;
  let scrollY = window.scrollY || 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function buildField() {
    const docHeight = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    const random = seededRandom(724731);
    const count = Math.min(width < 760 ? 650 : 1400, Math.max(320, Math.round((width * docHeight) / 1500)));
    stars = Array.from({ length: count }, (_, index) => ({
      x: random() * width,
      y: random() * docHeight,
      r: random() < 0.08 ? 1.25 + random() * 1.1 : 0.35 + random() * 0.8,
      a: 0.18 + random() * 0.62,
      phase: random() * Math.PI * 2,
      speed: 0.35 + random() * 0.9,
      green: random() < 0.13
    }));
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildField();
    draw();
  }

  function draw(time = 0) {
    ctx.clearRect(0, 0, width, height);
    const offset = scrollY;
    for (const star of stars) {
      let y = star.y - offset;
      if (y < -3 || y > height + 3) continue;
      const twinkle = reducedMotion ? 1 : 0.72 + Math.sin(time * 0.00045 * star.speed + star.phase) * 0.28;
      const alpha = star.a * twinkle;
      ctx.beginPath();
      ctx.fillStyle = star.green
        ? `rgba(132, 255, 190, ${alpha * 0.72})`
        : `rgba(220, 229, 240, ${alpha})`;
      ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
      if (star.r > 1.7) {
        ctx.strokeStyle = `rgba(205, 220, 235, ${alpha * 0.24})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(star.x - 3, y); ctx.lineTo(star.x + 3, y);
        ctx.moveTo(star.x, y - 3); ctx.lineTo(star.x, y + 3);
        ctx.stroke();
      }
    }
    if (!reducedMotion) raf = requestAnimationFrame(draw);
  }

  function onScroll() {
    scrollY = window.scrollY || 0;
    if (reducedMotion) draw();
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      const previous = stars.length;
      buildField();
      if (previous !== stars.length) draw();
    }).observe(document.body);
  }
  resize();
  if (!reducedMotion) raf = requestAnimationFrame(draw);
})();
