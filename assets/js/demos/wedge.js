// Missing-wedge demo: a 2D (x-z) phantom, its Fourier transform with the unmeasured wedge removed,
// and the resulting reconstruction. Plain canvas, no dependencies.
(function () {
  "use strict";
  var root = document.getElementById("wedge-demo");
  if (!root) return;

  var N = 128;
  var cTrue = root.querySelector("[data-c=true]");
  var cFour = root.querySelector("[data-c=fourier]");
  var cRec = root.querySelector("[data-c=recon]");
  var sTilt = root.querySelector("[data-i=tilt]");
  var sNoise = root.querySelector("[data-i=noise]");
  var oTilt = root.querySelector("[data-o=tilt]");
  var oLost = root.querySelector("[data-o=lost]");
  var bReset = root.querySelector("[data-b=reset]");
  var bClear = root.querySelector("[data-b=clear]");
  [cTrue, cFour, cRec].forEach(function (c) {
    c.width = N;
    c.height = N;
  });

  var defaults = [
    { x: 44, z: 62, r: 30 },
    { x: 96, z: 40, r: 14 },
    { x: 98, z: 92, r: 18 },
  ];
  var vesicles = defaults.slice();

  // deterministic noise so the picture does not flicker while a slider moves
  var noise = new Float64Array(N * N);
  (function () {
    var s = 12345;
    function rnd() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return (s + 0.5) / 4294967296;
    }
    for (var i = 0; i < N * N; i++) {
      noise[i] = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
    }
  })();

  function phantom() {
    var img = new Float64Array(N * N);
    for (var z = 0; z < N; z++) {
      for (var x = 0; x < N; x++) {
        var v = 0;
        for (var k = 0; k < vesicles.length; k++) {
          var o = vesicles[k];
          var d = Math.sqrt((x - o.x) * (x - o.x) + (z - o.z) * (z - o.z));
          var t = (d - o.r) / 1.4;
          v += Math.exp(-0.5 * t * t); // membrane: a thin ring
          if (d < o.r) v += 0.12; // lumen slightly denser than the surroundings
        }
        img[z * N + x] = v;
      }
    }
    return img;
  }

  function fft1(re, im, inverse) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        var ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = ((inverse ? 2 : -2) * Math.PI) / len;
      var wr = Math.cos(ang),
        wi = Math.sin(ang);
      for (var s = 0; s < n; s += len) {
        var cr = 1,
          ci = 0;
        for (var k = 0; k < len / 2; k++) {
          var a = s + k,
            b = s + k + len / 2;
          var xr = re[b] * cr - im[b] * ci;
          var xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr;
          im[b] = im[a] - xi;
          re[a] += xr;
          im[a] += xi;
          var ncr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = ncr;
        }
      }
    }
    if (inverse) {
      for (var q = 0; q < n; q++) {
        re[q] /= n;
        im[q] /= n;
      }
    }
  }

  function fft2(re, im, inverse) {
    var r = new Float64Array(N),
      m = new Float64Array(N),
      y,
      x;
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        r[x] = re[y * N + x];
        m[x] = im[y * N + x];
      }
      fft1(r, m, inverse);
      for (x = 0; x < N; x++) {
        re[y * N + x] = r[x];
        im[y * N + x] = m[x];
      }
    }
    for (x = 0; x < N; x++) {
      for (y = 0; y < N; y++) {
        r[y] = re[y * N + x];
        m[y] = im[y * N + x];
      }
      fft1(r, m, inverse);
      for (y = 0; y < N; y++) {
        re[y * N + x] = r[y];
        im[y * N + x] = m[y];
      }
    }
  }

  // density is drawn dark on light, as in a tomogram
  function drawGray(canvas, img) {
    var lo = Infinity,
      hi = -Infinity,
      i;
    for (i = 0; i < img.length; i++) {
      if (img[i] < lo) lo = img[i];
      if (img[i] > hi) hi = img[i];
    }
    var ctx = canvas.getContext("2d");
    var id = ctx.createImageData(N, N);
    var sc = 255 / (hi - lo || 1);
    for (i = 0; i < img.length; i++) {
      var g = 255 - (img[i] - lo) * sc;
      id.data[4 * i] = g;
      id.data[4 * i + 1] = g;
      id.data[4 * i + 2] = g;
      id.data[4 * i + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  }

  function update() {
    var tilt = +sTilt.value;
    var sigma = +sNoise.value / 100;
    var img = phantom();
    var re = new Float64Array(N * N),
      im = new Float64Array(N * N),
      i;
    for (i = 0; i < N * N; i++) re[i] = img[i] + sigma * noise[i];
    drawGray(cTrue, re);
    fft2(re, im, false);

    var tanA = tilt >= 90 ? Infinity : Math.tan((tilt * Math.PI) / 180);
    var ctx = cFour.getContext("2d");
    var id = ctx.createImageData(N, N);
    var maxLog = 0;
    for (i = 0; i < N * N; i++) {
      var l = Math.log(1 + Math.sqrt(re[i] * re[i] + im[i] * im[i]));
      if (l > maxLog) maxLog = l;
    }
    var lost = 0;
    for (var kz = 0; kz < N; kz++) {
      for (var kx = 0; kx < N; kx++) {
        var fz = kz < N / 2 ? kz : kz - N;
        var fx = kx < N / 2 ? kx : kx - N;
        var idx = kz * N + kx;
        var keep = (fx === 0 && fz === 0) || Math.abs(fz) <= Math.abs(fx) * tanA;
        var mag = Math.log(1 + Math.sqrt(re[idx] * re[idx] + im[idx] * im[idx])) / maxLog;
        var g = Math.round(255 * Math.pow(mag, 1.5));
        // fftshift for display: zero frequency in the centre
        var px = (kx + N / 2) % N,
          pz = (kz + N / 2) % N;
        var p = 4 * (pz * N + px);
        if (keep) {
          id.data[p] = g;
          id.data[p + 1] = g;
          id.data[p + 2] = g;
        } else {
          lost++;
          id.data[p] = 150 + 0.4 * g;
          id.data[p + 1] = 30 + 0.2 * g;
          id.data[p + 2] = 50 + 0.2 * g;
          re[idx] = 0;
          im[idx] = 0;
        }
        id.data[p + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    fft2(re, im, true);
    drawGray(cRec, re);
    oTilt.textContent = "±" + tilt + "°";
    oLost.textContent = Math.round((100 * lost) / (N * N)) + "%";
  }

  cTrue.addEventListener("click", function (e) {
    var r = cTrue.getBoundingClientRect();
    var x = ((e.clientX - r.left) / r.width) * N;
    var z = ((e.clientY - r.top) / r.height) * N;
    vesicles.push({ x: x, z: z, r: 8 + ((vesicles.length * 7) % 14) });
    update();
  });
  bReset.addEventListener("click", function () {
    vesicles = defaults.slice();
    sTilt.value = 60;
    sNoise.value = 0;
    update();
  });
  bClear.addEventListener("click", function () {
    vesicles = [];
    update();
  });
  sTilt.addEventListener("input", update);
  sNoise.addEventListener("input", update);
  update();
})();
