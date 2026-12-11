/* MDY hub – interactions */
(function () {
  "use strict";
  var doc = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var EN = (window.MDY_I18N || {}).en || {};
  var HE = {};
  var lang = "he";

  /* ---------- i18n ---------- */
  $$("[data-i18n]").forEach(function (el) { HE[el.dataset.i18n] = el.textContent; });
  $$("[data-i18n-html]").forEach(function (el) { HE[el.dataset.i18nHtml] = el.innerHTML; });
  var TITLE = { he: document.title, en: "MDY · Mercaz Daf Yomi – Every system in one place" };

  function t(key) { return (lang === "en" ? EN[key] : HE[key]) || HE[key] || key; }

  function setLang(l, save) {
    lang = l === "en" ? "en" : "he";
    doc.lang = lang; doc.dir = lang === "en" ? "ltr" : "rtl";
    $$("[data-i18n]").forEach(function (el) { var v = t(el.dataset.i18n); if (v) el.textContent = v; });
    $$("[data-i18n-html]").forEach(function (el) { var v = t(el.dataset.i18nHtml); if (v) el.innerHTML = v; });
    document.title = TITLE[lang];
    $("#langBtn").setAttribute("aria-label", lang === "en" ? "החלפה לעברית" : "Switch to English");
    $("#nav").setAttribute("aria-label", lang === "en" ? "Main navigation" : "ניווט ראשי");
    if (save) { try { localStorage.setItem("mdy-lang", lang); } catch (e) {}
      var u = new URL(location.href); u.searchParams.set("lang", lang); history.replaceState(null, "", u); }
    renderDaf(); tick(); renderClocks(); showQuote(qi, true);
    if (window.__mdySplit) window.__mdySplit();
    document.querySelectorAll("#nav a").forEach(function (a) { a.dataset.t = a.textContent; });
  }

  /* ---------- Israel time helpers ---------- */
  var IL = "Asia/Jerusalem";
  function ilParts(date) {
    var o = {};
    new Intl.DateTimeFormat("en-US", { timeZone: IL, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", weekday: "short", hour12: false })
      .formatToParts(date || new Date()).forEach(function (p) { o[p.type] = p.value; });
    var wd = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(o.weekday);
    return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second, wd: wd };
  }
  function ilOffsetMs() { // Israel wall-clock minus real UTC
    var p = ilParts(new Date());
    return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(Date.now() / 1000) * 1000;
  }
  function fmtTime(ts, tz) {
    return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "he-IL", { hour: "2-digit", minute: "2-digit", hour12: lang === "en", timeZone: tz }).format(new Date(ts));
  }

  /* ---------- Hebrew date with gematria ---------- */
  var HMONTHS = { Tishri: "תשרי", Heshvan: "חשוון", Kislev: "כסלו", Tevet: "טבת", Shevat: "שבט", Adar: "אדר", "Adar I": "אדר א׳", "Adar II": "אדר ב׳", Nisan: "ניסן", Iyar: "אייר", Sivan: "סיוון", Tamuz: "תמוז", Av: "אב", Elul: "אלול" };
  function hebDate() {
    var o = {};
    new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric", timeZone: IL })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    if (lang === "en") return o.day + " " + o.month + " " + o.year;
    return MDYDaf.heNum(+o.day) + " " + (HMONTHS[o.month] || o.month) + " " + MDYDaf.heNum(+o.year % 1000);
  }

  function setT(sel, v) { var e = $(sel); if (e) e.textContent = v; }

  /* ---------- Daf of the day ---------- */
  function renderDaf() {
    if (!window.MDYDaf) return;
    var p = ilParts(), D = MDYDaf.dafFor(p.y, p.m, p.d);
    var heb = hebDate();
    var masName = lang === "en" ? D.en : D.he, num = lang === "en" ? String(D.daf) : D.dafHe;
    ["#dafMas", "#dafMas2"].forEach(function (s) { setT(s, masName); });
    ["#dafNum", "#dafNum2"].forEach(function (s) { setT(s, num); });
    setT("#dafEn", lang === "en" ? D.he + " " + D.dafHe : D.en + " " + D.daf);
    setT("#hebDate", heb); setT("#hebDate2", heb);
    setT("#cycleNo", D.cycle);
    setT("#siyumDays", D.siyumDaysLeft.toLocaleString());
    var pct = Math.round(((D.index + 1) / D.total) * 100);
    setT("#shasPct", pct + "%");
    var sb = $("#shasBar"); if (sb) sb.style.width = pct + "%";
    $$('[data-bind="daf"]').forEach(function (el) { el.textContent = masName + " " + num; });
    $$('[data-bind="pct"]').forEach(function (el) { el.textContent = pct + "%"; });
    var ring = $("#mkRing"); if (ring) ring.dataset.pct = pct;
  }

  /* ---------- Shiur schedule (Israel time) ---------- */
  var SHIURIM = [
    { key: "sched.en", times: { 0: "07:10", 1: "07:10", 2: "07:10", 3: "07:10", 4: "07:10", 5: "07:10", 6: "22:00" } },
    { key: "sched.he", times: { 0: "21:00", 1: "21:00", 2: "21:00", 3: "21:00", 4: "21:00", 5: "14:30", 6: "23:00" } }
  ];
  var LIVE_MIN = 50;
  function nextShiur() {
    var p = ilParts(), nowMin = p.h * 60 + p.mi + p.s / 60, best = null;
    for (var off = 0; off < 8; off++) {
      var wd = (p.wd + off) % 7;
      SHIURIM.forEach(function (sh) {
        var hm = sh.times[wd].split(":"), start = off * 1440 + (+hm[0]) * 60 + (+hm[1]) - nowMin;
        if (start + LIVE_MIN <= 0) return;
        if (!best || start < best.mins) best = { key: sh.key, mins: start };
      });
    }
    return best;
  }
  function fmtCountdown(mins) {
    if (mins <= 0) return lang === "en" ? "LIVE NOW" : "משודר עכשיו";
    var h = Math.floor(mins / 60), m = Math.floor(mins % 60), s = Math.floor((mins * 60) % 60);
    if (h >= 24) { var d = Math.floor(h / 24); return lang === "en" ? d + "d " + (h % 24) + "h" : d + " ימ׳ " + (h % 24) + " שע׳"; }
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
  function tick() {
    var n = nextShiur(); if (!n) return;
    var name = t(n.key), cd = fmtCountdown(n.mins);
    setT("#nextName", name); setT("#nextName2", name);
    setT("#nextIn", cd); setT("#nextIn2", cd);
    $$('[data-bind="nextin"]').forEach(function (el) { el.textContent = cd; });
  }

  /* local equivalents of the Israel times */
  function nextIlTs(hhmm) {
    var p = ilParts(), hm = hhmm.split(":");
    var wall = Date.UTC(p.y, p.m - 1, p.d, +hm[0], +hm[1]);
    var ts = wall - ilOffsetMs();
    if (ts < Date.now()) ts += 864e5;
    return ts;
  }
  var userTz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || IL;
  function renderLocal() {
    $$(".local[data-il]").forEach(function (el) {
      if (userTz === IL) { el.textContent = ""; return; }
      el.textContent = (lang === "en" ? "Your time: " : "בשעון שלך: ") + fmtTime(nextIlTs(el.dataset.il), userTz);
    });
  }

  /* world clocks for the English shiur */
  var CITIES = [
    { tz: "Asia/Jerusalem", he: "ירושלים", en: "Jerusalem" },
    { tz: "Europe/London", he: "לונדון", en: "London" },
    { tz: "America/New_York", he: "ניו יורק", en: "New York" },
    { tz: "America/Chicago", he: "שיקגו", en: "Chicago" },
    { tz: "America/Los_Angeles", he: "לוס אנג׳לס", en: "Los Angeles" },
    { tz: "Australia/Melbourne", he: "מלבורן", en: "Melbourne" }
  ];
  function renderClocks() {
    var ul = $("#clocks"); if (!ul) return;
    var ts = nextIlTs("07:10"), list = CITIES.slice();
    if (!list.some(function (c) { return c.tz === userTz; })) list.push({ tz: userTz, he: "אצלך", en: "Your time", you: true });
    ul.innerHTML = list.map(function (c) {
      var you = c.you || c.tz === userTz;
      return '<li class="' + (you ? "is-you" : "") + '"><b>' + fmtTime(ts, c.tz) + "</b><span>" + (lang === "en" ? c.en : c.he) + (you && !c.you ? (lang === "en" ? " · you" : " · אצלך") : "") + "</span></li>";
    }).join("");
    renderLocal();
  }

  /* ---------- quotes ---------- */
  var Q = window.MDY_QUOTES || { en: [], he: [] }, qi = 0;
  function showQuote(i, instant) {
    var el = $("#quote"); if (!el || !Q.en.length) return;
    qi = (i + Q.en.length) % Q.en.length;
    var set = function () { el.textContent = "“" + (lang === "en" ? Q.en[qi] : Q.he[qi]) + "”"; setT("#quoteN", qi + 1); el.classList.remove("is-out"); };
    if (instant) return set();
    el.classList.add("is-out"); setTimeout(set, 450);
  }

  /* ---------- header, menu, active section ---------- */
  var hdr = $(".hdr");
  function onScroll() {
    hdr.classList.toggle("is-solid", window.scrollY > 40);
    var y = window.scrollY + 140, cur = null;
    $$(".hdr__nav a").forEach(function (a) { var s = $(a.getAttribute("href")); if (s && s.offsetTop <= y) cur = a; });
    $$(".hdr__nav a").forEach(function (a) { a.classList.toggle("is-active", a === cur); });
    var bg = $("[data-parallax]"); if (bg && window.scrollY < innerHeight * 1.2) bg.style.transform = "translateY(" + window.scrollY * 0.25 + "px)";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  var burger = $("#burger");
  burger.addEventListener("click", function () { var o = hdr.classList.toggle("is-open"); burger.setAttribute("aria-expanded", o); });
  $$(".hdr__nav a").forEach(function (a) { a.addEventListener("click", function () { hdr.classList.remove("is-open"); burger.setAttribute("aria-expanded", "false"); }); });
  $("#langBtn").addEventListener("click", function () { setLang(lang === "en" ? "he" : "en", true); });

  /* ---------- reveal + counters ---------- */
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(el) {
    var end = +el.dataset.count, suf = el.dataset.suffix || "", t0 = null, dur = 1800;
    if (reduce) return;
    function step(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(end * e).toLocaleString("en-US") + suf; if (k < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        $$("[data-count]", e.target).forEach(countUp);
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach(function (el, i) {
      var sib = el.parentElement ? $$(":scope > .reveal", el.parentElement).indexOf(el) : 0;
      el.style.setProperty("--d", Math.min(sib, 6) * 0.08 + "s");
      io.observe(el);
    });
    /* the wipe clips the card, so watch it with threshold 0 */
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); sio.unobserve(e.target); } });
    }, { threshold: 0, rootMargin: "0px 0px -60px 0px" });
    $$(".sys").forEach(function (el) { el.classList.add("reveal"); sio.observe(el); });
  } else { $$(".reveal").forEach(function (el) { el.classList.add("is-in"); }); }

  /* ---------- system filters + glow ---------- */
  $$(".filter").forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.dataset.filter;
      $$(".filter").forEach(function (x) { var on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-selected", on); });
      $$(".sys").forEach(function (s) { s.classList.toggle("is-hidden", f !== "all" && s.dataset.cat !== f); });
    });
  });
  $$(".sys").forEach(function (s) {
    s.addEventListener("pointermove", function (e) {
      var r = s.getBoundingClientRect();
      s.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
      s.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
    });
  });

  /* ---------- film ---------- */
  var film = $("#film"), fbtn = $("#filmPlay");
  if (film && fbtn) {
    fbtn.addEventListener("click", function () { film.controls = true; film.play(); film.parentElement.parentElement.classList.add("is-playing"); });
    film.addEventListener("ended", function () { film.parentElement.parentElement.classList.remove("is-playing"); });
  }
  /* gallery video: only play while visible */
  var gv = $(".gal video");
  if (gv && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { gv.play().catch(function () {}); } else gv.pause(); }); }).observe(gv);
  }

  /* ---------- MDY Siyum HaShas: countdown + calendar ---------- */
  var SIYUM = Date.parse("2027-06-13T00:00:00-04:00"); // Sunday, UBS Arena (NY time)
  function pad(n) { return String(n).padStart(2, "0"); }
  function siyumTick() {
    var ms = Math.max(0, SIYUM - Date.now()), s = Math.floor(ms / 1000);
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    if (!$("#cdD")) return;
    setT("#cdD", d); setT("#cdH", pad(h)); setT("#cdM", pad(m)); setT("#cdS", pad(s % 60));
  }
  var ics = $("#icsBtn");
  if (ics) ics.addEventListener("click", function () {
    var body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MDY//Siyum HaShas//EN", "BEGIN:VEVENT",
      "UID:mdy-siyum-hashas-2027@mdydaf.com", "DTSTAMP:20261211T000000Z", "DTSTART;VALUE=DATE:20270613", "DTEND;VALUE=DATE:20270614",
      "SUMMARY:The MDY Siyum HaShas", "LOCATION:UBS Arena\\, Elmont\\, NY",
      "DESCRIPTION:Reb Eli Stefansky's MDY Siyum HaShas. Pre-registration: https://mdydaf.com/en/siyum", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
    a.download = "MDY-Siyum-HaShas.ics"; document.body.appendChild(a); a.click(); a.remove();
  });
  $$("[data-pick]").forEach(function (g) {
    var multi = g.dataset.pick === "multi";
    $$(".pill", g).forEach(function (p) {
      p.setAttribute("aria-pressed", p.classList.contains("is-on"));
      p.addEventListener("click", function () {
        if (!multi) $$(".pill", g).forEach(function (x) { x.classList.remove("is-on"); x.setAttribute("aria-pressed", "false"); });
        p.classList.toggle("is-on", multi ? undefined : true); p.setAttribute("aria-pressed", p.classList.contains("is-on"));
      });
    });
  });

  /* ---------- giving tabs ---------- */
  $$(".give__tab").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".give__tab").forEach(function (x) { var on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-selected", on); });
      $$(".give__panel").forEach(function (p) { var on = p.dataset.panel === b.dataset.give; p.hidden = !on; p.classList.toggle("is-on", on); });
    });
  });


  /* ---------- headings: word-by-word reveal ---------- */
  function splitEl(el) {
    if (el.querySelector(".w")) return;
    var n = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"), i = document.createElement("span");
            w.className = "w"; i.className = "w__i"; i.style.setProperty("--wi", n++); i.textContent = part;
            w.appendChild(i); frag.appendChild(w);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c);
      });
    })(el);
  }
  var HEADS = "h1, .sec h2, .siyumx h2, .final h2";
  function splitAll() { $$(HEADS).forEach(splitEl); layoutFlow(); }
  window.__mdySplit = splitAll;
  if ("IntersectionObserver" in window && !reduce) {
    $$(HEADS).forEach(splitEl);
    var hio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); hio.unobserve(e.target); } });
    }, { threshold: 0.2 });
    $$(HEADS).forEach(function (h) { h.classList.add("split-h"); hio.observe(h); });
    var h1 = $(".hero__title"); if (h1) setTimeout(function () { h1.classList.add("is-in"); }, 120);
  }

  /* ---------- buttons: gentle magnetic pull ---------- */
  if (!reduce && matchMedia("(hover:hover)").matches) {
    $$(".btn, .playlink__c").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px";
      });
      b.addEventListener("pointerleave", function () { b.style.translate = ""; });
    });
  }

  /* ---------- hero: cinematic card flow, synced with the stage ---------- */
  var flow = $("#flow"), cards = $$(".fc"), slides = $$("#stage img"), fi = 0, ftimer = null, DUR = 5200;
  function layoutFlow() {
    if (!flow) return;
    var n = cards.length, cw = cards[0].offsetWidth, dir = doc.dir === "rtl" ? -1 : 1;
    var step = Math.min(cw * 0.86, flow.offsetWidth / 5.2);
    cards.forEach(function (c, i) {
      var o = i - fi; if (o > n / 2) o -= n; if (o < -n / 2) o += n;
      var a = Math.abs(o), x = o * step * dir;
      c.style.transform = "translateX(" + x.toFixed(1) + "px) translateZ(" + (-a * 130) + "px) rotateY(" + (-o * dir * 24) + "deg)";
      c.style.zIndex = 20 - a;
      c.style.opacity = a > 2 ? 0 : a === 2 ? 0.55 : 1;
      c.style.filter = a ? "brightness(" + (1 - a * 0.18) + ")" : "none";
      c.style.pointerEvents = a > 2 ? "none" : "";
      c.classList.toggle("is-on", a === 0);
      c.tabIndex = a > 2 ? -1 : 0;
    });
  }
  function runBar() {
    var bar = $("#flowBar"); if (!bar) return;
    bar.classList.toggle("run", false); void bar.offsetWidth;
    if (ftimer) { bar.style.setProperty("--dur", DUR + "ms"); bar.classList.add("run"); }
  }
  function goFlow(i) {
    if (!flow) return;
    fi = (i + cards.length) % cards.length;
    slides.forEach(function (s, k) { s.classList.toggle("is-on", k === fi); });
    layoutFlow();
    var idx = $("#flowIdx"); if (idx) idx.textContent = String(fi + 1).padStart(2, "0");
    runBar();
  }
  function startFlow() { if (reduce || ftimer || !flow) return; ftimer = setInterval(function () { goFlow(fi + 1); }, DUR); runBar(); }
  function stopFlow() { clearInterval(ftimer); ftimer = null; var bar = $("#flowBar"); if (bar) bar.classList.toggle("run", false); }
  if (flow) {
    cards.forEach(function (c, i) {
      c.addEventListener("click", function (e) { if (i !== fi) { e.preventDefault(); goFlow(i); } });
    });
    flow.addEventListener("pointerenter", stopFlow);
    flow.addEventListener("pointerleave", startFlow);
    flow.addEventListener("focusin", stopFlow);
    window.addEventListener("resize", layoutFlow);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting) startFlow(); else stopFlow(); }).observe($("#hero"));
    layoutFlow();
  }

  /* ---------- app mockup: ring + tilt ---------- */
  var ringEl = $("#mkRing"), mock = $(".mock");
  if (ringEl && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return;
      ringEl.style.strokeDashoffset = (113.1 * (1 - (+ringEl.dataset.pct || 93) / 100)).toFixed(1);
      o.disconnect();
    }, { threshold: 0.3 }).observe(ringEl);
  }
  if (mock && !reduce && matchMedia("(hover:hover)").matches) {
    mock.addEventListener("pointermove", function (e) {
      var r = mock.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      mock.style.transform = "rotateY(" + (x * 8).toFixed(2) + "deg) rotateX(" + (-y * 6).toFixed(2) + "deg)";
    });
    mock.addEventListener("pointerleave", function () { mock.style.transform = ""; });
  }


  /* ---------- hero background: slow crossfade ---------- */
  (function () {
    var imgs = $$("#stage img"), k = 0;
    if (imgs.length < 2 || reduce) return;
    setInterval(function () {
      if (document.hidden || window.scrollY > innerHeight) return;
      k = (k + 1) % imgs.length;
      imgs.forEach(function (im, i) { im.classList.toggle("is-on", i === k); });
    }, 6500);
  })();

  /* ---------- 22 options: staggered wipe ---------- */
  $$(".sys").forEach(function (el, i) { el.style.setProperty("--d", (i % 4) * 0.09 + "s"); });

  /* ---------- ideas: continuous auto-scroll (arrows on mobile only) ---------- */
  (function () {
    var tr = $("#ideasTrack"); if (!tr) return;
    var orig = $$(".idea", tr);
    orig.forEach(function (c) { var d = c.cloneNode(true); d.setAttribute("aria-hidden", "true"); $$("a", d).forEach(function (a) { a.tabIndex = -1; }); tr.appendChild(d); });
    var paused = false, pos = 0, lastT = 0;
    function half() { return tr.scrollWidth / 2; }
    function loop(t) {
      var dt = lastT ? Math.min(64, t - lastT) : 16; lastT = t;
      if (!paused && !reduce) {
        pos += dt * 0.045;
        if (pos >= half()) pos -= half();
        tr.scrollLeft = (doc.dir === "rtl" ? -1 : 1) * pos;
      }
      requestAnimationFrame(loop);
    }
    ["pointerenter", "touchstart", "focusin"].forEach(function (ev) { tr.addEventListener(ev, function () { paused = true; }, { passive: true }); });
    ["pointerleave", "touchend", "focusout"].forEach(function (ev) { tr.addEventListener(ev, function () { pos = Math.abs(tr.scrollLeft); paused = false; }, { passive: true }); });
    $$("[data-scroll]").forEach(function (b) {
      b.addEventListener("click", function () {
        paused = true; pos = Math.abs(tr.scrollLeft) + (+b.dataset.scroll) * Math.min(420, tr.clientWidth * 0.85);
        tr.scrollTo({ left: (doc.dir === "rtl" ? -1 : 1) * pos, behavior: "smooth" });
        setTimeout(function () { paused = false; }, 2500);
      });
    });
    requestAnimationFrame(loop);
  })();

  /* ---------- final: play the shiur clip only while visible ---------- */
  (function () {
    var v = $("#finalVid"); if (!v || reduce || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) v.play().catch(function () {}); else v.pause(); }, { threshold: 0.15 }).observe(v);
  })();

  /* ---------- boot ---------- */
  setT("#yr", new Date().getFullYear());
  var initial = new URLSearchParams(location.search).get("lang");
  if (!initial) { try { initial = localStorage.getItem("mdy-lang"); } catch (e) {} }
  setLang(initial || "he", false);
  onScroll();
  setInterval(function () { tick(); siyumTick(); }, 1000); siyumTick();
  setInterval(function () { showQuote(qi + 1); }, 6000);
  setInterval(renderDaf, 60000);
})();
