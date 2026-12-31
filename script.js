(() => {
  const sky = document.getElementById("sky");
  const ctx = sky.getContext("2d");
  const scenes = {
    intro: document.getElementById("intro"),
    cast: document.getElementById("cast"),
    tale: document.getElementById("tale"),
  };
  const frost = document.getElementById("frost");
  const fctx = frost.getContext("2d");
  const taleEye = document.getElementById("taleEye");
  const taleTitle = document.getElementById("taleTitle");
  const taleCaption = document.getElementById("taleCaption");
  let frostAmt = 0;
  let frostTarget = 0;
  let soulOn = false;
  let burstAt = 0;
  let spellWaveAt = 0;
  let burstWaveAt = 0;
  const flash = document.getElementById("flash");
  const soundBtn = document.getElementById("soundBtn");
  const soundLabel = document.getElementById("soundLabel");
  const replay = document.getElementById("replay");

  let W = 0, H = 0, dpr = 1;
  let stars = [];
  let particles = [];
  let snow = [];
  let mode = "calm";
  let timers = [];
  let raf = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    sky.width = Math.floor(W * dpr);
    sky.height = Math.floor(H * dpr);
    sky.style.width = W + "px";
    sky.style.height = H + "px";
    frost.width = Math.floor(W * dpr);
    frost.height = Math.floor(H * dpr);
    frost.style.width = W + "px";
    frost.style.height = H + "px";
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(220, Math.max(90, (W * H) / 7000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.3 + 0.2,
      a: Math.random(),
      s: Math.random() * 0.02 + 0.004,
      tw: Math.random() * Math.PI * 2,
    }));
  }

  function spawnBurst(x, y, n, palette) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = Math.random() * 2.6 + 0.3;
      particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 0.2,
        life: 1,
        decay: Math.random() * 0.016 + 0.01,
        r: Math.random() * 1.1 + 0.35,
        c: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  function ensureSnow() {
    if (snow.length) return;
    const n = W < 700 ? 46 : 80;
    snow = Array.from({ length: n }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 2.2 + 0.6,
      vy: Math.random() * 0.7 + 0.25,
      vx: Math.random() * 0.4 - 0.2,
      a: Math.random() * 0.6 + 0.25,
      kind: Math.random() > 0.72 ? "star" : "flake",
    }));
  }

  function drawStar(x, y, r, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.28, r * 0.28);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.28, r * 0.28);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  let castStarted = 0;
  let spellStarted = 0;
  let shock = 0;

  function bezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3;
  }

  function drawMistRibbon(t) {
    if (!castStarted) return;
    const age = (t - castStarted) / 1000;
    if (age < 0 || age > 5.2) return;
    const tip = wandTip();
    const fade = age < 0.25 ? age / 0.25 : age > 4.2 ? Math.max(0, 1 - (age - 4.2) / 1) : 1;
    const reach = Math.min(1, age / 1.15);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const layers = [
      { w: 46, a: 0.07, c: "170, 205, 255", twist: 1.0 },
      { w: 26, a: 0.12, c: "196, 222, 255", twist: 1.35 },
      { w: 12, a: 0.22, c: "226, 240, 255", twist: 1.7 },
      { w: 4.5, a: 0.55, c: "245, 250, 255", twist: 2.05 },
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const wob = Math.sin(t / 280 + li) * 28;
      const endX = tip.x + (W * 0.42) * reach;
      const endY = tip.y - (H * 0.28) * reach + wob * 0.3;
      const c1x = tip.x + W * 0.12 * reach;
      const c1y = tip.y - H * 0.16 * reach + Math.sin(t / 220 + li) * 36 * L.twist;
      const c2x = tip.x + W * 0.26 * reach;
      const c2y = tip.y - H * 0.05 * reach + Math.cos(t / 260 + li * 1.4) * 42 * L.twist;
      ctx.beginPath();
      const steps = 42;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * reach;
        const x = bezier(tip.x, c1x, c2x, endX, u);
        const y = bezier(tip.y, c1y, c2y, endY, u);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(" + L.c + "," + (L.a * fade) + ")";
      ctx.lineWidth = L.w;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(180, 214, 255, 0.8)";
      ctx.shadowBlur = 18;
      ctx.stroke();
    }
    // soft mist clouds along the stream
    for (let i = 0; i < 7; i++) {
      const u = ((i / 7) * reach + (t / 4000)) % Math.max(0.08, reach);
      const wob = Math.sin(t / 300 + i) * 18;
      const x = bezier(tip.x, tip.x + W * 0.12 * reach, tip.x + W * 0.26 * reach, tip.x + W * 0.42 * reach, u);
      const y = bezier(tip.y, tip.y - H * 0.16 * reach, tip.y - H * 0.05 * reach, tip.y - H * 0.28 * reach, u) + wob;
      const rad = 28 + i * 6;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(220, 236, 255," + (0.16 * fade) + ")");
      g.addColorStop(0.45, "rgba(150, 190, 255," + (0.07 * fade) + ")");
      g.addColorStop(1, "rgba(120, 170, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShock(t) {
    if (!shock) return;
    const age = (t - shock) / 1000;
    if (age > 1.6) return;
    const p = age / 1.6;
    const cx = W * 0.55;
    const cy = H * 0.40;
    const radius = 20 + p * Math.max(W, H) * 0.62;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(214, 232, 255," + (0.75 * (1 - p)) + ")";
    ctx.lineWidth = 10 * (1 - p) + 1.5;
    ctx.shadowColor = "rgba(170, 210, 255, 0.9)";
    ctx.shadowBlur = 28;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255," + (0.35 * (1 - p)) + ")";
    ctx.lineWidth = 2;
    ctx.stroke();
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    glow.addColorStop(0, "rgba(210, 230, 255," + (0.22 * (1 - p)) + ")");
    glow.addColorStop(1, "rgba(120, 170, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }


  function centerOf(sel, ax, ay) {
    const el = document.querySelector(sel);
    if (!el) return { x: W * ax, y: H * ay };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * ax, y: r.top + r.height * ay };
  }

  function fern(x, y, ang, len, depth, alpha) {
    if (depth <= 0 || len < 6) return;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    fctx.beginPath();
    fctx.moveTo(x, y);
    fctx.lineTo(x2, y2);
    fctx.strokeStyle = "rgba(232, 246, 255," + alpha + ")";
    fctx.lineWidth = Math.max(0.6, depth * 0.55);
    fctx.stroke();
    const branches = 3;
    for (let i = 1; i <= branches; i++) {
      const u = i / (branches + 1);
      const bx = x + (x2 - x) * u;
      const by = y + (y2 - y) * u;
      const bl = len * (0.42 - i * 0.04);
      fern(bx, by, ang - 0.72, bl, depth - 1, alpha * 0.82);
      fern(bx, by, ang + 0.72, bl, depth - 1, alpha * 0.82);
    }
    fern(x2, y2, ang + 0.08, len * 0.62, depth - 1, alpha * 0.9);
  }


  function wavyRing(c, cx, cy, radius, t, phase) {
    const steps = 110;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const wobble =
        Math.sin(ang * 4 + t / 380 + phase) * radius * 0.055 +
        Math.sin(ang * 7 - t / 290 + phase * 1.4) * radius * 0.032 +
        Math.sin(ang * 11 + t / 510 + phase) * radius * 0.016;
      const rr = Math.max(4, radius + wobble);
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  function drawOneWaveSet(t, started, origin, life) {
    if (!started) return;
    const age = (t - started) / 1000;
    if (age < 0 || age > life) return;
    const maxR = Math.max(W, H) * 0.78;
    const scale = Math.max(1, Math.min(W, H) / 520);
    fctx.save();
    fctx.globalCompositeOperation = "lighter";
    const rings = 6;
    for (let i = 0; i < rings; i++) {
      const delay = i * 0.16;
      const local = age - delay;
      if (local < 0) continue;
      const p = Math.min(1, local / (life - delay * 0.4));
      const ease = 1 - Math.pow(1 - p, 1.7);
      const radius = 16 + ease * maxR;
      const fadeIn = Math.min(1, local / 0.18);
      const fadeOut = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
      const alpha = fadeIn * fadeOut;
      if (alpha <= 0.01) continue;

      // luminous mist bloom behind the ripple
      const bloom = fctx.createRadialGradient(origin.x, origin.y, radius * 0.72, origin.x, origin.y, radius * 1.08);
      bloom.addColorStop(0, "rgba(150, 196, 255, 0)");
      bloom.addColorStop(0.72, "rgba(150, 196, 255," + (0.05 * alpha) + ")");
      bloom.addColorStop(0.9, "rgba(196, 222, 255," + (0.08 * alpha) + ")");
      bloom.addColorStop(1, "rgba(140, 186, 255, 0)");
      fctx.fillStyle = bloom;
      fctx.beginPath();
      fctx.arc(origin.x, origin.y, radius * 1.08, 0, Math.PI * 2);
      fctx.fill();

      fctx.shadowColor = "rgba(186, 220, 255, 0.95)";
      fctx.shadowBlur = 10;
      wavyRing(fctx, origin.x, origin.y, radius, t, i * 1.3);
      fctx.strokeStyle = "rgba(150, 196, 255," + (0.09 * alpha) + ")";
      fctx.lineWidth = (7 + (1 - p) * 4) * scale;
      fctx.stroke();

      fctx.shadowBlur = 8;
      wavyRing(fctx, origin.x, origin.y, radius, t, i * 1.3 + 0.4);
      fctx.strokeStyle = "rgba(206, 228, 255," + (0.30 * alpha) + ")";
      fctx.lineWidth = (2.2 + (1 - p) * 1.4) * scale;
      fctx.stroke();

      wavyRing(fctx, origin.x, origin.y, radius * 0.985, t, i * 1.3);
      fctx.strokeStyle = "rgba(244, 250, 255," + (0.26 * alpha) + ")";
      fctx.lineWidth = 1.6;
      fctx.stroke();

      // soft mist pearls riding the wave
      const pearls = W < 700 ? 10 : 16;
      for (let k = 0; k < pearls; k++) {
        const ang = (k / pearls) * Math.PI * 2 + i * 0.4 + t / 1800;
        const wobble = Math.sin(ang * 4 + t / 380 + i) * radius * 0.05;
        const rr = radius + wobble;
        const x = origin.x + Math.cos(ang) * rr;
        const y = origin.y + Math.sin(ang) * rr;
        const rad = 16 + (k % 3) * 7;
        const g = fctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, "rgba(214, 232, 255," + (0.10 * alpha) + ")");
        g.addColorStop(0.5, "rgba(164, 204, 255," + (0.08 * alpha) + ")");
        g.addColorStop(1, "rgba(130, 180, 255, 0)");
        fctx.fillStyle = g;
        fctx.beginPath();
        fctx.arc(x, y, rad, 0, Math.PI * 2);
        fctx.fill();
      }
    }

    const coreFade = age < 0.7 ? 1 - age / 0.9 : Math.max(0, 0.25 - (age - 0.7) * 0.15);
    if (coreFade > 0) {
      const core = fctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, 70);
      core.addColorStop(0, "rgba(255, 255, 255," + (0.55 * coreFade) + ")");
      core.addColorStop(0.4, "rgba(190, 220, 255," + (0.28 * coreFade) + ")");
      core.addColorStop(1, "rgba(140, 186, 255, 0)");
      fctx.fillStyle = core;
      fctx.beginPath();
      fctx.arc(origin.x, origin.y, 70, 0, Math.PI * 2);
      fctx.fill();
    }
    fctx.restore();
  }

  function drawPatronusWaves(t) {
    if (spellWaveAt) {
      drawOneWaveSet(t, spellWaveAt, wandTip(), 2.7);
      if ((t - spellWaveAt) / 1000 > 2.8) spellWaveAt = 0;
    }
    if (burstWaveAt) {
      const origin = centerOf(".milica-p", 0.72, 0.34);
      drawOneWaveSet(t, burstWaveAt, origin, 2.9);
      if ((t - burstWaveAt) / 1000 > 3.0) burstWaveAt = 0;
    }
  }

  function drawFrost(t) {
    frostAmt += (frostTarget - frostAmt) * 0.04;
    fctx.clearRect(0, 0, W, H);
    if (frostAmt < 0.01 && !burstAt) return;
    const a = Math.max(0, frostAmt);
    fctx.save();
    if (a > 0.01) {
      fctx.fillStyle = "rgba(120, 176, 230," + (0.10 * a) + ")";
      fctx.fillRect(0, 0, W, H);
      const edge = Math.min(W, H) * (0.10 + 0.22 * a);
      const bands = [
        fctx.createLinearGradient(0, 0, 0, edge),
        fctx.createLinearGradient(0, H, 0, H - edge),
        fctx.createLinearGradient(0, 0, edge, 0),
        fctx.createLinearGradient(W, 0, W - edge, 0),
      ];
      for (const grd of bands) {
        grd.addColorStop(0, "rgba(236, 248, 255," + (0.78 * a) + ")");
        grd.addColorStop(0.35, "rgba(186, 220, 255," + (0.34 * a) + ")");
        grd.addColorStop(1, "rgba(170, 210, 255, 0)");
        fctx.fillStyle = grd;
        fctx.fillRect(0, 0, W, H);
      }
      const spots = [];
      const n = W < 700 ? 7 : 10;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        spots.push([u * W, 0, Math.PI / 2]);
        spots.push([u * W, H, -Math.PI / 2]);
      }
      const m = W < 700 ? 5 : 6;
      for (let i = 0; i < m; i++) {
        const u = (i + 0.4) / m;
        spots.push([0, u * H, 0]);
        spots.push([W, u * H, Math.PI]);
      }
      fctx.lineCap = "round";
      spots.forEach((sp, i) => {
        const len = edge * (0.55 + (i % 3) * 0.12);
        fern(sp[0], sp[1], sp[2] + Math.sin(i) * 0.18, len, 3, 0.42 * a);
      });
      // small crystals
      for (let i = 0; i < 40; i++) {
        const side = i % 4;
        const u = ((i * 53) % 100) / 100;
        let x = u * W, y = u * H;
        if (side === 0) y = (i % 7) * 6;
        if (side === 1) y = H - (i % 7) * 6;
        if (side === 2) x = (i % 6) * 7;
        if (side === 3) x = W - (i % 6) * 7;
        fctx.fillStyle = "rgba(245, 252, 255," + (0.35 * a) + ")";
        fctx.beginPath();
        fctx.arc(x, y, 1.1 + (i % 3) * 0.4, 0, Math.PI * 2);
        fctx.fill();
      }
    }

    if (soulOn && a > 0.05) {
      const from = centerOf(".unicorn", 0.48, 0.46);
      const to = centerOf(".d3", 0.52, 0.38);
      fctx.save();
      fctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        fctx.beginPath();
        const steps = 36;
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const x = from.x + (to.x - from.x) * u + Math.sin(u * 9 + t / 160 + i * 0.8) * (14 + i * 4);
          const y = from.y + (to.y - from.y) * u + Math.cos(u * 7 + t / 200 + i) * (10 + i * 3);
          if (k === 0) fctx.moveTo(x, y); else fctx.lineTo(x, y);
        }
        fctx.strokeStyle = i % 2 ? "rgba(255, 150, 168," + (0.42) + ")" : "rgba(226, 240, 255, 0.55)";
        fctx.lineWidth = 5.5 - i * 0.45;
        fctx.shadowColor = "rgba(255, 190, 210, 0.8)";
        fctx.shadowBlur = 12;
        fctx.stroke();
      }
      const g = fctx.createRadialGradient(from.x, from.y, 0, from.x, from.y, 54);
      g.addColorStop(0, "rgba(255, 236, 240, 0.85)");
      g.addColorStop(0.35, "rgba(255, 110, 140, 0.4)");
      g.addColorStop(1, "rgba(180, 210, 255, 0)");
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(from.x, from.y, 54, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();
    }

    if (burstAt) {
      const age = (t - burstAt) / 1000;
      if (age < 1.8) {
        const p = age / 1.8;
        const cx = W * 0.5, cy = H * 0.46;
        const rad = 30 + p * Math.max(W, H) * 0.85;
        fctx.save();
        fctx.globalCompositeOperation = "lighter";
        const g = fctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
        g.addColorStop(0, "rgba(255,255,255," + (0.62 * (1 - p)) + ")");
        g.addColorStop(0.55, "rgba(170, 214, 255," + (0.32 * (1 - p)) + ")");
        g.addColorStop(1, "rgba(140, 190, 255, 0)");
        fctx.fillStyle = g;
        fctx.beginPath();
        fctx.arc(cx, cy, rad, 0, Math.PI * 2);
        fctx.fill();
        fctx.restore();
      } else {
        burstAt = 0;
      }
    }
    fctx.restore();
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);

    for (const s of stars) {
      s.tw += s.s;
      const a = 0.15 + Math.abs(Math.sin(s.tw)) * 0.45;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.r > 1 ? "#f4f8ff" : "#d5e6ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.min(s.r, 1.1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawMistRibbon(t);
    drawShock(t);
    drawFrost(t);
    drawPatronusWaves(t);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.004;
      p.vx *= 0.99;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      const a = Math.max(0, p.life);
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.c;
      ctx.lineWidth = Math.max(0.6, p.r * 0.45);
      ctx.beginPath();
      ctx.moveTo(p.x - p.r * 2.2, p.y);
      ctx.lineTo(p.x + p.r * 2.2, p.y);
      ctx.moveTo(p.x, p.y - p.r * 2.2);
      ctx.lineTo(p.x, p.y + p.r * 2.2);
      ctx.stroke();
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = "#f7fbff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, p.r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    if (mode === "finale" || mode === "together") {
      ensureSnow();
      for (const f of snow) {
        f.y += f.vy;
        f.x += f.vx + Math.sin((t / 700) + f.y * 0.01) * 0.25;
        if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
        if (f.x > W + 8) f.x = -8;
        if (f.x < -8) f.x = W + 8;
        if (f.kind === "star") drawStar(f.x, f.y, f.r * 1.8, "#e7f2ff", f.a * 0.8);
        else {
          ctx.globalAlpha = f.a * 0.75;
          ctx.fillStyle = "#eef6ff";
          ctx.beginPath();
          ctx.arc(f.x, f.y, Math.min(f.r, 1.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    raf = requestAnimationFrame(frame);
  }

  function show(name) {
    document.body.dataset.stage = name;
    const sceneName = (name === "together" || name === "attack" || name === "burst" || name === "finale") ? "tale" : name;
    for (const [k, el] of Object.entries(scenes)) {
      const on = k === sceneName;
      el.classList.toggle("is-on", on);
      el.setAttribute("aria-hidden", on ? "false" : "true");
    }
  }

  function setTale(eye, title, caption) {
    taleEye.textContent = eye;
    taleTitle.textContent = title;
    taleCaption.textContent = caption;
  }

  function later(ms, fn) {
    const id = setTimeout(fn, ms);
    timers.push(id);
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  // audio
  let audioCtx = null;
  let soundOn = false;
  let master = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      master = audioCtx.createGain();
      master.gain.value = 0.0001;
      master.connect(audioCtx.destination);
    }
    return audioCtx;
  }

  function setSound(on) {
    soundOn = on;
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    soundBtn.setAttribute("aria-label", on ? "Isključi zvuk" : "Uključi zvuk");
    soundLabel.textContent = on ? "Zvuk" : "Zvuk";
    if (master && audioCtx) {
      master.gain.cancelScheduledValues(audioCtx.currentTime);
      master.gain.setTargetAtTime(on ? 0.22 : 0.0001, audioCtx.currentTime, 0.05);
    }
  }

  function tone(freq, start, dur, type, gain) {
    if (!audioCtx || !soundOn) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(master);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  function whoosh(start) {
    if (!audioCtx || !soundOn) return;
    const len = Math.floor(audioCtx.sampleRate * 0.7);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(400, start);
    filter.frequency.exponentialRampToValueAtTime(1800, start + 0.45);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.5, start + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(start);
  }

  function chimeCast() {
    if (!audioCtx || !soundOn) return;
    const t = audioCtx.currentTime;
    whoosh(t);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + 0.18 + i * 0.09, 1.1, "sine", 0.18));
    tone(1568, t + 0.55, 1.4, "triangle", 0.08);
  }
  function chimePatron(kind) {
    if (!audioCtx || !soundOn) return;
    const t = audioCtx.currentTime;
    const notes = kind === "milos" ? [392, 523.25, 659.25] : [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => tone(f, t + i * 0.12, 1.3, "sine", 0.14));
  }
  function chimeFinale() {
    if (!audioCtx || !soundOn) return;
    const t = audioCtx.currentTime;
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => tone(f, t + i * 0.14, 1.6, "triangle", 0.12));
  }

  async function tryUnlock() {
    const ac = ensureAudio();
    if (!ac) return false;
    try { await ac.resume(); } catch (e) {}
    return ac.state === "running";
  }

  soundBtn.addEventListener("click", async () => {
    const ok = await tryUnlock();
    if (!soundOn) {
      setSound(true);
      if (ok) chimeCast();
    } else {
      setSound(false);
    }
  });

  function wandTip() {
    const rig = document.getElementById("wandRig");
    const svg = rig.querySelector(".handwand");
    const rect = svg.getBoundingClientRect();
    // tip is around x=490/520, y=167/340 of viewBox, but wand is rotated -28deg inside svg.
    // Approximate visually near upper-right of the rig.
    return {
      x: rect.left + rect.width * 0.80,
      y: rect.top + rect.height * 0.16,
    };
  }

  function run() {
    clearTimers();
    particles = [];
    snow = [];
    mode = "calm";
    frostTarget = 0;
    frostAmt = 0;
    soulOn = false;
    burstAt = 0;
    spellWaveAt = 0;
    burstWaveAt = 0;
    scenes.cast.classList.remove("spell-on");
    castStarted = 0;
    shock = 0;
    flash.classList.remove("pop");
    show("intro");

    later(1800, () => {
      show("cast");
      castStarted = performance.now();
      shock = 0;
      if (soundOn) chimeCast();
      const trail = setInterval(() => {
        if (document.body.dataset.stage !== "cast") { clearInterval(trail); return; }
        const p = wandTip();
        spawnBurst(p.x, p.y, 2, ["#f7fbff", "#d7e9ff", "#b9d4ff", "#ffffff"]);
      }, 90);
      timers.push(trail);
    });

    later(3900, () => {
      scenes.cast.classList.add("spell-on");
      flash.classList.remove("pop");
      void flash.offsetWidth;
      flash.classList.add("pop");
      const p = wandTip();
      spellStarted = performance.now();
      shock = spellStarted;
      spellWaveAt = spellStarted;
      spawnBurst(W * 0.55, H * 0.42, 46, ["#ffffff", "#e7f2ff", "#c5dcff", "#f4f8ff"]);
      spawnBurst(p.x, p.y, 22, ["#ffffff", "#d6e8ff", "#b7d4ff"]);
    });

    later(6200, () => {
      mode = "together";
      frostTarget = 0;
      soulOn = false;
      burstAt = 0;
      setTale("Expecto Patronum", "Milica i Miloš", "Zajedno, pod mesečinom.");
      show("together");
      spawnBurst(W * 0.5, H * 0.42, 28, ["#ffd0d4", "#e8f0ff", "#ffffff", "#d7e6ff"]);
      if (soundOn) chimePatron("milos");
    });

    later(9400, () => {
      mode = "attack";
      frostTarget = 1;
      soulOn = true;
      setTale("Dementori", "Miloš brani Milicu...", "Mraz se hvata po staklu.");
      show("attack");
    });

    later(12600, () => {
      mode = "burst";
      soulOn = false;
      frostTarget = 0;
      burstAt = performance.now();
      burstWaveAt = burstAt;
      setTale("Expecto Patronum!", "Expecto Patronum!", "Svetlost tera tamu.");
      show("burst");
      spawnBurst(W * 0.5, H * 0.42, 40, ["#ffffff", "#d6e8ff", "#b7d4ff", "#ffe8ea"]);
      if (soundOn) chimePatron("milica");
    });

    later(14600, () => {
      mode = "finale";
      frostTarget = 0;
      soulOn = false;
      setTale("Expecto Patronum", "Srećna Nova 2027. godina!", "");
      show("finale");
      if (soundOn) chimeFinale();
    });
  }

  replay.addEventListener("click", async () => {
    const ok = await tryUnlock();
    if (ok) setSound(true);
    run();
    if (ok && soundOn) chimeCast();
  });

  window.addEventListener("resize", resize);
  resize();
  raf = requestAnimationFrame(frame);
  run();

})();
