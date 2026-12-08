// Scribble-to-segment toy: paint a few strokes on a synthetic "tomogram slice"; every patch is then
// classified by its nearest painted neighbours in a small hand-made feature space.
// This illustrates the idea behind tomokin. The real tool uses foundation-model features.
(function () {
  "use strict";
  var root = document.getElementById("scribble-demo");
  if (!root) return;

  var N = 192; // image size
  var S = 2; // token stride
  var T = N / S; // tokens per side
  var K = 7;
  var CLASSES = [
    { name: "membrane", rgb: [230, 159, 0] },
    { name: "cell interior", rgb: [0, 114, 178] },
    { name: "outside", rgb: [0, 158, 115] },
  ];

  var canvas = root.querySelector("canvas");
  canvas.width = N;
  canvas.height = N;
  var ctx = canvas.getContext("2d");
  var status = root.querySelector("[data-o=status]");
  var chkPred = root.querySelector("[data-i=pred]");
  var current = 0;

  // ---------- synthetic slice ----------
  var seed = 7;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  function gauss() {
    return Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  }
  function blur(src, sigma) {
    var r = Math.ceil(3 * sigma),
      k = [],
      sum = 0,
      i,
      x,
      y;
    for (i = -r; i <= r; i++) {
      k.push(Math.exp((-0.5 * i * i) / (sigma * sigma)));
      sum += k[k.length - 1];
    }
    var tmp = new Float32Array(N * N),
      out = new Float32Array(N * N);
    for (y = 0; y < N; y++)
      for (x = 0; x < N; x++) {
        var a = 0;
        for (i = -r; i <= r; i++) a += k[i + r] * src[y * N + Math.min(N - 1, Math.max(0, x + i))];
        tmp[y * N + x] = a / sum;
      }
    for (y = 0; y < N; y++)
      for (x = 0; x < N; x++) {
        var b = 0;
        for (i = -r; i <= r; i++) b += k[i + r] * tmp[Math.min(N - 1, Math.max(0, y + i)) * N + x];
        out[y * N + x] = b / sum;
      }
    return out;
  }

  var cells = [
    { x: 70, y: 96, a: 62, b: 44, t: 0.5 },
    { x: 168, y: 150, a: 34, b: 30, t: 0 },
    { x: 160, y: 28, a: 20, b: 20, t: 0 },
  ];
  var img = new Float32Array(N * N);
  (function build() {
    var dots = [];
    for (var i = 0; i < 900; i++) dots.push([rnd() * N, rnd() * N]);
    var dens = new Float32Array(N * N);
    var inside = new Uint8Array(N * N);
    for (var y = 0; y < N; y++)
      for (var x = 0; x < N; x++) {
        var v = 0;
        for (var c = 0; c < cells.length; c++) {
          var o = cells[c];
          var dx = x - o.x,
            dy = y - o.y;
          var u = (dx * Math.cos(o.t) + dy * Math.sin(o.t)) / o.a;
          var w = (-dx * Math.sin(o.t) + dy * Math.cos(o.t)) / o.b;
          var rr = Math.sqrt(u * u + w * w);
          var d = (rr - 1) * Math.min(o.a, o.b); // approximate distance to the boundary, px
          v += 3.2 * Math.exp(-0.5 * (d / 1.5) * (d / 1.5));
          if (d < -3) inside[y * N + x] = 1;
        }
        dens[y * N + x] = v;
      }
    // ribosome-like dots, only inside cells
    for (var k = 0; k < dots.length; k++) {
      var px = Math.round(dots[k][0]),
        py = Math.round(dots[k][1]);
      if (px < 2 || py < 2 || px >= N - 2 || py >= N - 2 || !inside[py * N + px]) continue;
      for (var j = -2; j <= 2; j++)
        for (var q = -2; q <= 2; q++) dens[(py + j) * N + px + q] += 1.1 * Math.exp(-0.5 * (j * j + q * q) / 1.2);
    }
    var raw = new Float32Array(N * N);
    for (var p = 0; p < N * N; p++) raw[p] = gauss();
    var smooth = blur(raw, 1.0);
    for (p = 0; p < N * N; p++) img[p] = dens[p] + 1.5 * smooth[p] + (inside[p] ? 0.3 : 0);
  })();

  // ---------- features per token: 5 numbers describing the local appearance ----------
  var F = 5;
  var feats = new Float32Array(T * T * F);
  (function features() {
    var g1 = blur(img, 1.2),
      g3 = blur(img, 3.5),
      g7 = blur(img, 8);
    var dog = new Float32Array(N * N),
      sq = new Float32Array(N * N),
      i;
    for (i = 0; i < N * N; i++) {
      dog[i] = g1[i] - g3[i];
      sq[i] = dog[i] * dog[i];
    }
    var energy = blur(sq, 4);
    var maps = [g1, g3, g7, dog, energy];
    for (var f = 0; f < F; f++) {
      var m = 0,
        s = 0;
      for (i = 0; i < N * N; i++) m += maps[f][i];
      m /= N * N;
      for (i = 0; i < N * N; i++) s += (maps[f][i] - m) * (maps[f][i] - m);
      s = Math.sqrt(s / (N * N)) || 1;
      for (var ty = 0; ty < T; ty++)
        for (var tx = 0; tx < T; tx++) feats[(ty * T + tx) * F + f] = (maps[f][ty * S * N + tx * S] - m) / s;
    }
  })();

  // ---------- labels, prediction, drawing ----------
  var labels = new Int8Array(T * T).fill(-1);
  var pred = new Int8Array(T * T).fill(-1);
  var lo = Infinity,
    hi = -Infinity;
  for (var i0 = 0; i0 < N * N; i0++) {
    if (img[i0] < lo) lo = img[i0];
    if (img[i0] > hi) hi = img[i0];
  }

  function paint(x, y) {
    var r = current === 0 ? 1 : 2; // thinner brush for the membrane
    var tx = Math.floor(x / S),
      ty = Math.floor(y / S);
    for (var j = -r; j <= r; j++)
      for (var i = -r; i <= r; i++) {
        var a = tx + i,
          b = ty + j;
        if (a < 0 || b < 0 || a >= T || b >= T || i * i + j * j > r * r) continue;
        labels[b * T + a] = current;
      }
  }
  function line(x0, y0, x1, y1) {
    var n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (var i = 0; i <= n; i++) paint(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
  }

  function fit() {
    var t0 = performance.now();
    var bank = [],
      i;
    for (i = 0; i < T * T; i++) if (labels[i] >= 0) bank.push(i);
    if (!bank.length) {
      pred.fill(-1);
      status.textContent = "No strokes yet. Pick a class and paint on the image.";
      return;
    }
    // cap the bank so prediction stays instant
    var step = Math.max(1, Math.floor(bank.length / 700));
    var use = [];
    for (i = 0; i < bank.length; i += step) use.push(bank[i]);
    var nb = use.length,
      k = Math.min(K, nb);
    var bestD = new Float32Array(k),
      bestC = new Int8Array(k);
    for (var t = 0; t < T * T; t++) {
      bestD.fill(Infinity);
      for (var b = 0; b < nb; b++) {
        var d = 0,
          o = use[b] * F,
          p = t * F;
        for (var f = 0; f < F; f++) {
          var e = feats[p + f] - feats[o + f];
          d += e * e;
        }
        if (d < bestD[k - 1]) {
          var j = k - 1;
          while (j > 0 && bestD[j - 1] > d) {
            bestD[j] = bestD[j - 1];
            bestC[j] = bestC[j - 1];
            j--;
          }
          bestD[j] = d;
          bestC[j] = labels[use[b]];
        }
      }
      var votes = [0, 0, 0];
      for (var q = 0; q < k; q++) votes[bestC[q]]++;
      pred[t] = votes[0] >= votes[1] && votes[0] >= votes[2] ? 0 : votes[1] >= votes[2] ? 1 : 2;
    }
    status.textContent =
      bank.length + " painted patches of " + T * T + " · refit in " + Math.round(performance.now() - t0) + " ms";
  }

  function draw() {
    var id = ctx.createImageData(N, N);
    var show = chkPred.checked;
    for (var y = 0; y < N; y++)
      for (var x = 0; x < N; x++) {
        var g = 255 - ((img[y * N + x] - lo) / (hi - lo)) * 255;
        var t = Math.floor(y / S) * T + Math.floor(x / S);
        var r = g,
          gg = g,
          b = g;
        if (labels[t] >= 0) {
          var c = CLASSES[labels[t]].rgb;
          r = c[0];
          gg = c[1];
          b = c[2];
        } else if (show && pred[t] >= 0) {
          var c2 = CLASSES[pred[t]].rgb,
            al = 0.38;
          r = g * (1 - al) + c2[0] * al;
          gg = g * (1 - al) + c2[1] * al;
          b = g * (1 - al) + c2[2] * al;
        }
        var p = 4 * (y * N + x);
        id.data[p] = r;
        id.data[p + 1] = gg;
        id.data[p + 2] = b;
        id.data[p + 3] = 255;
      }
    ctx.putImageData(id, 0, 0);
  }

  function refresh() {
    fit();
    draw();
  }

  // ---------- interaction ----------
  var drawing = false,
    last = null;
  function pos(e) {
    var r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * N, ((e.clientY - r.top) / r.height) * N];
  }
  canvas.addEventListener("pointerdown", function (e) {
    drawing = true;
    canvas.setPointerCapture(e.pointerId);
    last = pos(e);
    paint(last[0], last[1]);
    draw();
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drawing) return;
    var p = pos(e);
    line(last[0], last[1], p[0], p[1]);
    last = p;
    draw();
  });
  function end() {
    if (!drawing) return;
    drawing = false;
    refresh();
  }
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  var buttons = root.querySelectorAll("[data-class]");
  function select(c) {
    current = c;
    buttons.forEach(function (b) {
      var on = +b.getAttribute("data-class") === c;
      b.style.outline = on ? "3px solid var(--global-text-color, #000)" : "none";
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  buttons.forEach(function (b) {
    var c = +b.getAttribute("data-class");
    b.style.background = "rgb(" + CLASSES[c].rgb.join(",") + ")";
    b.addEventListener("click", function () {
      select(c);
    });
  });
  root.querySelector("[data-b=clear]").addEventListener("click", function () {
    labels.fill(-1);
    refresh();
  });
  function example() {
    labels.fill(-1);
    var keep = current;
    current = 0;
    // a short arc along the membrane of the large cell
    var o = cells[0];
    for (var a = 0.15; a <= 0.75; a += 0.01) {
      paint(
        o.x + o.a * Math.cos(a) * Math.cos(o.t) - o.b * Math.sin(a) * Math.sin(o.t),
        o.y + o.a * Math.cos(a) * Math.sin(o.t) + o.b * Math.sin(a) * Math.cos(o.t)
      );
    }
    current = 1;
    line(50, 90, 85, 105);
    current = 2;
    line(20, 20, 60, 14);
    line(120, 178, 100, 182);
    current = keep;
    refresh();
  }
  root.querySelector("[data-b=example]").addEventListener("click", example);
  chkPred.addEventListener("change", draw);
  select(0);
  example();
})();
