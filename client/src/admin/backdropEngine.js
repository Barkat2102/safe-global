// Interactive background for the admin console: a drifting "network" of nodes, a soft glow that chases the cursor,
// a comet trail behind the pointer, links from nearby nodes to the pointer, and a ripple on every click.
// Plain canvas 2D, no libraries. Returns a stop() function.
const G = '61,214,245';   // cyan (accent)
const B = '139,108,240';  // violet (accent2)
const LINK = 120;         // node-to-node link distance (px)
const REACH = 190;        // cursor influence radius (px)
const TRAIL_MS = 520;
const PULSE_MS = 760;
// ONE knob for the whole effect: 1 = full strength, 0.3 = very subtle, 0 = invisible.
const OPACITY = 10;

export function startBackdrop(canvas, { still = false, fine = true } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0; let h = 0; let raf = 0; let last = 0; let stopped = false;
  const nodes = []; const trail = []; const pulses = [];
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: false };
  const glowA = { x: 0, y: 0 }; const glowB = { x: 0, y: 0 };

  const mk = () => ({
    x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
    r: Math.random() * 1.3 + 0.8, c: Math.random() < 0.3 ? B : G, ph: Math.random() * 6.28,
  });
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, Math.max(26, (w * h) / 24000)));
    while (nodes.length < n) nodes.push(mk());
    nodes.length = n;
    if (!glowA.x) { glowA.x = glowB.x = w * 0.6; glowA.y = glowB.y = h * 0.35; }
    if (still) frame(16.67, performance.now());
  };

  const glow = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  function frame(dt, now) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = OPACITY;
    // pointer smoothing; with no pointer (touch / idle) the glow wanders on its own slow path
    const t = now / 1000;
    if (mouse.on && fine) { mouse.x += (mouse.tx - mouse.x) * 0.22; mouse.y += (mouse.ty - mouse.y) * 0.22; }
    const aim = mouse.on && fine ? mouse : { x: w * (0.5 + 0.32 * Math.sin(t * 0.17)), y: h * (0.4 + 0.28 * Math.cos(t * 0.13)) };
    glowA.x += (aim.x - glowA.x) * 0.06 * dt; glowA.y += (aim.y - glowA.y) * 0.06 * dt;   // fast follower
    glowB.x += (aim.x - glowB.x) * 0.022 * dt; glowB.y += (aim.y - glowB.y) * 0.022 * dt; // lazy follower
    ctx.globalCompositeOperation = 'lighter';
    glow(glowB.x, glowB.y, 340, B, 0.06);
    glow(glowA.x, glowA.y, 250, G, 0.08);

    // nodes
    for (const n of nodes) {
      if (!still) {
        if (mouse.on && fine) {
          const dx = mouse.x - n.x; const dy = mouse.y - n.y; const d = Math.hypot(dx, dy);
          if (d < REACH && d > 1) {
            const pull = d > 70 ? (1 - d / REACH) * 0.01 : -(1 - d / 70) * 0.03; // pull in gently, keep a gap around the cursor
            const f = pull * dt; n.vx += (dx / d) * f; n.vy += (dy / d) * f;
          }
        }
        n.vx *= 0.995; n.vy *= 0.995;
        const sp = Math.hypot(n.vx, n.vy); if (sp > 0.7) { n.vx = (n.vx / sp) * 0.7; n.vy = (n.vy / sp) * 0.7; }
        n.x += n.vx * dt; n.y += n.vy * dt;
        if (n.x < -10) n.x = w + 10; else if (n.x > w + 10) n.x = -10;
        if (n.y < -10) n.y = h + 10; else if (n.y > h + 10) n.y = -10;
      }
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]; const dx = a.x - b.x; const dy = a.y - b.y;
        if (dx > LINK || dx < -LINK || dy > LINK || dy < -LINK) continue;
        const d = Math.hypot(dx, dy); if (d > LINK) continue;
        ctx.strokeStyle = `rgba(${G},${(1 - d / LINK) * 0.2})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      if (mouse.on && fine) {
        const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (d < REACH) { ctx.strokeStyle = `rgba(${B},${(1 - d / REACH) * 0.4})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
      }
    }
    for (const n of nodes) {
      const near = mouse.on && fine ? Math.max(0, 1 - Math.hypot(n.x - mouse.x, n.y - mouse.y) / REACH) : 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.6 + n.ph);
      ctx.fillStyle = `rgba(${n.c},${0.3 + 0.2 * pulse + near * 0.25})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + near * 0.8, 0, 6.2832); ctx.fill();
    }

    // comet trail
    while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i]; const q = trail[i - 1]; const k = 1 - (now - p.t) / TRAIL_MS;
      ctx.strokeStyle = `rgba(${G},${k * 0.4})`; ctx.lineWidth = 0.5 + k * 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    if (mouse.on && fine) glow(mouse.x, mouse.y, 22, G, 0.22);

    // click ripples
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i]; const k = (now - p.t) / PULSE_MS;
      if (k >= 1) { pulses.splice(i, 1); continue; }
      ctx.lineWidth = 2 * (1 - k); ctx.strokeStyle = `rgba(${B},${(1 - k) * 0.6})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8 + k * 150, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = `rgba(${G},${(1 - k) * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, 4 + k * 90, 0, 6.2832); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  const loop = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) { last = 0; return; }
    const dt = last ? Math.min(3, (now - last) / 16.67) : 1; last = now;
    frame(dt, now);
  };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    mouse.tx = e.clientX; mouse.ty = e.clientY;
    if (!mouse.on) { mouse.x = mouse.tx; mouse.y = mouse.ty; mouse.on = true; }
    trail.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (trail.length > 60) trail.shift();
  };
  const onLeave = () => { mouse.on = false; };
  const onDown = (e) => { if (pulses.length < 6) pulses.push({ x: e.clientX, y: e.clientY, t: performance.now() }); };

  resize();
  window.addEventListener('resize', resize);
  if (!still) {
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    raf = requestAnimationFrame(loop);
  }
  return () => {
    stopped = true; cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown); document.documentElement.removeEventListener('pointerleave', onLeave);
  };
}