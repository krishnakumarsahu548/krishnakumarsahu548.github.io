/* Two parts: 1) the drawing surface and the network that reads it, 2) changing the plate as you scroll. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 1. The drawing surface ---------- */
  var COLS = 28, N = 28, STEPS = 48;
  var canvas = $('surface'), ctx = canvas.getContext('2d');
  var votes = $('votes'), said = $('said');
  var css = getComputedStyle(root);
  var PINK = css.getPropertyValue('--pink').trim(), GREEN = css.getPropertyValue('--green').trim();
  var rows = 28, cell = 20, ink = new Float32Array(COLS * rows), shown = new Float32Array(COLS * rows);
  var pointer = null, drawing = false, last = null, raf = 0, reveal = 1, spiking = false, touched = false, spikeTimer = 0, shownSample = 8;

  function bytes(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  var layers = window.NET.layers.map(function (l) {
    var q = new Int8Array(bytes(l.w).buffer), w = new Float32Array(q.length);
    for (var i = 0; i < q.length; i++) w[i] = q[i] * l.s;
    return { i: l.i, o: l.o, w: w, b: l.b };
  });

  function apply(l, x) {
    var y = new Float32Array(l.o);
    for (var o = 0, k = 0; o < l.o; o++) { var s = 0; for (var i = 0; i < l.i; i++, k++) s += l.w[k] * x[i]; y[o] = s; }
    return y;
  }
  /* Deep network: one pass, activations are numbers. */
  function deep(x) {
    layers.forEach(function (l, n) {
      x = apply(l, x);
      for (var i = 0; i < x.length; i++) { x[i] += l.b[i]; if (n < 2 && x[i] < 0) x[i] = 0; }
    });
    var m = Math.max.apply(null, x), sum = 0, p = Array.from(x, function (v) { v = Math.exp(v - m); sum += v; return v; });
    return p.map(function (v) { return v / sum; });
  }
  /* Spiking network: the same weights, but neurons only send all-or-nothing pulses over time. */
  function spike(x) {
    var lam = window.NET.scale, V = layers.map(function (l) { return new Float32Array(l.o); }), train = [];
    for (var t = 0; t < STEPS; t++) {
      var s = x;
      layers.forEach(function (l, n) {
        var y = apply(l, s), out = new Float32Array(l.o);
        for (var i = 0; i < l.o; i++) {
          V[n][i] += (y[i] * lam[n] + l.b[i]) / lam[n + 1];
          if (V[n][i] >= 1) { V[n][i] -= 1; out[i] = 1; }
        }
        s = out;
      });
      train.push(s);
    }
    var count = Array.from({ length: 10 }, function (_, d) { return train.reduce(function (a, s) { return a + s[d]; }, 0); });
    return { train: train, count: count, rank: count.map(function (c, d) { return c + 1e-3 * V[2][d]; }) };
  }

  /* Centre and scale the drawing the way the training digits were. */
  function normalise() {
    var x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, total = 0, x, y;
    for (y = 0; y < rows; y++) for (x = 0; x < COLS; x++) if (ink[y * COLS + x] > .12) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); total++;
    }
    if (total < 6) return null;
    var k = Math.max(x1 - x0 + 1, y1 - y0 + 1) / 20;
    var at = function (px, py) {
      var ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      var g = function (a, b) { return a < 0 || b < 0 || a >= COLS || b >= rows ? 0 : ink[b * COLS + a]; };
      return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
    };
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, out;
    for (var pass = 0; pass < 2; pass++) {
      out = new Float32Array(N * N); var sx = 0, sy = 0, m = 0;
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var v = 0;
        for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) v += at(cx + (x - 13.5 + a / 3) * k, cy + (y - 13.5 + b / 3) * k) / 9;
        out[y * N + x] = Math.min(1, v * 1.08); sx += v * x; sy += v * y; m += v;
      }
      cx += (sx / m - 13.5) * k; cy += (sy / m - 13.5) * k;
    }
    return out;
  }

  function drawVotes(bars, train, upto) {
    var w = votes.clientWidth, h = votes.clientHeight, c = w / 10, base = h - 24, top = base - 4, s = '';
    var best = bars ? bars.indexOf(Math.max.apply(null, bars)) : -1;
    for (var d = 0; d < 10; d++) {
      var x = d * c;
      if (train) {
        for (var t = 0; t < upto; t++) if (train[t][d]) s += '<rect x="' + (x + c * .12) + '" y="' + (base - (t + 1) * top / STEPS) + '" width="' + c * .76 + '" height="' + Math.max(1, top / STEPS * .62) + '" fill="' + (d === best ? 'var(--ink)' : 'var(--green)') + '"/>';
      } else if (bars) {
        var b = Math.max(1, bars[d] * top);
        s += '<rect x="' + (x + c * .12) + '" y="' + (base - b) + '" width="' + c * .76 + '" height="' + b + '" fill="' + (d === best ? 'var(--ink)' : 'var(--green)') + '"/>';
      }
      s += '<text x="' + (x + c / 2) + '" y="' + (h - 5) + '" text-anchor="middle" style="font-size:17px;font-weight:' + (d === best ? 800 : 400) + '">' + d + '</text>';
    }
    votes.innerHTML = '<rect x="0" y="' + base + '" width="' + w + '" height="2" fill="var(--ink)"/>' + s;
  }

  function named(d) { return (d === 8 ? 'an ' : 'a ') + d; }
  function read(final) {
    clearInterval(spikeTimer);
    var x = normalise();
    if (!x) { said.textContent = touched ? 'Keep going' : 'Draw a digit, 0 to 9'; drawVotes(null); return; }
    if (!spiking) {
      var p = deep(x), d = p.indexOf(Math.max.apply(null, p));
      said.textContent = p[d] < .6 ? 'Maybe ' + named(d) : 'I read ' + named(d);
      drawVotes(p);
    } else if (final) {
      var r = spike(x), w = r.rank.indexOf(Math.max.apply(null, r.rank)), t = 0;
      var done = function () { said.textContent = r.count[w] ? 'I read ' + named(w) : 'Too faint to fire'; drawVotes(r.rank, r.train, STEPS); };
      if (still.matches) return done();
      said.textContent = 'Counting spikes';
      spikeTimer = setInterval(function () { t += 1; if (t >= STEPS) { clearInterval(spikeTimer); done(); } else drawVotes(r.rank, r.train, t); }, 22);
    }
  }

  function paint() {
    raf = 0;
    var moving = false, W = COLS * cell, H = rows * cell, i, x, y, pinkT = [], greenT = [];
    if (reveal < 1) { reveal = Math.min(1, reveal + .022); moving = true; }
    for (y = 0; y < rows; y++) for (x = 0; x < COLS; x++) {
      i = y * COLS + x;
      var goal = (y / rows <= reveal * 1.05) ? ink[i] : 0;
      if (pointer) { var dx = x + .5 - pointer.x, dy = y + .5 - pointer.y; goal = Math.max(goal, .5 * Math.exp(-(dx * dx + dy * dy) / 7)); }
      var diff = goal - shown[i];
      if (Math.abs(diff) > .006 && !still.matches) { shown[i] += diff * (diff > 0 ? .45 : .13); moving = true; } else shown[i] = goal;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = PINK;
    for (y = 0; y < rows; y++) for (x = 0; x < COLS; x++) { var a = cell * (.2 + .76 * shown[y * COLS + x]); ctx.fillRect((x + .5) * cell - a / 2, y * cell, a, cell + .5); }
    ctx.fillStyle = GREEN;
    for (y = 0; y < rows; y++) for (x = 0; x < COLS; x++) { var b = cell * (.2 + .76 * shown[y * COLS + x]); ctx.fillRect(x * cell, (y + .5) * cell - b / 2, cell + .5, b); }
    if (moving) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(paint); }

  function size() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), r = Math.ceil(h / (w / COLS));
    if (r !== rows) {
      var old = ink, off = Math.round((r - rows) / 2), next = new Float32Array(COLS * r);
      for (var y = 0; y < rows; y++) if (y + off >= 0 && y + off < r) next.set(old.subarray(y * COLS, y * COLS + COLS), (y + off) * COLS);
      rows = r; ink = next; shown = new Float32Array(COLS * r);
    }
    canvas.width = w * dpr; canvas.height = h * dpr; cell = w / COLS;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!touched && shownSample !== null) place(shownSample);
    paint(); read(true);
  }

  function clear() { ink.fill(0); }
  /* Put a sample in the middle of the grid, made smaller if the screen is short. */
  function place(d) {
    var px = bytes(window.NET.samples[d]), k = Math.min(1, (rows - 2) / 21);
    for (var y = 0; y < rows; y++) for (var x = 0; x < COLS; x++) {
      var sx = (x + .5 - COLS / 2) / k + 13.5, sy = (y + .5 - rows / 2) / k + 13.5, ix = Math.floor(sx), iy = Math.floor(sy), v = 0;
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) {
        var gx = ix + a, gy = iy + b;
        if (gx >= 0 && gy >= 0 && gx < N && gy < N) v += px[gy * N + gx] / 255 * (a ? sx - ix : 1 - sx + ix) * (b ? sy - iy : 1 - sy + iy);
      }
      ink[y * COLS + x] = v;
    }
  }
  function sample(d) {
    touched = false; shownSample = d; reveal = still.matches ? 1 : 0;
    place(d); wake(); read(true);
  }
  function where(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / cell, y: (e.clientY - r.top) / cell }; }
  function dab(p) {
    for (var y = Math.floor(p.y - 3); y <= p.y + 3; y++) for (var x = Math.floor(p.x - 3); x <= p.x + 3; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= rows) continue;
      var d = Math.hypot(x + .5 - p.x, y + .5 - p.y), v = Math.max(0, Math.min(1, 1.9 - d));
      ink[y * COLS + x] = Math.max(ink[y * COLS + x], v);
    }
  }
  function stroke(p) {
    var from = last || p, n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) * 2));
    for (var i = 1; i <= n; i++) dab({ x: from.x + (p.x - from.x) * i / n, y: from.y + (p.y - from.y) * i / n });
    last = p;
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    if (!touched) { clear(); touched = true; }
    reveal = 1; drawing = true; last = null; canvas.setPointerCapture(e.pointerId);
    pointer = where(e); stroke(pointer); wake(); read(false);
  });
  canvas.addEventListener('pointermove', function (e) {
    pointer = where(e);
    if (drawing) { (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(function (c) { stroke(where(c)); }); read(false); }
    wake();
  });
  function lift() { if (drawing) { drawing = false; read(true); } }
  canvas.addEventListener('pointerup', function (e) { lift(); if (e.pointerType !== 'mouse') pointer = null; wake(); });
  canvas.addEventListener('pointercancel', function () { lift(); pointer = null; wake(); });
  canvas.addEventListener('pointerleave', function () { if (!drawing) { pointer = null; wake(); } });

  $('clear').addEventListener('click', function () { touched = true; clear(); wake(); said.textContent = 'Draw a digit, 0 to 9'; clearInterval(spikeTimer); drawVotes(null); });
  function mode(s) { spiking = s; $('deep').setAttribute('aria-pressed', !s); $('spiking').setAttribute('aria-pressed', s); read(true); }
  $('deep').addEventListener('click', function () { mode(false); });
  $('spiking').addEventListener('click', function () { mode(true); });
  Array.prototype.forEach.call(document.querySelectorAll('.samples button'), function (b, d) {
    b.addEventListener('click', function () { sample(d); });
  });

  /* ---------- 2. The still half changes with the text ---------- */
  root.classList.add('js');
  var sections = Array.prototype.slice.call(document.querySelectorAll('main > section'));
  var plates = sections.map(function (s) { return s.querySelector('.plate'); }), current = -1;
  function pick() {
    var line = window.innerHeight * .55, n = 0;
    sections.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) n = i; });
    if (n === current) return;
    current = n;
    plates.forEach(function (p, i) { p.classList.toggle('on', i === n); p.classList.toggle('past', i < n); });
  }
  window.addEventListener('scroll', pick, { passive: true });
  window.addEventListener('resize', function () { pick(); size(); });
  pick(); size(); sample(8);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
})();
