(() => {
  const sky = document.getElementById("sky");
  const ctx = sky.getContext("2d");
  const scenes = {
    intro: document.getElementById("intro"),
    cast: document.getElementById("cast"),
    milos: document.getElementById("milos"),
    milica: document.getElementById("milica"),
    finale: document.getElementById("finale"),
  };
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
      const sp = Math.random() * 4.2 + 0.6;
      particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 0.4,
        life: 1,
        decay: Math.random() * 0.012 + 0.008,
        r: Math.random() * 2.4 + 0.6,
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

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#070b1c");
    g.addColorStop(0.55, "#050814");
    g.addColorStop(1, "#03040c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      s.tw += s.s;
      const a = 0.25 + Math.abs(Math.sin(s.tw)) * 0.75;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.r > 1 ? "#fff6dc" : "#d7e4ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.015;
      p.vx *= 0.992;
      p.life -= p.decay;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.max(0, p.life) * 0.35;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (mode === "finale" || mode === "patron") {
      ensureSnow();
      for (const f of snow) {
        f.y += f.vy;
        f.x += f.vx + Math.sin((t / 700) + f.y * 0.01) * 0.25;
        if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
        if (f.x > W + 8) f.x = -8;
        if (f.x < -8) f.x = W + 8;
        if (f.kind === "star") drawStar(f.x, f.y, f.r * 2.4, "#ffe7a8", f.a);
        else {
          ctx.globalAlpha = f.a;
          ctx.fillStyle = "#eef4ff";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    raf = requestAnimationFrame(frame);
  }

  function show(name) {
    document.body.dataset.stage = name;
    for (const [k, el] of Object.entries(scenes)) {
      const on = k === name;
      el.classList.toggle("is-on", on);
      el.setAttribute("aria-hidden", on ? "false" : "true");
    }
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
    scenes.cast.classList.remove("spell-on");
    flash.classList.remove("pop");
    show("intro");

    later(1800, () => {
      show("cast");
      if (soundOn) chimeCast();
      const trail = setInterval(() => {
        if (document.body.dataset.stage !== "cast") { clearInterval(trail); return; }
        const p = wandTip();
        spawnBurst(p.x, p.y, 3, ["#fff4cc", "#ffd27a", "#ff8a6a", "#f4f7ff"]);
      }, 70);
      timers.push(trail);
    });

    later(3900, () => {
      scenes.cast.classList.add("spell-on");
      flash.classList.remove("pop");
      void flash.offsetWidth;
      flash.classList.add("pop");
      const p = wandTip();
      spawnBurst(W * 0.55, H * 0.42, 90, ["#fff8e6", "#ffd27a", "#ff5a4a", "#ffe08a", "#dce8ff"]);
      spawnBurst(p.x, p.y, 40, ["#fff4cc", "#ffb347", "#ff6b5a"]);
    });

    later(6200, () => {
      mode = "patron";
      show("milos");
      spawnBurst(W * 0.5, H * 0.48, 50, ["#ff4d4d", "#ffb347", "#ffd27a", "#ff2a2a"]);
      if (soundOn) chimePatron("milos");
    });

    later(9600, () => {
      mode = "patron";
      show("milica");
      spawnBurst(W * 0.5, H * 0.48, 50, ["#e8f0ff", "#9ec0ff", "#ffffff", "#c9d7ff"]);
      if (soundOn) chimePatron("milica");
    });

    later(13000, () => {
      mode = "finale";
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
