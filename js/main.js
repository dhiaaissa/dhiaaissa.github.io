// Dhia Aissa · portfolio motion layer.
// GSAP + ScrollTrigger drive the scroll animation, Lenis smooths the scrolling.
// The page is complete without this file: it adds motion, the language switch and the clock.
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var G = window.gsap, ST = window.ScrollTrigger;
  var motion = !!(G && ST) && !reduce;
  var NS = "http://www.w3.org/2000/svg";
  var langHooks = [];

  /* ================= language ================= */
  var langBtns = document.querySelectorAll("[data-set-lang]");
  function lang() { return root.getAttribute("data-lang") === "fr" ? "fr" : "en"; }
  function setLang(l, silent) {
    root.setAttribute("data-lang", l);
    root.lang = l;
    langBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.setLang === l)); });
    try { localStorage.setItem("lang", l); } catch (e) {}
    if (!silent) langHooks.forEach(function (fn) { fn(l); });
  }
  langBtns.forEach(function (b) { b.addEventListener("click", function () { setLang(b.dataset.setLang); }); });
  setLang(lang(), true);

  /* ================= local time in Tunisia ================= */
  var clockFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });
  function tick() {
    var t = clockFmt.format(new Date());
    document.querySelectorAll(".clock").forEach(function (c) { c.textContent = t; });
  }
  tick();
  setInterval(tick, 10000);

  /* ================= header: solid once scrolled, hides while going down ================= */
  var hdr = document.querySelector(".hdr"), lastY = 0;
  function onScroll(y) {
    hdr.classList.toggle("is-solid", y > 30);
    if (y > lastY + 6 && y > 420 && !menuOpen) hdr.classList.add("is-hidden");
    else if (y < lastY - 6) hdr.classList.remove("is-hidden");
    lastY = y;
    updateBar(y);
  }

  /* ================= getting around: jumps, index menu, section bar ================= */
  var sysSection = document.querySelector(".systems");
  var panels = Array.prototype.slice.call(document.querySelectorAll(".sys"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
  var sections = Array.prototype.slice.call(document.querySelectorAll("main > section[id]:not(#top)"));
  var lenis = null, pinST = null;                     // filled in by the motion layer when it runs
  function ease4(x) { return 1 - Math.pow(1 - x, 4); }

  // where the page has to scroll to so that `el` is in view
  function targetY(el) {
    if (!el || el.id === "top") return 0;
    var sys = el.closest(".sys");
    if (sys && pinST) {
      // inside the sideways strip every system is one screen width of scrolling
      return pinST.start + (pinST.end - pinST.start) * panels.indexOf(sys) / (panels.length - 1);
    }
    var card = el.closest(".card");
    if (card && getComputedStyle(card).position === "sticky") {
      // a stuck card reports where it is stuck, so count the cards before it instead
      var wrap = card.parentNode;
      var y = wrap.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(wrap).paddingTop);
      for (var k = 0; k < cards.indexOf(card); k++) y += cards[k].offsetHeight + parseFloat(getComputedStyle(cards[k]).marginBottom);
      return y - parseFloat(getComputedStyle(card).top);
    }
    var off = el.tagName === "SECTION" ? 0 : hdr.offsetHeight + 24;
    return Math.max(0, layoutTop(el) - off);
  }
  // position in the page layout, ignoring transforms (reveal animations move things while they play)
  function layoutTop(el) {
    var y = 0;
    for (; el; el = el.offsetParent) y += el.offsetTop;
    return y;
  }
  function goTo(el) {
    var y = targetY(el), dur = Math.min(2.4, 0.9 + Math.abs(y - window.scrollY) / 6000);
    hdr.classList.remove("is-hidden");
    if (lenis) lenis.scrollTo(y, { duration: dur, easing: ease4, force: true });
    else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    // keyboard and screen-reader users continue from the target
    if (!/^(A|BUTTON)$/.test(el.tagName) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
    if (el.classList.contains("row")) {                // the row flashes once you arrive
      setTimeout(function () {
        el.classList.add("is-flash");
        setTimeout(function () { el.classList.remove("is-flash"); }, 1100);
      }, (lenis ? dur : 0.5) * 1000);
    }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = a.getAttribute("href").slice(1), target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (menuOpen) closeMenu(true);
    goTo(target);
  });

  // full-screen index
  var menu = document.getElementById("menu"), menuBtn = document.querySelector(".menu-btn"), menuOpen = false;
  var menuInner = menu.querySelector(".menu__inner");
  // the panel slides while its content slides the other way, so the content stays put and an edge sweeps across it
  function wipe(fromY, toY, done) {
    var h = window.innerHeight;
    G.killTweensOf([menu, menuInner], "y");
    menu.style.overflowY = "hidden";
    var opts = { duration: 0.8, ease: "expo.inOut" };
    G.fromTo(menu, { y: fromY * h }, Object.assign({ y: toY * h }, opts));
    G.fromTo(menuInner, { y: -fromY * h }, Object.assign({ y: -toY * h, onComplete: function () {
      G.set([menu, menuInner], { clearProps: "transform" });
      menu.style.overflowY = "";
      if (done) done();
    } }, opts));
  }
  function openMenu() {
    if (menuOpen) return;
    menuOpen = true;
    menu.hidden = false;
    menu.scrollTop = 0;
    root.classList.add("menu-open");
    menuBtn.setAttribute("aria-expanded", "true");
    hdr.classList.remove("is-hidden");
    if (lenis) lenis.stop(); else root.style.overflow = "hidden";
    if (motion) {
      var at = G.getProperty(menu, "y") / window.innerHeight;       // picks up from a close that is still running
      wipe(menu.style.transform ? at : -1, 0);
      G.fromTo(menu.querySelectorAll(".menu__ti"), { yPercent: 110 }, { yPercent: 0, duration: 1, ease: "expo.out", stagger: 0.045, delay: 0.3 });
      G.fromTo(menu.querySelectorAll(".menu__group, .menu__foot"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.07, delay: 0.45 });
    }
    menu.querySelector("a").focus({ preventScroll: true });
  }
  function closeMenu(jumping) {
    if (!menuOpen) return;
    menuOpen = false;
    root.classList.remove("menu-open");
    menuBtn.setAttribute("aria-expanded", "false");
    if (lenis) lenis.start(); else root.style.overflow = "";
    var hide = function () { menu.hidden = true; };
    if (motion) {
      wipe(G.getProperty(menu, "y") / window.innerHeight, 1, hide);
    } else hide();
    if (!jumping) menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener("click", function () { if (menuOpen) closeMenu(); else openMenu(); });
  document.addEventListener("keydown", function (e) {
    if (!menuOpen) return;
    if (e.key === "Escape") { e.preventDefault(); closeMenu(); return; }
    if (e.key !== "Tab") return;                       // keep Tab inside the index while it is open
    var f = [menuBtn].concat(Array.prototype.slice.call(menu.querySelectorAll("a")))
      .filter(function (el) { return el.getClientRects().length; });
    var first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    else if (f.indexOf(at) < 0) { e.preventDefault(); first.focus(); }
  });

  // floating section bar
  var NAMES = {
    about: ["About", "À propos"], systems: ["Systems", "Systèmes"], work: ["Work", "Projets"],
    more: ["Also built", "Aussi réalisés"], path: ["Path", "Parcours"], contact: ["Contact", "Contact"]
  };
  var bar = document.querySelector(".secbar"), barN = bar.querySelector(".secbar__n"), barName = bar.querySelector(".secbar__name");
  var stepBtns = bar.querySelectorAll("[data-step]"), current = -2;
  function renderBar() {
    var fr = lang() === "fr";
    barN.textContent = current < 0 ? "00" : "0" + (current + 1);
    barName.textContent = current < 0 ? (fr ? "Accueil" : "Intro") : NAMES[sections[current].id][fr ? 1 : 0];
    stepBtns[0].disabled = current < 0;
    stepBtns[1].disabled = current >= sections.length - 1;
  }
  var secTops = [], vh = window.innerHeight;
  function measureSections() {
    vh = window.innerHeight;
    secTops = sections.map(layoutTop);
    updateBar(window.scrollY);
  }
  function updateBar(y) {
    bar.classList.toggle("is-on", y > vh * 0.6);
    var mid = y + vh * 0.45, c = -1;
    for (var i = 0; i < secTops.length; i++) if (secTops[i] <= mid) c = i;
    if (c !== current) { current = c; renderBar(); }
  }
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.step) {
      var i = current + Number(b.dataset.step);
      goTo(i < 0 ? document.getElementById("top") : sections[Math.min(i, sections.length - 1)]);
    } else if (b.classList.contains("secbar__top")) goTo(document.getElementById("top"));
    else openMenu();
  });
  langHooks.push(renderBar);
  measureSections();
  window.addEventListener("resize", measureSections);
  window.addEventListener("load", measureSections);

  // the hero's project list goes in the empty space left of "AISSA" when it fits there
  var stage = document.querySelector(".hero__stage"), heroIndex = document.querySelector(".hero__index");
  var line2 = document.querySelector(".hero__line--2");
  function placeIndex() {
    var r = document.createRange();
    r.selectNodeContents(line2);
    var room = stage.clientWidth - r.getBoundingClientRect().width - 48;
    var side = room >= 360 && window.innerWidth >= 700;
    stage.classList.toggle("has-side-index", side);
    heroIndex.style.width = side ? Math.min(room, 620) + "px" : "";
  }
  placeIndex();
  window.addEventListener("resize", placeIndex);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeIndex);

  /* ================= SurgeryApp: the screen recording and its steps ================= */
  (function () {
    var box = document.querySelector(".card__media--clip");
    if (!box || !window.IntersectionObserver) return;
    var video = box.querySelector("video"), playBtn = box.querySelector(".clip__play");
    var steps = Array.prototype.slice.call(box.querySelectorAll(".clip__steps button"));
    var from = steps.map(function (b) { return +b.dataset.from; });
    var bars = steps.map(function (b) { return b.querySelector(".clip__fill"); });
    var wanted = !reduce, seen = false, covered = false, ready = null, shown = [], at = -1, raf = 0;
    video.controls = false;

    // fetched whole the first time it is needed: it is small, and jumping to a step then works on any host
    function load() {
      if (!ready) {
        ready = fetch(video.getAttribute("src"))
          .then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { video.src = URL.createObjectURL(b); })
          .catch(function () {})                          // opened from disk: the plain src still plays
          .then(function () {
            video.preload = "auto";
            if (video.readyState) return;
            return new Promise(function (ok) { video.addEventListener("loadedmetadata", ok, { once: true }); video.load(); });
          });
      }
      return ready;
    }
    function paint() {
      var t = video.currentTime, end = video.duration || 16, now = 0;
      from.forEach(function (f, i) {
        var stop = i + 1 < from.length ? from[i + 1] : end;
        var v = Math.round(Math.max(0, Math.min(1, (t - f) / (stop - f))) * 500) / 500;
        if (v !== shown[i]) { shown[i] = v; bars[i].style.transform = "scaleX(" + v + ")"; }
        if (t >= f - 0.02) now = i;
      });
      if (now !== at) {
        at = now;
        steps.forEach(function (b, i) { if (i === now) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      }
    }
    function loop() { paint(); raf = video.paused ? 0 : requestAnimationFrame(loop); }
    function go() { return wanted && seen && !covered; }
    function sync() {
      box.classList.toggle("is-paused", !wanted);
      if (!go()) { video.pause(); return; }
      load().then(function () {
        if (!go() || !video.paused) return;
        var p = video.play();
        if (p) p.catch(function (e) { if (e.name === "NotAllowedError") { wanted = false; sync(); } });
      });
    }
    video.addEventListener("play", function () { if (!raf) loop(); });
    video.addEventListener("seeked", paint);
    playBtn.addEventListener("click", function () { wanted = !wanted; sync(); });
    steps.forEach(function (b) {
      // playing: run from the start of the step; paused: show its clearest frame
      b.addEventListener("click", function () {
        load().then(function () { video.currentTime = wanted ? +b.dataset.from + 0.02 : +b.dataset.still; });
      });
    });
    // it only plays while you can see it: on screen, and not under the next card of the stack
    new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; sync(); }, { threshold: 0.3 }).observe(video);
    var next = cards[cards.indexOf(box.closest(".card")) + 1];
    if (next) new IntersectionObserver(function (e) { covered = e[e.length - 1].intersectionRatio >= 0.7; sync(); }, { threshold: [0, 0.7] }).observe(next);
    sync();
  })();

  /* ---------- no motion: stop here, everything is already visible ---------- */
  if (!motion) {
    window.addEventListener("scroll", function () { onScroll(window.scrollY); }, { passive: true });
    onScroll(window.scrollY);
    root.classList.remove("anim", "is-loading");
    window.__ready = true;
    return;
  }

  G.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  root.classList.add("gsap", "js-theme", "t-dark");
  var bgfx = document.createElement("div");           // the page colour, on a layer of its own (see setTheme)
  bgfx.className = "bgfx";
  bgfx.setAttribute("aria-hidden", "true");
  document.body.insertBefore(bgfx, document.body.firstChild);

  /* ================= helpers ================= */
  // Wraps words (or characters) in spans so they can move. Keeps nested elements such as
  // the EN/FR spans. Only plain spaces split words, so French non-breaking spaces stay put.
  function split(el, mode) {
    var out = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/([ \t\n\r]+)/).forEach(function (part) {
            if (!part) return;
            if (/^[ \t\n\r]+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span");
            if (mode === "chars") {
              w.className = "wc";
              Array.from(part).forEach(function (ch) {
                var c = document.createElement("span");
                c.className = "c";
                c.textContent = ch;
                w.appendChild(c);
                out.push(c);
              });
            } else {
              w.className = mode === "words" ? "w" : "wp";
              var inner = document.createElement("span");
              inner.className = "wi";
              inner.textContent = part;
              w.appendChild(inner);
              out.push(inner);
            }
            frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.nodeName !== "BR") {
          walk(n);
        }
      });
    })(el);
    return out;
  }
  // an element's EN and FR halves, animated separately so neither waits for the other
  function langParts(el) {
    var parts = el.querySelectorAll(":scope > [data-l]");
    return parts.length ? Array.prototype.slice.call(parts) : [el];
  }

  /* ================= smooth scrolling ================= */
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.085 });
    lenis.on("scroll", function (e) { ST.update(); onScroll(e.scroll); });
    G.ticker.add(function (time) { lenis.raf(time * 1000); });
    G.ticker.lagSmoothing(0);
  } else {
    window.addEventListener("scroll", function () { onScroll(window.scrollY); }, { passive: true });
  }
  ST.addEventListener("refresh", measureSections);
  var mm = G.matchMedia();

  /* ================= 02 systems: diagrams that draw themselves ================= */
  var tabs = Array.prototype.slice.call(sysSection.querySelectorAll(".systems__tabs button"));
  var fills = tabs.map(function (t) { return t.querySelector(".systems__fill"); });
  tabs.forEach(function (t, i) { t.addEventListener("click", function () { goTo(panels[i]); }); });

  function prepDiagram(fig) {
    var svg = fig.querySelector("svg");
    // red pulses that run along the wires
    var pulse = document.createElementNS(NS, "g");
    pulse.setAttribute("class", "sch__pulse");
    pulse.setAttribute("aria-hidden", "true");
    svg.querySelectorAll(".sch__wire path:not(.x):not(.chart):not(.bars):not(.thin)").forEach(function (p) {
      var c = document.createElementNS(NS, "path");
      c.setAttribute("d", p.getAttribute("d"));
      pulse.appendChild(c);
    });
    svg.appendChild(pulse);

    var strokes = Array.prototype.filter.call(
      svg.querySelectorAll(".sch__box rect, .sch__wire path"),
      function (el) { return !el.classList.contains("dash") && !el.classList.contains("bars"); }
    );
    strokes.forEach(function (el) {
      var len = el.getTotalLength();
      el.style.strokeDasharray = len + " " + len;
      el.style.strokeDashoffset = len;
    });
    var fades = svg.querySelectorAll(".sch__txt text, .dash, .bars, .dot");
    G.set(fades, { opacity: 0 });
    // arrowheads would show before their wires: park the markers until the wires are drawn
    var marked = Array.prototype.slice.call(svg.querySelectorAll("[marker-end], [marker-start]")).map(function (el) {
      var m = { el: el, end: el.getAttribute("marker-end"), start: el.getAttribute("marker-start") };
      el.removeAttribute("marker-end");
      el.removeAttribute("marker-start");
      return m;
    });
    function restoreMarkers() {
      marked.forEach(function (m) {
        if (m.end) m.el.setAttribute("marker-end", m.end);
        if (m.start) m.el.setAttribute("marker-start", m.start);
      });
    }
    fig._draw = function () {
      if (fig._drawn) return;
      fig._drawn = true;
      G.timeline()
        .to(strokes, { strokeDashoffset: 0, duration: 1.3, ease: "power2.inOut", stagger: 0.035 })
        .to(fades, { opacity: 1, duration: 0.6, stagger: 0.015 }, 0.45)
        .add(restoreMarkers, 0.95);
    };
  }
  panels.forEach(function (p) { prepDiagram(p.querySelector(".sch")); });
  function activate(p) { p.classList.add("is-active"); p.querySelector(".sch")._draw(); }

  // desktop: the four systems slide sideways while the section is pinned
  mm.add("(min-width: 900px)", function () {
    sysSection.classList.add("is-horizontal");
    var pin = sysSection.querySelector(".systems__pin");
    var track = sysSection.querySelector(".systems__track");
    var dist = function () { return track.scrollWidth - window.innerWidth; };
    // each tab fills as you reach its system; the nearest one is marked current
    var shown = [], lastOn = -1;
    function paintTabs(progress) {
      var p = progress * (panels.length - 1), on = Math.round(p);
      fills.forEach(function (f, i) {
        var v = Math.round(G.utils.clamp(0, 1, p - i + 1) * 1000) / 1000;
        if (v !== shown[i]) { shown[i] = v; f.style.transform = "scaleX(" + v + ")"; }
      });
      if (on === lastOn) return;
      lastOn = on;
      tabs.forEach(function (t, i) {
        t.classList.toggle("is-on", i === on);
        if (i === on) t.setAttribute("aria-current", "step"); else t.removeAttribute("aria-current");
      });
    }

    var slide = G.to(track, {
      x: function () { return -dist(); },
      ease: "none",
      scrollTrigger: {
        trigger: pin, start: "top top", end: function () { return "+=" + dist(); },
        pin: true, scrub: 0.8, invalidateOnRefresh: true,
        onUpdate: function (s) { paintTabs(s.progress); }
      }
    });
    pinST = slide.scrollTrigger;
    paintTabs(0);

    ST.create({ trigger: pin, start: "top 65%", onEnter: function () { activate(panels[0]); } });
    panels.forEach(function (p, i) {
      ST.create({
        trigger: p, containerAnimation: slide, start: "left 55%", end: "right 45%",
        onToggle: function (s) {
          p.classList.toggle("is-active", s.isActive);
          if (s.isActive) p.querySelector(".sch")._draw();
        }
      });
      if (i > 0) {
        G.from(p.querySelectorAll(".sys__text > *"), {
          x: 120, opacity: 0, stagger: 0.05, ease: "power3.out",
          scrollTrigger: { trigger: p, containerAnimation: slide, start: "left 90%", end: "left 30%", scrub: true }
        });
      }
    });

    return function () {
      pinST = null;
      sysSection.classList.remove("is-horizontal");
      panels.forEach(function (p) { p.classList.remove("is-active"); });
    };
  });
  // phones: plain vertical list, each diagram draws as it arrives
  mm.add("(max-width: 899px)", function () {
    panels.forEach(function (p) {
      ST.create({ trigger: p, start: "top 72%", onEnter: function () { activate(p); } });
    });
  });

  /* ================= 03 work: cards that stack on top of each other ================= */
  mm.add("(min-width: 900px)", function () {
    cards.forEach(function (card, i) {
      var next = cards[i + 1];
      if (!next) return;
      G.timeline({
        scrollTrigger: { trigger: next, start: "top bottom", end: "top " + (68 + 14 + (i + 1) * 13) + "px", scrub: true }
      })
        .to(card, { scale: 0.9, ease: "none" }, 0)
        .to(card.querySelector(".card__shade"), { opacity: 0.62, ease: "none" }, 0);
    });
  });
  cards.forEach(function (card) {
    var phones = card.querySelectorAll(".card__media--phones img");
    var st = { trigger: card, start: "top bottom", end: "bottom top", scrub: true };
    if (phones.length) {
      var from = [70, 10, 110], to = [-50, -90, -20];
      var k0 = window.innerWidth < 900 ? 0.35 : 1;      // small screens: less drift, so phones stay clear of the text
      phones.forEach(function (img, k) {
        G.fromTo(img, { y: from[k] * k0 }, { y: to[k] * k0, ease: "none", scrollTrigger: st });
      });
    } else if (card.querySelector(".card__media img")) {
      G.fromTo(card.querySelectorAll(".card__media img"), { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: st });
    }
    langParts(card.querySelector(".card__title")).forEach(function (part) {
      G.from(split(part, "words"), {
        yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.06,
        scrollTrigger: { trigger: card, start: "top 70%" }
      });
    });
  });

  /* ================= hero ================= */
  var nameChars = [];
  document.querySelectorAll(".hero__line").forEach(function (l) { nameChars = nameChars.concat(split(l, "chars")); });
  var stretchChars = Array.prototype.slice.call(document.querySelectorAll(".hero__line:first-child .c"));
  G.set(nameChars, { yPercent: 108 });
  G.set(".hero__name", { visibility: "visible" });
  var introEls = document.querySelectorAll(".hero__meta > *, .hero__foot > *");
  var indexEls = document.querySelectorAll(".hero__index-h, .hero__index li");
  G.set(introEls, { opacity: 0, y: 24 });
  G.set(indexEls, { opacity: 0, y: 14 });
  var intro = G.timeline({ paused: true })
    .to(nameChars, { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.05 })
    .to(introEls, { opacity: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.08 }, 0.5)
    .to(indexEls, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.035 }, 0.8);

  var loading = root.classList.contains("is-loading");
  if (loading) window.scrollTo(0, 0);    // the intro always starts from the top of the page
  try { sessionStorage.setItem("seen", "1"); } catch (e) {}
  if (loading) {
    if (lenis) lenis.stop();
    var n = { v: 0 }, out = document.getElementById("loader-n");
    G.timeline({ delay: 0.15 })
      .to(n, { v: 100, duration: 1.35, ease: "power2.inOut", onUpdate: function () { out.textContent = String(Math.round(n.v)).padStart(3, "0"); } })
      .to(".loader__bar span", { scaleX: 1, duration: 1.35, ease: "power2.inOut" }, 0)
      .to(".loader", { yPercent: -100, duration: 1, ease: "expo.inOut" }, "+=0.1")
      .add(function () { intro.play(); }, "-=0.55")
      .add(function () {
        root.classList.remove("is-loading");
        G.set(".loader", { clearProps: "transform" });
        if (lenis) lenis.start();
        ST.refresh();
      });
  } else {
    intro.play();
  }

  // the name drifts up as you leave the hero
  G.to(".hero__name", { yPercent: -16, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  G.to(".hero__foot, .hero__index", { opacity: 0, y: -40, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "35% top", scrub: true } });

  // letters stretch wider as the cursor gets close (Archivo is a variable-width font)
  if (fine) {
    var px = -1e4, py = -1e4, heroOn = true, aim = true, aimY = -1;
    // only "DHIA" reacts: it grows to the right, into empty space, never over the project list
    var widths = stretchChars.map(function () { return 72; }), goals = widths.slice(), written = widths.map(String);
    window.addEventListener("pointermove", function (e) { px = e.clientX; py = e.clientY; aim = true; }, { passive: true });
    document.addEventListener("mouseleave", function () { px = py = -1e4; aim = true; });
    ST.create({ trigger: ".hero", start: "top top", end: "bottom top", onToggle: function (s) { heroOn = s.isActive; } });
    G.ticker.add(function (time, dt) {
      if (!heroOn) return;
      if (aim || aimY !== window.scrollY) {               // the pointer or the letters moved: new goals
        aim = false;
        aimY = window.scrollY;
        var rects = stretchChars.map(function (c) { return c.getBoundingClientRect(); });
        rects.forEach(function (r, i) {
          var dx = px - (r.left + r.width / 2), dy = (py - (r.top + r.height / 2)) * 1.3;
          var k = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 420);
          goals[i] = 72 + k * k * 46;
        });
      }
      var f = 1 - Math.pow(0.88, dt / 16.667);
      stretchChars.forEach(function (c, i) {
        var d = goals[i] - widths[i];
        if (Math.abs(d) < 0.04) { if (d) widths[i] = goals[i]; else return; }
        else widths[i] += d * f;
        var v = widths[i].toFixed(1) + "%";
        if (v !== written[i]) { written[i] = v; c.style.fontStretch = v; }
      });
    });
  }

  /* ================= marquee: speeds up and leans with scroll speed ================= */
  var marquees = [];
  document.querySelectorAll(".marquee").forEach(function (m) {
    var track = m.querySelector(".marquee__track"), dir = +m.dataset.dir || 1, dur = +m.dataset.dur || 30;
    var tw = G.fromTo(track, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, duration: dur, ease: "none", repeat: -1 });
    marquees.push({ tw: tw, skew: G.quickSetter(m, "skewX", "deg") });
  });
  var vGoal = 0, vNow = 0, scrollDir = 1, mqSpeed = 1, mqLean = 0;
  ST.create({
    start: 0, end: "max",
    onUpdate: function (self) { vGoal = self.getVelocity(); scrollDir = self.direction || scrollDir; }
  });
  G.ticker.add(function (time, dt) {
    var k = dt / 16.667;
    vGoal *= Math.pow(0.86, k);                          // dies away once the scrolling stops
    vNow += (vGoal - vNow) * (1 - Math.pow(0.9, k));
    var speed = scrollDir * (1 + Math.min(Math.abs(vNow) / 450, 5));
    var lean = Math.round(G.utils.clamp(-7, 7, -vNow / 300) * 100) / 100;
    if (Math.abs(speed - mqSpeed) < 0.002 && lean === mqLean) return;
    mqSpeed = speed;
    mqLean = lean;
    marquees.forEach(function (o) { o.tw.timeScale(speed); o.skew(lean); });
  });

  /* ================= reveals ================= */
  // big titles: words rise out of a mask
  document.querySelectorAll("[data-split]").forEach(function (el) {
    langParts(el).forEach(function (part) {
      G.from(split(part, "words"), {
        yPercent: 115, duration: 1.15, ease: "expo.out", stagger: 0.07,
        scrollTrigger: { trigger: el, start: "top 86%" }
      });
    });
  });
  G.utils.toArray('[data-reveal="up"]').forEach(function (el) {
    G.from(el, { y: 50, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } });
  });
  // portrait: wipes in from the bottom
  G.utils.toArray('[data-reveal="img"]').forEach(function (el) {
    G.timeline({ scrollTrigger: { trigger: el, start: "top 80%" } })
      .fromTo(el, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.4, ease: "expo.inOut" })
      .from(el.querySelector("img"), { scale: 1.35, duration: 1.8, ease: "expo.out" }, 0.1);
  });
  // about paragraph: words light up as you scroll through it
  document.querySelectorAll(".scrub").forEach(function (p) {
    G.fromTo(split(p, "plain"), { opacity: 0.13 }, {
      opacity: 1, ease: "none", stagger: 0.1,
      scrollTrigger: { trigger: p.parentNode, start: "top 78%", end: "bottom 38%", scrub: true }
    });
  });
  // numbers count up
  document.querySelectorAll(".count").forEach(function (c) {
    var o = { v: 0 }, to = +c.dataset.to;
    c.textContent = "0";
    G.to(o, {
      v: to, duration: 1.6, ease: "power2.out",
      scrollTrigger: { trigger: c, start: "top 90%" },
      onUpdate: function () { c.textContent = Math.round(o.v); }
    });
  });
  // timeline: each rule draws across, then its text rises
  G.utils.toArray(".tl").forEach(function (li) {
    G.timeline({ scrollTrigger: { trigger: li, start: "top 88%" } })
      .fromTo(li, { "--draw": 0 }, { "--draw": 1, duration: 1.2, ease: "expo.inOut" })
      .from(li.children, { yPercent: 60, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 0.15);
  });
  G.utils.toArray(".skill").forEach(function (s, i) {
    G.from(s.querySelectorAll("h3, li"), {
      y: 26, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.045, delay: i * 0.07,
      scrollTrigger: { trigger: ".skills", start: "top 85%" }
    });
  });
  G.from(".contact__mail", { yPercent: 60, opacity: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".contact__mail", start: "top 92%" } });
  G.from(".contact__list li", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.06, scrollTrigger: { trigger: ".contact__list", start: "top 95%" } });
  G.from(split(document.querySelector(".foot__name"), "chars"), {
    yPercent: 100, duration: 1.1, ease: "expo.out", stagger: 0.04,
    scrollTrigger: { trigger: ".foot", start: "top 85%" }
  });

  /* ================= colours change section by section ================= */
  var THEMES = ["dark", "light", "hot"], BG = { dark: "#0B0B0B", light: "#F3F0E8", hot: "#FF4A1C" };
  var theme = "dark", flip = null;
  function setTheme(t) {
    if (t === theme) return;
    theme = t;
    G.to(bgfx, { backgroundColor: BG[t], duration: 0.6, ease: "power2.inOut", overwrite: true });
    // text colours switch in one step, halfway, when the old and new colours both still read
    if (flip) flip.kill();
    flip = G.delayedCall(0.22, function () { THEMES.forEach(function (x) { root.classList.toggle("t-" + x, x === t); }); });
  }
  document.querySelectorAll("[data-theme]").forEach(function (sec) {
    ST.create({
      trigger: sec, start: "top 55%", end: "bottom 55%",
      onToggle: function (s) { if (s.isActive) setTheme(sec.dataset.theme); }
    });
  });

  /* ================= cursor and magnetic links ================= */
  if (fine) {
    root.classList.add("has-cursor");
    var cur = document.querySelector(".cursor"), lab = cur.querySelector(".cursor__label");
    cur.classList.add("is-off");
    var cx = G.quickTo(cur, "x", { duration: 0.22, ease: "power3" });
    var cy = G.quickTo(cur, "y", { duration: 0.22, ease: "power3" });
    window.addEventListener("pointermove", function (e) { cx(e.clientX); cy(e.clientY); cur.classList.remove("is-off"); }, { passive: true });
    document.addEventListener("mouseleave", function () { cur.classList.add("is-off"); });
    document.addEventListener("pointerover", function (e) {
      var t = e.target.closest("[data-cursor], a, button");
      var label = t && t.dataset.cursor ? t.dataset.cursor.split("|")[lang() === "fr" ? 1 : 0] : "";
      cur.classList.toggle("is-big", !!label);
      cur.classList.toggle("is-link", !!t && !label);
      lab.textContent = label;
    });

    document.querySelectorAll("[data-magnetic]").forEach(function (el) {
      var mx = G.quickTo(el, "x", { duration: 0.6, ease: "power3" });
      var my = G.quickTo(el, "y", { duration: 0.6, ease: "power3" });
      var box = null;
      function measure() {
        // centre of the element as laid out, without the pull it already has
        var r = el.getBoundingClientRect();
        box = { x: r.left + r.width / 2 - G.getProperty(el, "x"), y: r.top + r.height / 2 - G.getProperty(el, "y"), sy: window.scrollY };
      }
      el.addEventListener("pointerenter", measure);
      el.addEventListener("pointermove", function (e) {
        if (!box || box.sy !== window.scrollY) measure();
        mx((e.clientX - box.x) * 0.25);
        my((e.clientY - box.y) * 0.35);
      });
      el.addEventListener("pointerleave", function () { box = null; mx(0); my(0); });
    });
  }

  /* ================= keep measurements right ================= */
  langHooks.push(function () { ST.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  window.addEventListener("load", function () { ST.refresh(); });

  window.__ready = true;
})();
