/*
  The moving parts of the site: one wind blows through a sky behind the page, the reeds in the
  header and the landscape pinned to the bottom of the window. Styles are in effects.css.

  Positions are computed from the clock rather than stored, so petals, clouds and birds carry on
  from where they were when you move to another page.
*/
(function () {
  "use strict";
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var still = function () { return root.getAttribute("data-motion") === "off"; };
  var dark = function () { return root.getAttribute("data-theme") === "dark"; };
  // Pausing stops this clock and playing starts it again from the same moment, on this page and the
  // next, so everything freezes where it is and carries on from there.
  var lag = 0, stopped = null;
  try { var kept = JSON.parse(localStorage.getItem("clock")) || {}; lag = kept.lag || 0; stopped = kept.stopped || null; } catch (e) {}
  function setClock() {
    var now = Date.now() / 1000;
    if (still()) { if (stopped === null) stopped = now - lag; }
    else if (stopped !== null) { lag = now - stopped; stopped = null; }
    try { localStorage.setItem("clock", JSON.stringify({ lag: lag, stopped: stopped })); } catch (e) {}
  }
  setClock();
  var clock = function () { return (stopped === null ? Date.now() / 1000 - lag : stopped) % 1e6; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var wrap = function (v, n) { return ((v % n) + n) % n; };

  // repeatable random numbers, so every page draws the same sky
  function seeded(s) {
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- colours, always taken from the page's own three variables ---- */
  var C = {};
  function hex(v) {
    v = v.trim().slice(1);
    if (v.length === 3) v = v.replace(/./g, "$&$&");
    return [0, 2, 4].map(function (i) { return parseInt(v.substr(i, 2), 16); });
  }
  function mix(a, b, p) {
    return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * p); }).join(",") + ")";
  }
  function readColours() {
    var css = getComputedStyle(root), white = [255, 255, 255];
    var bg = hex(css.getPropertyValue("--background"));
    var fg = hex(css.getPropertyValue("--foreground"));
    var ac = hex(css.getPropertyValue("--accent"));
    var d = dark();
    C = {
      dark: d,
      accent: mix(ac, ac, 0),
      petals: [mix(ac, ac, 0), mix(ac, white, 0.35)],
      cloud: d ? mix(bg, ac, 0.1) : mix(bg, white, 0.42),
      star: fg.join(","),
      far: mix(bg, ac, d ? 0.12 : 0.16),
      mid: mix(bg, ac, d ? 0.22 : 0.3),
      near: mix(bg, ac, d ? 0.36 : 0.5),
      blade: mix(bg, ac, d ? 0.5 : 0.7),
      leaf: mix(ac, bg, d ? 0.2 : 0),
      leafLight: mix(ac, d ? ac : white, d ? 0 : 0.3),
      leafDark: mix(ac, d ? bg : fg, d ? 0.42 : 0.25),
      trunk: mix(ac, d ? bg : fg, d ? 0.6 : 0.6),
      wall: mix(bg, ac, d ? 0.42 : 0.12),
      roof: mix(ac, d ? bg : fg, d ? 0.35 : 0.2),
      window: d ? "#eec35e" : mix(ac, bg, 0.35),
      smoke: mix(bg, ac, 0.24),
      bird: d ? mix(fg, ac, 0.45) : mix(ac, fg, 0.55),
      bg: mix(bg, bg, 0),
      peak: mix(bg, ac, d ? 0.09 : 0.13),
      peakDark: mix(bg, ac, d ? 0.05 : 0.2),
      snow: d ? mix(bg, fg, 0.3) : mix(bg, white, 0.6),
      pine: mix(bg, ac, d ? 0.3 : 0.44),
      path: d ? mix(bg, fg, 0.26) : mix(bg, white, 0.22),
      water: d ? mix(bg, [96, 122, 190], 0.42) : mix(bg, [120, 178, 214], 0.62),
      glint: d ? mix(bg, fg, 0.6) : mix(bg, white, 0.75),
      wood: mix(ac, d ? bg : fg, 0.5),
      gold: "#eec35e"
    };
  }

  /* ---- the wind: 0 is calm, about 1 is a strong gust. x is in screen pixels ---- */
  // clicking the windmill adds a gale, which dies down by itself
  var gale = 0;
  function wind(t, x) {
    var swell = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.13 + 1);
    var gust = Math.pow(0.5 + 0.5 * Math.sin(t * 0.9 - x * 0.006), 3);
    return 0.12 + 0.3 * swell + 0.6 * swell * gust + gale * (0.8 + 0.3 * Math.sin(t * 9 - x * 0.02));
  }

  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0 };

  function sprite(ctx, rows, x, y, size) {
    for (var r = 0; r < rows.length; r++)
      for (var c = 0; c < rows[r].length; c++)
        if (rows[r][c] === "#") ctx.fillRect(x + c * size, y + r * size, size, size);
  }

  /* ================= sky ================= */
  var PETAL = [[" ##", "###", "## "], ["###", "## "], ["## ", "###", " ##"], [" # ", " ##"]];
  var FLAP = [["#   #", " # # ", "  #  "], ["     ", "## ##", "  #  "]];
  var CLOUD = [
    ["      ####        ", "    ########  ##  ", "  ############### ", "##################", " ################ "],
    ["     ###      ", "  ######## #  ", " ############ ", "##############"],
    ["   ####   ", " ######## ", "##########"]
  ];

  function Sky() {
    var el = document.createElement("canvas");
    el.className = "sky";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
    var ctx = el.getContext("2d"), W = 0, H = 0, left = 0, right = 0;
    var rnd = seeded(5293), petals = [], stars = [], clouds = [], loose = [], wishes = [], called = -99, i;

    for (i = 0; i < 30; i++) petals.push({
      x: rnd() * 1e4, y: rnd() * 1e4, vx: 14 + rnd() * 22, vy: 12 + rnd() * 16,
      sway: 10 + rnd() * 26, beat: 0.4 + rnd() * 0.7, ph: rnd() * 6.28,
      size: rnd() < 0.3 ? 4 : 3, tone: rnd() < 0.6 ? 0 : 1, ox: 0, oy: 0, px: 0, py: 0
    });
    for (i = 0; i < 130; i++) stars.push({ x: rnd(), y: rnd(), big: rnd() < 0.12, ph: rnd() * 6.28, sp: 0.5 + rnd() * 1.4 });
    for (i = 0; i < 6; i++) clouds.push({ x: rnd() * 1e4, y: 0.03 + rnd() * 0.62, v: 3 + rnd() * 5, kind: i % 3, size: 5 + Math.floor(rnd() * 3) });

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      el.width = W * dpr; el.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var box = $(".content").getBoundingClientRect();
      left = box.left; right = box.right;
    }
    // everything is quieter behind the text column than in the margins
    function quiet(x) {
      var inside = Math.min(x - left, right - x);
      return 1 - 0.68 * clamp((inside + 50) / 80, 0, 1);
    }

    function drawStars(t, scroll) {
      var near = [];
      stars.forEach(function (s, k) {
        if (k > W * H / 7000) return;
        var x = s.x * W, y = wrap(s.y * H - scroll * 0.04, H);
        var a = (0.35 + 0.35 * Math.sin(t * s.sp + s.ph)) * quiet(x) + 0.05;
        ctx.fillStyle = "rgba(" + C.star + "," + a.toFixed(3) + ")";
        ctx.fillRect(x, y, 2, 2);
        if (s.big) { ctx.fillRect(x - 2, y, 6, 2); ctx.fillRect(x, y - 2, 2, 6); }
        if (Math.hypot(x - pointer.x, y - pointer.y) < 170) near.push([x + 1, y + 1]);
      });
      // stars around the pointer join up into a constellation
      ctx.setLineDash([2, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C.accent;
      for (var a = 0; a < near.length; a++) for (var b = a + 1; b < near.length; b++) {
        var d = Math.hypot(near[a][0] - near[b][0], near[a][1] - near[b][1]);
        if (d > 130) continue;
        ctx.globalAlpha = Math.min(1, (1 - d / 130) * 2.2) * quiet((near[a][0] + near[b][0]) / 2);
        ctx.beginPath(); ctx.moveTo(near[a][0], near[a][1]); ctx.lineTo(near[b][0], near[b][1]); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // one shooting star about every 19 seconds, plus any the telescope has found
      var n = Math.floor(t / 19);
      shoot((t - n * 19) / 0.9, n);
      wishes = wishes.filter(function (w) { return t - w.at < 1; });
      wishes.forEach(function (w) { shoot((t - w.at) / 0.9, w.seed); });
    }
    function shoot(p, seed) {
      if (p < 0 || p > 1) return;
      var r = seeded(seed), sx = r() * W * 0.8, sy = r() * H * 0.45;
      for (var k = 0; k < 14; k++) {
        var q = p - k * 0.022;
        if (q < 0) break;
        ctx.fillStyle = "rgba(" + C.star + "," + ((1 - k / 14) * (1 - p) * 0.9 * quiet(sx + q * 260)).toFixed(3) + ")";
        ctx.fillRect(sx + q * 260, sy + q * 120, 3, 3);
      }
    }

    function drawFlock(t) {
      var p = (t % 48) / 26;                       // a flock crosses for 26s, then the sky rests
      if (t - called < 14) p = (t - called) / 14;    // the telescope calls one over
      if (p > 1 || C.dark) return;
      var r = seeded(Math.floor(t / 48)), y0 = H * (0.12 + r() * 0.35);
      ctx.fillStyle = C.bird;
      [[0, 0], [-34, -16], [-30, 20], [-70, -30], [-64, 36]].forEach(function (o, k) {
        var x = -40 + p * (W + 160) + o[0], y = y0 + o[1] + Math.sin(t * 0.8 + k) * 7 - p * 50;
        ctx.globalAlpha = 0.6 * quiet(x);
        sprite(ctx, FLAP[Math.floor(t * 4 + k * 0.7) % 2], x, y, 2);
      });
      ctx.globalAlpha = 1;
    }

    function drawPetals(t, dt) {
      var count = clamp(Math.round(W / 46), 9, 30);
      if (C.dark) count = Math.round(count / 3);
      for (var k = 0; k < count; k++) {
        var p = petals[k];
        var x = wrap(p.x + p.vx * t + Math.sin(t * p.beat + p.ph) * p.sway, W + 40) - 20 + p.ox;
        var y = wrap(p.y + p.vy * t + Math.cos(t * p.beat * 1.3 + p.ph) * p.sway * 0.5, H + 40) - 20 + p.oy;
        // the pointer drags the air along with it
        var d = Math.hypot(x - pointer.x, y - pointer.y);
        if (dt && d < 130) {
          p.px += pointer.vx * (1 - d / 130) * 0.16;
          p.py += pointer.vy * (1 - d / 130) * 0.16;
        }
        p.px = clamp((p.px - p.ox * 0.5 * dt) * Math.exp(-1.6 * dt), -420, 420);
        p.py = clamp((p.py - p.oy * 0.5 * dt) * Math.exp(-1.6 * dt), -420, 420);
        p.ox += p.px * dt; p.oy += p.py * dt;
        ctx.globalAlpha = 0.6 * quiet(x);
        ctx.fillStyle = C.petals[p.tone];
        sprite(ctx, PETAL[Math.floor(t * p.beat * 2.2 + p.ph) % 4], x, y, p.size);
      }
      ctx.globalAlpha = 1;
    }

    return {
      resize: resize,
      // birds startled out of the tree fly off up here
      release: function (x, y, dir) { loose.push({ x: x, y: y, dir: dir, age: 0, lift: 90 + Math.random() * 70 }); },
      // the telescope: shooting stars at night, a passing flock by day
      look: function (t) {
        if (C.dark) for (var k = 0; k < 6; k++) wishes.push({ at: t + k * 0.28, seed: Math.floor(Math.random() * 1e6) });
        else if (t - called > 14) called = t;
      },
      gust: function () {
        petals.forEach(function (p, k) { var a = k * 2.4; p.px += Math.cos(a) * 60 + 60; p.py += Math.sin(a) * 60 - 30; });
      },
      draw: function (t, dt) {
        var scroll = window.scrollY;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = C.cloud;
        clouds.forEach(function (c, k) {
          if (W < 700 && k > 2) return;
          var w = CLOUD[c.kind][0].length * c.size;
          var x = Math.round(wrap(c.x + c.v * t, W + w * 2) - w);
          ctx.globalAlpha = quiet(x + w / 2);
          sprite(ctx, CLOUD[c.kind], x, Math.round(c.y * H - (scroll * 0.05) % H), c.size);
        });
        ctx.globalAlpha = 1;
        if (C.dark) drawStars(t, scroll);
        drawFlock(t);
        drawPetals(t, dt);
        ctx.fillStyle = C.bird;
        loose = loose.filter(function (b) { return b.age < 7; });
        loose.forEach(function (b, k) {
          b.age += dt;
          sprite(ctx, FLAP[Math.floor(b.age * 7 + k) % 2], b.x + b.dir * b.age * 120, b.y - b.lift * b.age - 12 * b.age * b.age, 3);
        });
      }
    };
  }

  /* ================= header reeds ================= */
  function Reeds() {
    var logo = $(".header__logo");
    if (!logo) return null;
    var el = document.createElement("canvas");
    el.className = "header__reeds";
    el.setAttribute("aria-hidden", "true");
    logo.classList.add("has-reeds");
    logo.appendChild(el);
    var ctx = el.getContext("2d"), W = 0, H = 34, reeds = [], box;
    return {
      resize: function () {
        var dpr = Math.min(window.devicePixelRatio || 1, 2), b = el.getBoundingClientRect();
        box = { left: b.left, top: b.top + window.scrollY };        // where it sits on the page
        W = b.width;
        el.width = W * dpr; el.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.max(0, Math.floor((W - 12) / 10));
        while (reeds.length < n) reeds.push({ b: null, v: 0 });
        reeds.length = n;
      },
      draw: function (t, dt) {
        if (window.scrollY > box.top + H) return;
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 2;
        var over = Math.abs(pointer.y + window.scrollY - box.top - H / 2) < 34;
        reeds.forEach(function (r, k) {
          var x = 9 + k * 10;
          if (r.b === null) r.b = wind(t, x * 2) * 13;                   // start out already leaning
          var d = Math.abs(pointer.x - box.left - x);
          if (over && d < 46) r.v += pointer.vx * (1 - d / 46) * 2.6 * Math.min(dt * 60, 2);
          r.v += ((wind(t, x * 2) * 13 - r.b) * 60 - r.v * 3.4) * dt;     // a loose spring
          r.b = clamp(r.b + r.v * dt, -26, 26);
          ctx.beginPath();
          ctx.moveTo(x, H);
          ctx.quadraticCurveTo(x, H * 0.45, x + r.b, r.b * r.b / 70);      // bent reeds are shorter
          ctx.stroke();
        });
      }
    };
  }

  /* ================= landscape ================= */
  // Back to front: snowy peaks, a pine ridge, a hill with a windmill, house and pond, then the
  // near slope with the tree. Everything is placed as a share of the width, so phones get it too.
  function World(sky) {
    var el = $(".world");
    if (!el) return null;
    var CELL = 2, ROWS = 88, cols = 0, ctx = el.getContext("2d");
    var land = document.createElement("canvas"), lctx = land.getContext("2d");
    var seen = true, last = -1, tree, house, mill, pond, scope, blades = [], leaves = [];
    var perches = [[-11, -39], [2, -46], [14, -40]].map(function (p) { return { x: p[0], y: p[1], away: -99 }; });
    var BLOBS = [[0, -30, 12], [-13, -24, 9], [13, -25, 10], [-7, -36, 9], [8, -37, 9]];
    // what a click has set going; times are clock seconds
    var act = { shake: -99, spin: 0, turn: 0, light: null, fish: -99, cat: -99, look: -99 };
    var ripples = [], bits = [], planted = [], flies = [], hot = null, lastT = 0;
    try { planted = JSON.parse(sessionStorage.getItem("flowers")) || []; } catch (e) {}
    var FISH = ["## ### ", " ######", "## ### "];
    var CAT = [["#     # #", "#     ###", " ########", " ######  ", " #  # #  "], ["#     # #", " #    ###", " ########", " ######  ", "  # #  # "]];
    var CATSIT = [" # # ", " ### ", " ### ", "  ## ", " ### ", "####  ", "#### #", "######"];
    var PERCHED = ["  ## ", " ####", "#### ", " ##  "];

    function far(x) { return Math.round(43 + 5 * Math.sin(x / 42 + 1) + 2.5 * Math.sin(x / 17)); }
    function mid(x) { return Math.round(56 + 4 * Math.sin(x / 34 + 4) + 1.6 * Math.sin(x / 13 + 2)); }
    function near(x) { return Math.round(74 + 2.4 * Math.sin(x / 49 + 0.6) + 1.2 * Math.sin(x / 15)); }
    function dot(c, x, y, w, h) { c.fillRect(Math.round(x), Math.round(y), w || 1, h || 1); }

    function pine(x, y, h, colour) {
      lctx.fillStyle = colour;
      dot(lctx, x, y - 1, 1, 3);
      for (var k = 0; k < h; k++) {
        var w = Math.floor((k % 4) * 0.6 + k * 0.28);        // three or four tiers, wider downwards
        dot(lctx, x - w, y - h + k, w * 2 + 1, 1);
      }
    }

    function peaks(rnd) {
      var list = [], x, k;
      for (x = -10; x < cols + 40; x += 26 + rnd() * 46) list.push([x, Math.min(32, 10 + rnd() * rnd() * 26 + rnd() * 8)]);
      for (x = 0; x < cols; x++) {
        var best = -99, side = 0, tall = 0;
        for (k = 0; k < list.length; k++) {
          var h = list[k][1] - Math.abs(x - list[k][0]) * 0.8;
          if (h > best) { best = h; side = x - list[k][0]; tall = list[k][1]; }
        }
        if (best < -8) continue;
        var top = Math.round(40 - best + Math.sin(x * 1.7) * 0.8);
        var lit = side < Math.sin(top) * 2;
        lctx.fillStyle = lit ? C.peak : C.peakDark;
        dot(lctx, x, top, 1, ROWS - top);
        var cap = Math.round(best - tall * 0.6 - 2 + Math.sin(x * 2.3) * 2);      // jagged snow line
        if (cap > 0) {
          lctx.fillStyle = C.snow;
          for (k = 0; k < cap; k++) if (lit || (x + k) % 2) dot(lctx, x, top + k);
        }
      }
    }

    function hill(ridge, colour, shade, from, to) {
      for (var x = 0; x < cols; x++) {
        var y = ridge(x);
        lctx.fillStyle = colour;
        dot(lctx, x, y, 1, ROWS - y);
        lctx.fillStyle = shade;
        lctx.globalAlpha = 0.35;
        for (var k = from; k < to; k++) if ((x + y + k) % 2 === 0 && (k > from + 4 || (x + k) % 4 === 0)) dot(lctx, x, y + k);
        lctx.globalAlpha = 1;
      }
    }

    function paintHouse() {
      var x = house.x, y = house.y, k;
      lctx.fillStyle = C.roof; dot(lctx, x + 12, y - 20, 3, 7);
      lctx.fillStyle = C.leafDark; dot(lctx, x + 11, y - 21, 5, 1);
      lctx.fillStyle = C.wall; dot(lctx, x, y - 10, 18, 13);
      lctx.fillStyle = C.mid; for (k = -8; k < 2; k += 3) dot(lctx, x, y + k, 18, 1);
      for (k = 0; k < 8; k++) {
        lctx.fillStyle = C.roof; dot(lctx, x + 5 - k, y - 18 + k, 8 + k * 2, 1);
        lctx.fillStyle = C.leafDark; for (var s = x + 5 - k + (k % 2) * 2; s < x + 13 + k; s += 4) dot(lctx, s, y - 18 + k);
      }
      lctx.fillStyle = C.wood; dot(lctx, x + 3, y - 5, 4, 8);
      lctx.fillStyle = C.gold; dot(lctx, x + 5, y - 1);
      lctx.fillStyle = C.wood; dot(lctx, x + 10, y - 7, 6, 6);
      lctx.fillStyle = C.window; dot(lctx, x + 11, y - 6, 4, 4);
      lctx.fillStyle = C.wood; dot(lctx, x + 13, y - 6, 1, 4);
      lctx.fillStyle = C.path; dot(lctx, x + 2, y + 3, 6, 1);
      // fence on both sides
      [[-17, -2], [20, 34]].forEach(function (f) {
        lctx.fillStyle = C.wall;
        for (var k = f[0]; k <= f[1]; k++) {
          var g = mid(x + k);
          if (k % 4 === 0) dot(lctx, x + k, g - 4, 1, 5); else { dot(lctx, x + k, g - 3); dot(lctx, x + k, g - 1); }
        }
      });
      // the path down to the near slope
      lctx.fillStyle = C.path;
      for (k = y + 4; k < ROWS; k++) {
        var d = k - y - 4;
        dot(lctx, x + 3 - Math.sin(d / 6) * 5 - d * 0.35, k, 3 + Math.floor(d / 7), 1);
      }
    }

    function paintMill() {
      for (var k = 0; k < 20; k++) {
        var w = 2 + Math.floor(k / 6);
        lctx.fillStyle = C.dark ? C.wall : C.snow; dot(lctx, mill.x - w, mill.y - 20 + k, w * 2 + 1, 1);
        lctx.fillStyle = C.pine; dot(lctx, mill.x + w - 1, mill.y - 20 + k, 2, 1);
      }
      lctx.fillStyle = C.roof;
      dot(lctx, mill.x - 1, mill.y - 23, 3, 1); dot(lctx, mill.x - 2, mill.y - 22, 5, 1); dot(lctx, mill.x - 3, mill.y - 21, 7, 1);
      lctx.fillStyle = C.wood; dot(lctx, mill.x - 1, mill.y - 4, 3, 5);
      lctx.fillStyle = C.window; dot(lctx, mill.x - 1, mill.y - 11, 2, 2);
    }

    function paintTrunk() {
      var x = tree.x, y = tree.y, b;
      lctx.fillStyle = C.trunk;
      dot(lctx, x - 2, y - 22, 5, 24);
      dot(lctx, x - 4, y, 9, 2); dot(lctx, x - 6, y + 2, 4, 1); dot(lctx, x + 3, y + 2, 5, 1);
      for (b = 0; b < 9; b++) { dot(lctx, x - 3 - b, y - 14 - b, 3, 2); dot(lctx, x + 2 + b, y - 15 - b, 3, 2); }
      lctx.fillStyle = C.wood;
      for (b = 0; b < 22; b += 3) dot(lctx, x - 1 + (b % 2), y - 21 + b, 1, 2);
      dot(lctx, x + 1, y - 9, 1, 2);
    }

    function paintScope() {
      var x = scope.x, y = scope.y - 6, k;
      lctx.fillStyle = C.trunk;
      for (k = 0; k < 15; k++) { dot(lctx, x - k * 0.45, y - 8 + k); dot(lctx, x + k * 0.45, y - 8 + k); }
      dot(lctx, x, y - 8, 1, 12);
      lctx.fillStyle = C.leaf;
      for (k = -5; k < 8; k++) dot(lctx, x + k, y - 10 - Math.round(k * 0.6), 2, k > 3 ? 4 : 3);
      lctx.fillStyle = C.gold; dot(lctx, x + 8, y - 15, 1, 4);
    }

    function paintLand() {
      var rnd = seeded(1923), x, k;
      lctx.clearRect(0, 0, cols, ROWS);
      peaks(rnd);
      hill(far, C.far, C.mid, 5, 14);
      for (x = 2; x < cols; x += 2 + Math.floor(rnd() * rnd() * 26)) pine(x, far(x) + 1, 5 + Math.floor(rnd() * 6), C.mid);
      hill(mid, C.mid, C.near, 7, 17);
      for (x = 5; x < cols; x += 6 + Math.floor(rnd() * 24)) {
        if (Math.abs(x - mill.x) < 12 || (x > house.x - 5 && x < house.x + 24) || Math.abs(x - pond.x) < pond.r) continue;
        pine(x, mid(x) + 1, 10 + Math.floor(rnd() * 7), C.pine);
      }
      paintMill();
      paintHouse();
      // pond, with a lighter bank and a few rushes
      for (k = -5; k <= 5; k++) {
        var w = Math.round(pond.r * Math.sqrt(1 - k * k / 30));
        lctx.fillStyle = C.path; dot(lctx, pond.x - w - 1, pond.y + k, w * 2 + 3, 1);
        if (Math.abs(k) < 5) { lctx.fillStyle = C.water; dot(lctx, pond.x - w + 1, pond.y + k, w * 2 - 1, 1); }
      }
      lctx.fillStyle = C.blade;
      for (k = 0; k < 6; k++) dot(lctx, pond.x - pond.r - 1 + k * 2, pond.y - 5 + (k % 3), 1, 6 - (k % 3));
      hill(near, C.near, C.blade, 5, 14);
      // stones and flowers on the near slope
      for (x = 3; x < cols; x += 5 + Math.floor(rnd() * 13)) {
        var y = near(x) + 3 + Math.floor(rnd() * 8), pick = rnd();
        if (pick < 0.2) {
          lctx.fillStyle = C.mid; dot(lctx, x, y, 4, 2); dot(lctx, x + 1, y - 1, 2, 1);
          lctx.fillStyle = C.path; dot(lctx, x + 1, y - 1, 1, 1);
        } else {
          lctx.fillStyle = C.blade; dot(lctx, x, y, 1, 3);
          lctx.fillStyle = pick < 0.5 ? C.snow : pick < 0.8 ? C.leaf : C.gold;
          dot(lctx, x - 1, y - 1, 3, 1); dot(lctx, x, y - 2, 1, 3);
          lctx.fillStyle = pick < 0.8 ? C.gold : C.snow; dot(lctx, x, y - 1);
        }
      }
      if (scope) paintScope();
      paintTrunk();
      // the leafy clumps are drawn once each, then only moved
      leaves = [[C.leafDark, 0, 0, 0], [C.leaf, -1, -2, -1.2], [C.leafLight, -3, -4, -5.5]].map(function (tone, layer) {
        return BLOBS.map(function (b) {
          var c = document.createElement("canvas"), g = c.getContext("2d"), R = b[2], r = R + tone[3];
          c.width = c.height = R * 2 + 1;
          g.fillStyle = tone[0];
          for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) {
            var d = Math.hypot(x, y);
            if (d > r + 0.3 || (layer && d > r - 2 && (x + y) & 1)) continue;
            g.fillRect(x + R, y + R, 1, 1);
          }
          return { c: c, x: tone[1] - R, y: tone[2] - R };
        });
      });
    }

    function resize() {
      CELL = el.clientHeight / ROWS;                 // the height is set in effects.css
      cols = Math.ceil(el.clientWidth / CELL);
      el.width = land.width = cols; el.height = land.height = ROWS;
      var at = function (share, ridge, off) { var x = Math.round(cols * share); return { x: x, y: ridge(x + (off || 0)) }; };
      tree = at(0.19, near);
      house = at(cols < 200 ? 0.77 : 0.74, mid, 8);
      mill = at(cols < 200 ? 0.55 : 0.4, mid);
      pond = { x: Math.round(cols * (cols < 200 ? 0.5 : 0.55)), y: 65, r: cols < 200 ? 16 : cols < 300 ? 22 : 30 };
      scope = cols > 230 ? at(0.92, near) : null;
      var rnd = seeded(77); blades = [];
      for (var x = 0; x < cols; x += 1 + Math.floor(rnd() * 4)) blades.push({ x: x, h: 2 + Math.floor(rnd() * 5), b: null });
      paintLand(); last = -1;
    }

    function drawMill(t) {
      var turn = t * 0.8 + act.turn, hx = mill.x, hy = mill.y - 18;
      for (var a = 0; a < 4; a++) {
        var c = Math.cos(turn + a * Math.PI / 2), s = Math.sin(turn + a * Math.PI / 2);
        for (var r = 1; r < 14; r++) {
          ctx.fillStyle = C.wood; dot(ctx, hx + c * r, hy + s * r);
          if (r < 4) continue;
          ctx.fillStyle = C.snow;                             // canvas sail along one edge
          dot(ctx, hx + c * r - s * 1.5, hy + s * r + c * 1.5); dot(ctx, hx + c * r - s * 2.4, hy + s * r + c * 2.4);
        }
      }
      ctx.fillStyle = C.gold; dot(ctx, hx, hy);
    }

    function drawWater(t) {
      ctx.fillStyle = C.glint;
      for (var k = 0; k < pond.r / 2; k++) {
        var row = (k * 3) % 7 - 3, half = pond.r * Math.sqrt(1 - row * row / 30) - 5;
        var x = Math.sin(k * 2.7) * half + Math.sin(t * 0.5 + k) * 2;
        ctx.globalAlpha = 0.25 + 0.6 * Math.max(0, Math.sin(t * 1.1 + k * 1.7));
        dot(ctx, pond.x + x, pond.y + row, 2 + k % 3, 1);
      }
      ctx.globalAlpha = 1;
    }

    function drawTree(t) {
      var lean = wind(t, tree.x * CELL);
      // a swing under the right-hand branch
      var since = t - act.shake, jolt = since >= 0 && since < 2.5 ? Math.exp(-since * 1.8) : 0;
      var a = Math.sin(t * 1.5) * (0.1 + lean * 0.28) + Math.sin(since * 4) * jolt * 1.1;
      ctx.fillStyle = C.trunk;
      for (var k = 0; k < 16; k++) { dot(ctx, tree.x + 13 + Math.sin(a) * k, tree.y - 20 + k); dot(ctx, tree.x + 18 + Math.sin(a) * k, tree.y - 20 + k); }
      ctx.fillStyle = C.wood; dot(ctx, tree.x + 12 + Math.sin(a) * 16, tree.y - 4, 8, 1);
      BLOBS.forEach(function (b, k) { b.s = Math.round(lean * 3 * (-b[1] / 37) + 0.6 * Math.sin(t * 1.7 + k) + Math.sin(since * 26 + k) * jolt * 3); });
      leaves.forEach(function (layer) {
        layer.forEach(function (l, k) { var b = BLOBS[k]; ctx.drawImage(l.c, tree.x + b[0] + b.s + l.x, tree.y + b[1] + l.y); });
      });
    }

    function draw(t, dt, force) {
      var frame = Math.floor(t * 14);               // pixel art moves at a pixel-art frame rate
      if (!force && (!seen || frame === last)) return;
      last = frame;
      var box = el.getBoundingClientRect();
      var px = (pointer.x - box.left) / CELL, py = (pointer.y - box.top) / CELL, k;
      ctx.clearRect(0, 0, cols, ROWS);
      ctx.drawImage(land, 0, 0);
      var dt14 = clamp(t - lastT, 0, 0.12); lastT = t;
      act.turn += act.spin * dt14; act.spin *= Math.exp(-0.55 * dt14);
      drawLights();

      ctx.fillStyle = C.smoke;
      for (k = 0; k < 6; k++) {
        var s = wrap(t * 0.13 + k / 6, 1), w = s < 0.3 ? 2 : s < 0.7 ? 3 : 4;
        ctx.globalAlpha = 1 - s;
        dot(ctx, house.x + 12 + s * s * 22, house.y - 24 - s * 24, w, w);
      }
      ctx.globalAlpha = 1;
      drawMill(t);
      drawWater(t);
      drawPond(t);
      drawPlanted(t);
      drawCat(t);
      drawTree(t);
      drawBits(t, dt14);

      // petals coming off the tree
      for (k = 0; k < 14; k++) {
        var f = wrap(t * (0.06 + (k % 3) * 0.013) + k * 0.37, 1);
        var fx = tree.x - 14 + (k * 5) % 29 + f * (30 + (k * 7) % 50) + Math.sin(t * 1.5 + k) * 2;
        var fy = tree.y - 30 + (k * 3) % 13 + f * 36;
        if (fy > near(fx) + 5) continue;
        ctx.fillStyle = k % 2 ? C.leaf : C.leafLight;
        dot(ctx, fx, fy, Math.sin(t * 3 + k) > 0 ? 2 : 1, 1);
      }

      // birds in the tree; shake it and they leave, then drift back
      if (!still() && t - act.shake >= 0 && t - act.shake < 0.3) perches.forEach(function (b, n) {
        if (t - b.away < 12) return;
        b.away = t + n * 0.12;
        sky.release(box.left + (tree.x + b.x) * CELL, box.top + (tree.y + b.y) * CELL, n % 2 ? -1 : 1);
      });
      perches.forEach(function (b, n) {
        var gone = t - b.away, x = tree.x + b.x, y = tree.y + b.y;
        ctx.fillStyle = C.bird;
        if (gone >= 0 && gone < 9 + n) return;
        if (gone >= 0 && gone < 10.4 + n) {
          var q = (gone - 9 - n) / 1.4, e = (1 - q) * (1 - q);
          sprite(ctx, FLAP[frame % 4 < 2 ? 0 : 1], Math.round(x - e * 50), Math.round(y - e * (y + 4)), 1);
        } else sprite(ctx, PERCHED, x, y - (Math.sin(t * 0.9 + n * 2.1) > 0.96 ? 1 : 0), 1);
      });

      // grass bends with the wind and parts around the pointer
      ctx.fillStyle = C.blade;
      blades.forEach(function (g) {
        var y = near(g.x), d = g.x - px;
        var push = py > 52 && py < ROWS && Math.abs(d) < 12 ? (d < 0 ? -1 : 1) * (1 - Math.abs(d) / 12) * 4 : 0;
        if (g.b === null) g.b = wind(t, g.x * CELL) * 2.6;
        else if (!still()) g.b += (wind(t, g.x * CELL) * 2.6 + push - g.b) * 0.5;
        for (var j = 0; j < g.h; j++) dot(ctx, g.x + g.b * (j / 4), y - 1 - j);
      });

      // butterflies by day, fireflies by night; both come to the pointer when it is down here
      var visit = !still() && px > 0 && px < cols && py > 0 && py < ROWS;
      for (k = 0; k < (C.dark ? 22 : 4); k++) {
        var f0 = flies[k] || (flies[k] = {});
        var hx = wrap(0.18 + k * 0.618 + (C.dark ? 0 : t * 0.004), 1) * cols + Math.sin(t * 0.5 + k * 2) * 9;
        var hy = 62 + Math.sin(t * 0.7 + k * 2) * 8;
        var near2 = visit && (C.dark || Math.abs(hx - px) < 140);
        if (near2) { hx = px + Math.cos(t * (0.9 + k * 0.06) + k * 2.4) * (6 + k % 5 * 3); hy = py + Math.sin(t * (1.1 + k * 0.05) + k * 2.4) * (4 + k % 4 * 2); }
        if (f0.x === undefined || Math.abs(f0.x - hx) > cols * 0.6) { f0.x = hx; f0.y = hy; }
        if (!still()) { f0.x += (hx - f0.x) * (near2 ? 0.07 : 0.05); f0.y += (hy - f0.y) * (near2 ? 0.07 : 0.05); }
        if (C.dark) {
          ctx.globalAlpha = clamp(Math.sin(t * (0.7 + k * 0.05) + k * 1.9) + (near2 ? 0.5 : 0), 0, 1);
          ctx.fillStyle = C.gold; dot(ctx, f0.x, f0.y);
          continue;
        }
        var bx = Math.round(f0.x), by = Math.round(f0.y + Math.sin(t * 4 + k) * 1.5), open = (frame + k) % 4 < 2;
        ctx.fillStyle = k % 2 ? C.gold : C.leaf;
        if (open) { dot(ctx, bx - 2, by - 1, 2, 2); dot(ctx, bx + 1, by - 1, 2, 2); } else { dot(ctx, bx - 1, by - 2, 1, 2); dot(ctx, bx + 1, by - 2, 1, 2); }
        ctx.fillStyle = C.trunk; dot(ctx, bx, by - 1, 1, 2);
      }
      ctx.globalAlpha = 1;

      // a few sparkles show that the thing under the pointer does something
      if (hot && !still()) for (k = 0; k < 5; k++) {
        var tw = wrap(t * 1.3 + k * 0.37, 1);
        ctx.fillStyle = C.gold; ctx.globalAlpha = Math.sin(tw * Math.PI);
        var qx = hot.x + Math.cos(k * 2.5) * (hot.w + 2), qy = hot.y + Math.sin(k * 2.5) * (hot.h + 2);
        dot(ctx, qx - 1, qy, 3, 1); dot(ctx, qx, qy - 1, 1, 3);
      }
      ctx.globalAlpha = 1;
    }

    /* ---- things that react ---- */
    function lit() { return act.light === null ? C.dark : act.light; }
    function drawLights() {
      var on = lit(), pane = on ? C.gold : C.dark ? C.roof : C.window;
      ctx.fillStyle = pane;
      dot(ctx, house.x + 11, house.y - 6, 2, 4); dot(ctx, house.x + 14, house.y - 6, 1, 4);
      dot(ctx, mill.x - 1, mill.y - 11, 2, 2);
      if (on) {                                                 // light falls on the grass outside
        ctx.globalAlpha = C.dark ? 0.22 : 0.4;
        for (var k = 0; k < 5; k++) dot(ctx, house.x + 9 - k, house.y + 3 + k, 8 + k * 2, 1);
        ctx.globalAlpha = 1;
      }
    }

    function inPond(x, y) { var k = y - pond.y; return Math.abs(k) < 5 && Math.abs(x - pond.x) < pond.r * Math.sqrt(1 - k * k / 30) - 1; }
    function drawPond(t) {
      ripples = ripples.filter(function (r) { return t - r.at < 2; });
      ctx.fillStyle = C.glint;
      ripples.forEach(function (r) {
        var age = t - r.at;
        if (age < 0) return;
        ctx.globalAlpha = 1 - age / 2;
        for (var a = 0; a < 40; a++) {
          var x = r.x + Math.cos(a / 40 * 6.283) * age * 13, y = r.y + Math.sin(a / 40 * 6.283) * age * 3.6;
          if (inPond(Math.round(x), Math.round(y))) dot(ctx, x, y);
        }
      });
      ctx.globalAlpha = 1;
      var p = (t - act.fish) / 0.95;
      if (p > 0 && p < 1) {
        var fx = pond.x - 11 + p * 20, fy = pond.y - Math.sin(p * Math.PI) * 17;
        ctx.fillStyle = C.gold;
        sprite(ctx, FISH, Math.round(fx), Math.round(fy), 1);
        ctx.fillStyle = C.trunk; dot(ctx, fx + 5, fy + 1);
      }
    }

    // the cat comes out of the front door, sits on the grass for a while and goes home
    function drawCat(t) {
      var age = t - act.cat;
      if (age < 0 || age > 13) return;
      var reach = 26, go = age < 3.5 ? age / 3.5 : age < 9.5 ? 1 : 1 - (age - 9.5) / 3.5;
      var x = Math.round(house.x + 1 - go * reach), y = Math.round(mid(house.x + 8) + 1 + (Math.min(go * 3, 1)) * 5);
      if (age < 1 || age > 12) { ctx.fillStyle = C.gold; dot(ctx, house.x + 3, house.y - 5, 4, 8); }
      ctx.fillStyle = C.dark ? C.glint : C.trunk;
      if (go === 1) {
        var tail = Math.sin(t * 3) > 0 ? 1 : 0;
        sprite(ctx, CATSIT, x, y - 8, 1); dot(ctx, x + 5, y - 3 - tail, 1, 2);
      } else {
        var art = CAT[Math.floor(t * 6) % 2];
        if (age < 3.5) art = art.map(function (r) { return r.split("").reverse().join(""); });      // walking left
        sprite(ctx, art, x, y - 5, 1);
      }
    }

    function drawPlanted(t) {
      planted.forEach(function (f) {
        var x = Math.round(f.u * cols), y = Math.round(near(x) + f.d), grow = f.at ? clamp((t - f.at) / 0.7, 0, 1) : 1;
        var h = Math.round(grow * 5), bend = Math.round(wind(t, x * CELL) * 1.2);
        ctx.fillStyle = C.blade; dot(ctx, x, y - h, 1, h + 1);
        if (grow < 0.6) return;
        ctx.fillStyle = [C.leaf, C.snow, C.gold][f.k];
        dot(ctx, x - 1 + bend, y - h - 1, 3, 1); dot(ctx, x + bend, y - h - 2, 1, 3);
        ctx.fillStyle = f.k === 2 ? C.snow : C.gold; dot(ctx, x + bend, y - h - 1);
      });
    }

    function drawBits(t, dt) {
      bits = bits.filter(function (b) { return (b.age += dt) < b.life; });
      bits.forEach(function (b) {
        b.vy += b.g * dt; b.x += (b.vx + wind(t, b.x * CELL) * b.float) * dt; b.y += b.vy * dt;
        ctx.globalAlpha = clamp((b.life - b.age) * 2, 0, 1);
        ctx.fillStyle = b.c;
        dot(ctx, b.x, b.y, b.float && Math.sin(b.age * 9 + b.x) > 0 ? 2 : 1, 1);
      });
      ctx.globalAlpha = 1;
    }
    function burst(n, x, y, spread, o) {
      if (still()) return;
      for (var k = 0; k < n; k++) bits.push({
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.6,
        vx: (Math.random() - 0.5) * o.push, vy: (Math.random() - 0.7) * o.push, g: o.g, float: o.float || 0,
        c: o.colours[k % o.colours.length], life: o.life * (0.6 + Math.random() * 0.6), age: 0
      });
    }

    // clickable areas in scene pixels: centre and half size
    function things() {
      return [
        { x: tree.x, y: tree.y - 24, w: 24, h: 24, run: function (t) {
          if (still()) return;
          act.shake = t;
          burst(46, tree.x, tree.y - 30, 36, { push: 26, g: 13, float: 14, life: 3, colours: [C.leaf, C.leafLight, C.leaf, C.leafDark] });
        } },
        { x: mill.x, y: mill.y - 13, w: 11, h: 15, run: function () { if (still()) return; act.spin = Math.min(act.spin + 9, 20); gale = 1; sky.gust(); } },
        { x: house.x + 9, y: house.y - 8, w: 11, h: 12, run: function (t) {
          act.light = !lit();
          if (!still() && t - act.cat > 13) act.cat = t;
          burst(9, house.x + 13, house.y - 23, 3, { push: 5, g: -9, float: 7, life: 2, colours: [C.smoke, C.path] });
        } },
        { x: pond.x, y: pond.y, w: pond.r, h: 5, run: function (t, x, y) {
          if (still()) return;
          if (t - act.fish > 1.4) act.fish = t + 0.25;
          for (var k = 0; k < 3; k++) ripples.push({ x: x, y: clamp(y, pond.y - 3, pond.y + 3), at: t + k * 0.22 });
          ripples.push({ x: pond.x + 9, y: pond.y, at: t + 1.2 });
          burst(8, x, pond.y - 1, 4, { push: 26, g: 60, life: 0.6, colours: [C.glint, C.water] });
        } }
      ].concat(scope ? [{ x: scope.x + 1, y: scope.y - 12, w: 9, h: 13, run: function (t) {
        if (still()) return;
        sky.look(t);
        burst(12, scope.x + 9, scope.y - 19, 3, { push: 20, g: 0, life: 0.8, colours: [C.gold, C.snow] });
      } }] : []);
    }
    function find(x, y, touch) {
      var pad = touch ? 12 / CELL : 2, best = null, score = 9;
      things().forEach(function (o) {
        var dx = Math.abs(x - o.x) / (o.w + pad), dy = Math.abs(y - o.y) / (o.h + pad);
        if (dx < 1 && dy < 1 && dx + dy < score) { best = o; score = dx + dy; }
      });
      return best;
    }
    function spot(e) { var b = el.getBoundingClientRect(); return [(e.clientX - b.left) / CELL, (e.clientY - b.top) / CELL]; }

    el.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var p = spot(e);
      hot = find(p[0], p[1]);
      el.style.cursor = hot || p[1] > mid(p[0]) ? "pointer" : "";
    });
    el.addEventListener("pointerleave", function () { hot = null; });
    el.addEventListener("click", function (e) {
      var p = spot(e), x = p[0], y = p[1], t = clock(), o = find(x, y, e.pointerType === "touch");
      if (o) o.run(t, x, y);
      else if (y > mid(x)) {
        // open ground: plant a flower, kept for this visit
        planted.push({ u: x / cols, d: clamp(y - near(x), mid(x) - near(x) + 5, ROWS - near(x) - 2), k: Math.floor(Math.random() * 3), at: still() ? 0 : t });
        if (planted.length > 80) planted.shift();
        try { sessionStorage.setItem("flowers", JSON.stringify(planted.map(function (f) { return { u: +f.u.toFixed(4), d: Math.round(f.d), k: f.k }; }))); } catch (err) {}
        burst(6, x, y - 4, 3, { push: 14, g: 20, life: 0.6, colours: [C.blade, C.leafLight] });
      } else if (y > 12) burst(16, x, y, 7, { push: 12, g: 26, float: 3, life: 1.3, colours: [C.snow] });   // snow comes loose
      last = -1;
      if (still()) draw(t, 0, true);
    });

    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; last = -1; }).observe(el);
    return {
      resize: resize, draw: draw, height: function () { return el.clientHeight; },
      repaint: function () { act.light = null; paintLand(); last = -1; },
      picture: function (t) { draw(t, 0, true); return el; }
    };
  }

  /* ================= one loop for all of it ================= */
  readColours();
  var sky = Sky(), reeds = Reeds(), world = World(sky);
  var parts = [sky, reeds, world].filter(Boolean), before = 0, running = 0;

  function paint(dt) { var t = clock(); parts.forEach(function (p) { p.draw(t, dt); }); }
  function tick(now) {
    paint(clamp((now - before) / 1000, 0, 0.05));
    before = now;
    pointer.vx *= 0.86; pointer.vy *= 0.86;
    gale *= 0.988;
    running = requestAnimationFrame(tick);
  }
  function start() {
    cancelAnimationFrame(running);
    if (still()) paint(0);                          // a single, motionless picture
    else running = requestAnimationFrame(tick);
  }
  function measure() {
    parts.forEach(function (p) { p.resize(); });
    if (still()) paint(0);
  }
  // on phones the pause button moves to the footer, which leaves the header room for the sun
  var motion = $(".motion-toggle"), motionHome = motion && motion.parentNode;
  function placeMotion() {
    if (!motion) return;
    var to = window.innerWidth <= 684 ? $(".footer__inner") : motionHome;
    if (motion.parentNode !== to) to.appendChild(motion);
  }
  placeMotion();
  measure();
  start();

  window.addEventListener("resize", function () { placeMotion(); measure(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener("scroll", function () { if (still()) paint(0); }, { passive: true });

  var movedAt = 0;
  window.addEventListener("pointermove", function (e) {
    var dt = Math.max(8, e.timeStamp - movedAt);
    if (dt < 120) {
      pointer.vx = clamp((e.clientX - pointer.x) / dt * 16, -60, 60);
      pointer.vy = clamp((e.clientY - pointer.y) / dt * 16, -60, 60);
    }
    pointer.x = e.clientX; pointer.y = e.clientY; movedAt = e.timeStamp;
  }, { passive: true });
  // a lifted finger is no longer pointing at anything
  window.addEventListener("pointerup", function (e) {
    if (e.pointerType === "touch") setTimeout(function () { pointer.x = pointer.y = -9999; }, 1500);
  });
  root.addEventListener("pointerleave", function () { pointer.x = pointer.y = -9999; });

  new MutationObserver(function (changes) {
    setClock();
    if (changes.some(function (c) { return c.attributeName === "data-theme"; })) {
      readColours();
      if (world) world.repaint();
    }
    start();
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-motion"] });

  /* ================= header buttons ================= */
  if (motion) {
    var name = function () {
      motion.title = still() ? "Play animations" : "Pause animations";
      motion.setAttribute("aria-label", motion.title);
    };
    motion.addEventListener("click", function () {
      var next = still() ? "on" : "off";
      root.setAttribute("data-motion", next);
      try { localStorage.setItem("motion", next); } catch (e) {}
      name();
    });
    name();
    motion.hidden = false;
  }

  // orb.html calls this to switch theme; the new one opens in a circle from the button
  window.themeWipe = function (button, change) {
    if (still() || !document.startViewTransition) return change();
    var b = button.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("is-theming");
    var vt = document.startViewTransition(change);
    vt.ready.then(function () {
      root.animate(
        { clipPath: ["circle(0 at " + x + "px " + y + "px)", "circle(" + r + "px at " + x + "px " + y + "px)"] },
        { duration: 750, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(function () {});
    var done = function () { root.classList.remove("is-theming"); };
    vt.finished.then(done, done);
  };

  /* ================= entrance ================= */
  // Once per visit: the hills and the sun (or moon) come up while the name types itself, name and
  // sun glide to their places in the header, then the wind uncovers the page square by square. Any
  // input skips ahead.
  function entrance(ready) {
    var on = root.hasAttribute("data-intro") && !still() && world;
    if (!on) { root.removeAttribute("data-intro"); return ready(); }
    try { sessionStorage.setItem("entered", "1"); } catch (e) {}
    root.classList.add("is-entering");
    var W = window.innerWidth, H = window.innerHeight, SQ = W < 700 ? 13 : 20, RISE = 2100, BLOW = 850;
    var el = document.createElement("canvas"), g = el.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.className = "intro"; el.setAttribute("aria-hidden", "true");
    el.width = W * dpr; el.height = H * dpr; g.scale(dpr, dpr);
    document.body.appendChild(el);

    if (document.fonts && document.fonts.load) document.fonts.load('600 40px "Fira Code"').catch(function () {});
    var name = $(".logo") ? $(".logo").textContent.trim() : document.title;
    var orb = $(".orb"), art = orb && orb.querySelector(C.dark ? ".orb__moon" : ".orb__sun"), flying = null, box;
    if (art) {
      box = orb.getBoundingClientRect();
      flying = art.cloneNode(true);
      flying.classList.add("intro-orb");
      flying.style.cssText = "left:" + box.left + "px;top:" + box.top + "px;width:" + box.width + "px;height:" + box.height + "px";
      var dx = W / 2 - box.left - box.width / 2, dy = H - box.top - box.height / 2;
      var k = W < 700 ? 1.7 : 1.9;
      flying.animate([
        { transform: "translate(" + dx + "px," + (dy + 90) + "px) scale(" + k + ")", easing: "cubic-bezier(0.2,0.7,0.3,1)" },
        { transform: "translate(" + dx + "px," + (H * 0.24 - box.top - box.height / 2) + "px) scale(" + k + ")", offset: 0.55, easing: "cubic-bezier(0.5,0,0.2,1)" },
        { transform: "none" }
      ], { duration: RISE, fill: "both" });
      document.body.appendChild(flying);
    }

    var t0 = performance.now(), blowAt = RISE, blowing = false, squares = [], i = 0;
    var ease = function (v) { v = clamp(v, 0, 1); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(2 - 2 * v, 3) / 2; };
    var lerp = function (a, b, p) { return a + (b - a) * p; };
    var logo = $(".logo"), plate = logo && logo.getBoundingClientRect();
    function picture(ms) {
      var up = 1 - Math.pow(1 - clamp(ms / 800, 0, 1), 3), go = ease((ms - 1250) / (RISE - 1250)), high = world.height();
      g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
      g.imageSmoothingEnabled = false;
      g.drawImage(world.picture(clock()), 0, Math.round(H - up * high), W, high);
      // the name ends up exactly on the logo
      var big = W < 700 ? 25 : 40, small = logo ? parseFloat(getComputedStyle(logo).fontSize) : 16, size = lerp(big, small, go);
      var font = function (px) { g.font = '600 ' + px + 'px "Fira Code", Monaco, Consolas, monospace'; };
      font(big);
      var x0 = (W - g.measureText(name).width) / 2;
      font(size);
      var x = plate ? lerp(x0, plate.left + 10, go) : x0, y = plate ? lerp(H * 0.45, plate.top + plate.height / 2 + 1, go) : H * 0.45;
      var typed = name.slice(0, Math.floor(clamp((ms - 350) / 700, 0, 1) * name.length)), wide = g.measureText(typed).width;
      g.textBaseline = "middle";
      if (plate && go > 0) {
        g.globalAlpha = go; g.fillStyle = C.accent;
        g.fillRect(x - 10, y - 1 - plate.height / 2, wide + 20, plate.height);
        g.globalAlpha = 1;
      }
      g.fillStyle = go > 0.5 ? C.bg : C.accent;
      g.fillText(typed, x, y);
      if (ms > 200 && go === 0) g.fillRect(x + wide + 5, y - size * 0.5, size * 0.5, size);
    }
    function blow() {
      blowing = true;
      picture(RISE);
      for (var y = 0; y < H; y += SQ) for (var x = 0; x < W; x += SQ)
        squares.push({ x: x, y: y, at: (x / W) * 0.62 + Math.random() * 0.3, state: 0 });
      ready();
    }
    function finish() {
      el.remove();
      if (flying) flying.remove();
      events.forEach(function (n) { window.removeEventListener(n, skip, true); });
    }
    function skip() { blowAt = Math.min(blowAt, performance.now() - t0); if (flying) flying.getAnimations().forEach(function (a) { a.finish(); }); }
    var events = ["pointerdown", "keydown", "wheel", "touchstart"];
    events.forEach(function (n) { window.addEventListener(n, skip, { capture: true, passive: true }); });

    function frame(now) {
      var ms = now - t0;
      if (!blowing) {
        picture(ms);
        if (i++ === 0) root.removeAttribute("data-intro");        // the canvas covers the page now
        if (ms >= blowAt) { blowAt = ms; blow(); }
      } else {
        var p = (ms - blowAt) / BLOW;
        squares.forEach(function (s) {
          if (s.state === 0 && p > s.at) { s.state = 1; g.fillStyle = C.petals[1]; g.globalAlpha = 0.5; g.fillRect(s.x, s.y, SQ, SQ); g.globalAlpha = 1; }
          else if (s.state === 1 && p > s.at + 0.08) { s.state = 2; g.clearRect(s.x, s.y, SQ, SQ); }
        });
        el.style.pointerEvents = "none";
        if (p > 1.05) return finish();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  entrance(function () { typeTitle(); document.querySelectorAll(".post-content img").forEach(sharpen); });

  /* ================= titles ================= */
  function typeTitle() {
    var title = $(".post:not(.on-list) > .post-title a");
    if (!title) return;
    if (still() || title.children.length) return title.classList.add("is-typed");
    var text = title.textContent, gap = Math.min(34, 620 / text.length);
    title.textContent = "";
    Array.from(text).forEach(function (ch, i) {
      var s = document.createElement("span");
      s.className = "type-char";
      s.style.setProperty("--i", Math.round(i * gap));
      s.textContent = ch;
      title.appendChild(s);
    });
    setTimeout(function () { title.textContent = text; title.classList.add("is-typed"); }, text.length * gap + 240);
  }

  /* ================= photos ================= */
  // Each photo starts as a 10-pixel-wide version of itself and sharpens in steps, again each
  // time it is scrolled back into view. The small
  // versions are painted as the image's own background, so nothing on the page changes size.
  function pixelate(img) {
    var STEPS = [10, 18, 32, 56, 100];
    if (still() || !window.createImageBitmap || !window.IntersectionObserver) return;
    var h = Math.round(160 * img.naturalHeight / img.naturalWidth);
    createImageBitmap(img, { resizeWidth: 160, resizeHeight: h, resizeQuality: "medium" }).then(function (small) {
      var frames = STEPS.map(function (w) {
        var c = document.createElement("canvas");
        c.width = w; c.height = Math.max(1, Math.round(w * h / 160));
        c.getContext("2d").drawImage(small, 0, 0, c.width, c.height);
        return "url(" + c.toDataURL() + ")";
      });
      var timers = [], hidden = false;
      var clear = function () {
        timers.forEach(clearTimeout); timers = []; hidden = false;
        img.classList.remove("is-pixels"); img.style.backgroundImage = "";
      };
      var hide = function () {
        clear(); hidden = true;
        img.style.backgroundImage = frames[0];
        img.classList.add("is-pixels");
      };
      var reveal = function () {
        if (still()) return clear();
        hidden = false;
        timers = frames.map(function (f, i) { return setTimeout(function () { img.style.backgroundImage = f; }, 160 + i * 110); });
        timers.push(setTimeout(clear, 160 + frames.length * 110));
      };
      hide();
      window.addEventListener("beforeprint", clear);
      // sharpens once a fifth of it shows; goes back to big pixels only when fully off screen
      var io = new IntersectionObserver(function (e) {
        var last = e[e.length - 1];
        if (!last.isIntersecting) { if (!still()) hide(); }
        else if (hidden && last.intersectionRatio >= 0.2) reveal();
      }, { threshold: [0, 0.2] });
      io.observe(img);
    }).catch(function () {});
  }
  function sharpen(img) {
    if (img.complete && img.naturalWidth) pixelate(img);
    else img.addEventListener("load", function () { pixelate(img); }, { once: true });
  }

  /* ================= reading progress ================= */
  // d back, w wing, l belly, g beak, e eye; the three frames share a body and differ in the wing
  var BODY = [
    "..................", "..................", "..................", "..................", "............ddd...",
    "...........ddddd..", "...........dddeddg", "dd........ddddddgg", "ddddddddddddddll..", ".dddddddddddllll..",
    "...dddddddlllll...", "......dddllll.....", "..................", ".................."
  ];
  var WINGS = [
    { 6: "..wwww", 7: "...wwwwwww", 8: ".....wwwwwww", 9: "........www" },
    { 0: "...ww", 1: "...www", 2: "....www", 3: "....wwww", 4: ".....wwww", 5: ".....wwwww", 6: "......wwwww", 7: "......wwwwww", 8: ".......wwww" },
    { 8: "......wwwwww", 9: "......wwwww", 10: ".....wwwww", 11: ".....wwww", 12: "....wwww", 13: "....ww" }
  ];
  function birdSvg(wing) {
    var fill = { d: "var(--bird-back)", w: "var(--accent)", l: "var(--bird-belly)", g: "#dc9f45", e: "var(--background)" }, out = "";
    BODY.forEach(function (row, y) {
      for (var x = 0; x < 18; x++) {
        var c = ((wing[y] || "")[x] || ".") === "w" ? "w" : row[x];
        if (c !== ".") out += '<rect x="' + x + '" y="' + y + '" width="1" height="1" style="fill:' + fill[c] + '"/>';
      }
    });
    return '<svg viewBox="0 0 18 14">' + out + "</svg>";
  }
  var post = $("[data-flight]");
  if (post) {
    var line = document.createElement("div"), resting = 0;
    line.className = "flight";
    line.setAttribute("aria-hidden", "true");
    line.innerHTML = '<div class="flight__bird">' + WINGS.map(birdSvg).join("") + "</div>";
    document.body.appendChild(line);
    var fly = function () {
      var b = post.getBoundingClientRect(), span = b.height - innerHeight * 0.7;
      line.style.setProperty("--p", clamp(-b.top / Math.max(span, 1), 0, 1).toFixed(4));
      line.classList.toggle("is-on", window.scrollY > 80 && span > 200);
    };
    window.addEventListener("scroll", function () {
      fly();
      line.classList.add("is-flapping");
      clearTimeout(resting);
      resting = setTimeout(function () { line.classList.remove("is-flapping"); }, 450);
    }, { passive: true });
    window.addEventListener("resize", fly);
    fly();
  }
})();
