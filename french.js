/* Français — shared behaviour: theme, reading progress, contents highlight,
   reveal-on-scroll and French pronunciation buttons. */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- theme ---------- */
  var KEY = "fr-theme";
  try {
    var saved = localStorage.getItem(KEY);
    if (saved === "dark" || saved === "light") root.dataset.theme = saved;
  } catch (e) {}
  if (!root.dataset.theme) root.dataset.theme = "light";

  function paintTheme() {
    var btn = document.querySelector("[data-theme-btn]");
    if (!btn) return;
    var dark = root.dataset.theme === "dark";
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.setAttribute("aria-label", dark ? "Switch to the paper theme" : "Switch to the night theme");
    var t = btn.querySelector(".t-text");
    if (t) t.textContent = dark ? "Jour" : "Nuit";
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-theme-btn]");
    if (!btn) return;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, root.dataset.theme); } catch (err) {}
    paintTheme();
  });
  paintTheme();

  /* ---------- reading progress ---------- */
  var bar = document.getElementById("bar");
  function progress() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    document.documentElement.style.setProperty("--read", p.toFixed(4));
  }
  progress();
  addEventListener("scroll", progress, { passive: true });
  addEventListener("resize", progress);

  /* ---------- contents highlight ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll(".toc a[href^='#']"));
  if (links.length && "IntersectionObserver" in window) {
    var map = {};
    links.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      var sec = document.getElementById(id);
      if (sec) map[id] = a;
    });
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        seen[en.target.id] = en.isIntersecting ? en.intersectionRatio : 0;
      });
      var best = null, bestV = 0;
      Object.keys(seen).forEach(function (id) {
        if (seen[id] > bestV) { bestV = seen[id]; best = id; }
      });
      if (!best) return;
      links.forEach(function (a) { a.classList.toggle("on", a === map[best]); });
    }, { rootMargin: "-90px 0px -55% 0px", threshold: [0, .2, .5, 1] });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  }

  /* ---------- scroll fades for tables, figures and the unit strip ---------- */
  function markScroll() {
    var els = document.querySelectorAll(".tw, .fig, .top nav");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var max = el.scrollWidth - el.clientWidth;
      el.classList.remove("fade-l", "fade-r", "fade-lr");
      if (max <= 4) continue;
      var atStart = el.scrollLeft <= 2;
      var atEnd = el.scrollLeft >= max - 2;
      el.classList.add(atStart ? "fade-r" : atEnd ? "fade-l" : "fade-lr");
    }
  }
  markScroll();
  addEventListener("resize", markScroll);
  addEventListener("load", markScroll);
  document.addEventListener("scroll", markScroll, true);

  /* ---------- keep the current unit visible in a narrow nav ---------- */
  function centreCurrent() {
    var nav = document.querySelector(".top nav");
    if (!nav) return;
    var cur = nav.querySelector('[aria-current="page"]');
    if (!cur) return;
    if (nav.scrollWidth - nav.clientWidth <= 4) { nav.scrollLeft = 0; return; }
    cur.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }
  centreCurrent();
  addEventListener("resize", centreCurrent);
  addEventListener("load", centreCurrent);

  /* ---------- reveal ---------- */
  var rv = document.querySelectorAll(".rv");
  if (rv.length) {
    if ("IntersectionObserver" in window) {
      var rio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add("in"); rio.unobserve(en.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px" });
      rv.forEach(function (el) { rio.observe(el); });
    } else {
      rv.forEach(function (el) { el.classList.add("in"); });
    }
  }

  /* ---------- pronunciation ---------- */
  var synth = window.speechSynthesis;
  var voice = null;
  var warned = false;

  function pickVoice() {
    if (!synth) return null;
    var list = synth.getVoices() || [];
    return list.filter(function (v) { return /^fr(-|_)?/i.test(v.lang); })
      .sort(function (a, b) {
        // prefer a local, non-novelty French voice
        var score = function (v) {
          var s = 0;
          if (v.localService) s += 2;
          if (/google|amelie|audrey|thomas|siri|microsoft/i.test(v.name)) s += 1;
          if (/compact|eloquence/i.test(v.name)) s -= 2;
          return s;
        };
        return score(b) - score(a);
      })[0] || null;
  }
  if (synth) {
    voice = pickVoice();
    synth.addEventListener && synth.addEventListener("voiceschanged", function () {
      voice = pickVoice();
    });
  }

  function showSpeechNote(where) {
    if (warned) return;
    warned = true;
    var p = document.createElement("p");
    p.className = "speech-note";
    p.textContent = "Your browser has no French voice installed, so the speaker buttons are silent. " +
      "Add a French language pack in your operating system settings (Windows: Settings → Time & language → Language), " +
      "then reload. The written pronunciation guides still work.";
    where.parentNode.insertBefore(p, where.nextSibling);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-say]");
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute("data-say");
    if (!synth) { showSpeechNote(btn); return; }

    synth.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    u.rate = parseFloat(btn.getAttribute("data-rate") || "0.92");
    u.pitch = 1;
    if (!voice) voice = pickVoice();
    if (voice) u.voice = voice;

    var old = document.querySelectorAll(".say.speaking");
    Array.prototype.forEach.call(old, function (b) { b.classList.remove("speaking"); });

    u.onstart = function () { btn.classList.add("speaking"); };
    u.onend = u.onerror = function () {
      btn.classList.remove("speaking");
    };
    synth.speak(u);

    if (!voice) {
      // Speaking may still work through the default voice; only warn once.
      setTimeout(function () {
        if (!synth.speaking && !synth.pending) showSpeechNote(btn);
      }, 500);
    }
  });

  /* stop speech when leaving the page */
  addEventListener("pagehide", function () { if (synth) synth.cancel(); });
})();
