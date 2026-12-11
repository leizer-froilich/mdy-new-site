/* MDY hero globe – a dotted half-earth that turns with the scroll.
   Land dots: Natural Earth 110m (public domain), pre-sampled into land.js.
   Location dots light up gold on hover; no labels by design. */
(function () {
  "use strict";
  var cv = document.getElementById("globe");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var LAND = window.MDY_LAND || [];
  /* MDY learning points around the world (lon, lat). Illustrative: replace with the official satellite list when available. */
  var SPOTS = [
    [34.99,31.72],[35.21,31.77],[34.83,32.08],[35.04,31.93],[35.12,31.70],[34.95,32.05],[34.99,32.79],[34.65,31.80],[34.89,32.09],[34.86,32.33],[35.50,32.96],[34.79,31.25],
    [-74.22,40.08],[-73.95,40.65],[-74.07,41.11],[-74.13,40.86],[-74.01,40.89],[-73.75,40.60],[-76.61,39.29],[-87.63,41.88],[-81.69,41.50],[-83.05,42.33],[-118.24,34.05],
    [-80.19,25.76],[-80.10,26.37],[-75.16,39.95],[-104.99,39.74],[-96.80,32.78],[-95.37,29.76],[-84.39,33.75],[-90.20,38.63],[-112.07,33.45],[-77.03,38.99],[-75.66,41.41],
    [-79.38,43.65],[-73.57,45.50],[-0.13,51.51],[-2.24,53.48],[-1.60,54.96],[4.40,51.22],[2.35,48.86],[8.54,47.38],[16.37,48.21],
    [28.05,-26.20],[144.96,-37.81],[151.21,-33.87],[-99.13,19.43],[-58.38,-34.60],[-79.52,8.98],[-46.63,-23.55],[37.62,55.75],[30.52,50.45],[-5.35,36.14]
  ];
  var RAD = Math.PI / 180, TILT = -8 * RAD, BASE = 30;
  var W = 0, H = 0, R = 0, CX = 0, CY = 0, DPR = 1;
  var lon0 = BASE, drift = 0, hover = -1, visible = true, proj = [];
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function size() {
    var r = cv.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    R = Math.max(240, Math.min(W * 0.44, 720));
    CX = W / 2; CY = 28 + R;
  }
  function project(lon, lat) {
    var l = (lon - lon0) * RAD, p = lat * RAD;
    var cp = Math.cos(p), x = cp * Math.sin(l);
    var y = Math.cos(TILT) * Math.sin(p) - Math.sin(TILT) * cp * Math.cos(l);
    var z = Math.sin(TILT) * Math.sin(p) + Math.cos(TILT) * cp * Math.cos(l);
    return [CX + R * x, CY - R * y, z];
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    /* atmosphere + rim */
    var g = ctx.createRadialGradient(CX, CY, R * 0.7, CX, CY, R * 1.12);
    g.addColorStop(0, "rgba(212,175,106,0)"); g.addColorStop(0.86, "rgba(212,175,106,0.10)"); g.addColorStop(1, "rgba(212,175,106,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, R * 1.12, 0, Math.PI * 2); ctx.fill();
    var body = ctx.createLinearGradient(0, CY - R, 0, CY);
    body.addColorStop(0, "rgba(13,39,65,0.35)"); body.addColorStop(1, "rgba(7,19,31,0.9)");
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill();
    var rim = ctx.createLinearGradient(CX - R, 0, CX + R, 0);
    rim.addColorStop(0, "rgba(212,175,106,0)"); rim.addColorStop(0.5, "rgba(241,217,164,0.75)"); rim.addColorStop(1, "rgba(212,175,106,0)");
    ctx.strokeStyle = rim; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.stroke();
    /* land */
    for (var i = 0; i < LAND.length; i++) {
      var q = project(LAND[i][0], LAND[i][1]);
      if (q[2] <= 0 || q[1] > H + 4) continue;
      ctx.fillStyle = "rgba(233,237,242," + (0.14 + q[2] * 0.5).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(q[0], q[1], 1.15, 0, 6.2832); ctx.fill();
    }
    /* locations */
    proj = [];
    for (var k = 0; k < SPOTS.length; k++) {
      var s = project(SPOTS[k][0], SPOTS[k][1]);
      if (s[2] <= 0.04 || s[1] > H) { proj.push(null); continue; }
      proj.push(s);
      var on = k === hover, a = Math.min(1, 0.35 + s[2]);
      if (on) {
        ctx.fillStyle = "rgba(212,175,106,0.22)"; ctx.beginPath(); ctx.arc(s[0], s[1], 11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = on ? "#e9c77f" : "rgba(246,241,231," + a.toFixed(2) + ")";
      ctx.shadowColor = on ? "rgba(212,175,106,0.9)" : "rgba(246,241,231,0.6)"; ctx.shadowBlur = on ? 14 : 6;
      ctx.beginPath(); ctx.arc(s[0], s[1], on ? 4 : 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  var last = 0;
  function frame(t) {
    if (!visible) { last = 0; return; }
    var dt = last ? Math.min(64, t - last) : 16; last = t;
    if (!reduce) drift += dt * 0.0016;
    var target = BASE - window.scrollY * 0.09 - drift;
    lon0 += (target - lon0) * 0.08;
    draw();
    requestAnimationFrame(frame);
  }
  cv.addEventListener("pointermove", function (e) {
    var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 196;
    proj.forEach(function (p, i) { if (!p) return; var d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < bd) { bd = d; best = i; } });
    hover = best; cv.style.cursor = best >= 0 ? "pointer" : "";
    if (reduce) draw();
  });
  cv.addEventListener("pointerleave", function () { hover = -1; cv.style.cursor = ""; if (reduce) draw(); });
  window.addEventListener("resize", function () { size(); draw(); });
  size(); draw();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !visible) { visible = true; requestAnimationFrame(frame); } else visible = v;
    }).observe(cv);
  }
  requestAnimationFrame(frame);
  if (reduce) window.addEventListener("scroll", function () { lon0 = BASE - window.scrollY * 0.09; draw(); }, { passive: true });
})();
