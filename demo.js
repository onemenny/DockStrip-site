// DockStrip site: the playground in the hero. Runs only in the browser: it sends nothing and loads
// nothing. The windows, apps and snap keys are in the page; this file moves them.
//
// It mirrors the app: a preview opens 0.25 s after the pointer rests on an app and closes 0.3 s after it
// leaves; a click on a preview brings that window forward and never moves it; a click on the group's chip
// folds it in place; snap keys place the front window in the space the bar leaves free. Dragging a
// window only moves it, because DockStrip snaps with keys.
(function () {
  "use strict";

  var SHOW = 250, HIDE = 300;
  // left, top, width, height in percent of the free space: the keys of Sources/HotKeys/SnapKeyTable.swift
  var T = 100 / 3;
  var SNAPS = {
    "left-half": [0, 0, 50, 100, "left half", "ArrowLeft"], "right-half": [50, 0, 50, 100, "right half", "ArrowRight"],
    "top-half": [0, 0, 100, 50, "top half", "ArrowUp"], "bottom-half": [0, 50, 100, 50, "bottom half", "ArrowDown"],
    "maximize": [0, 0, 100, 100, "the whole space", "Enter"],
    "top-left": [0, 0, 50, 50, "top left quarter", "KeyU"], "top-right": [50, 0, 50, 50, "top right quarter", "KeyI"],
    "bottom-left": [0, 50, 50, 50, "bottom left quarter", "KeyJ"], "bottom-right": [50, 50, 50, 50, "bottom right quarter", "KeyK"],
    "left-third": [0, 0, T, 100, "left third", "KeyD"], "center-third": [T, 0, T, 100, "center third", "KeyF"], "right-third": [2 * T, 0, T, 100, "right third", "KeyG"]
  };

  function start() {
    var root = document.getElementById("live-demo");
    if (!root) return;
    var one = function (s) { return root.querySelector(s); };
    var all = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
    var screen = one("[data-demo]"), work = one("[data-work]"), panel = one("[data-panel]"), cards = one("[data-cards]");
    var status = one("[data-status]"), group = one("[data-group]"), chip = one("[data-chip]"), pointer = one("[data-pointer]"), playButton = one("[data-play]");
    var tiles = all(".dt"), order = all(".dw"), owner = null, timer = null, flashTimer = null;
    var home = order.map(function (w) { return { w: w, css: w.style.cssText }; });
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var playing = false, steps = [], turn = 0, timerPlay = null;

    // Only what the visitor does is announced; the self-playing round stays silent.
    function say(text) { if (!playing) status.textContent = text; }
    function titleOf(w) { return w.getAttribute("data-title"); }
    function byId(id) { return order.filter(function (w) { return w.getAttribute("data-win") === id; })[0]; }
    function front() { return order[order.length - 1]; }

    function stack() {
      order.forEach(function (w, i) { w.style.zIndex = i + 1; w.classList.toggle("is-front", i === order.length - 1); });
    }
    function unflash() {
      clearTimeout(flashTimer);
      order.forEach(function (o) { o.classList.remove("is-raised"); });
    }
    function raise(w, flash) {
      order.splice(order.indexOf(w), 1);
      order.push(w);
      stack();
      if (!flash) return;
      unflash();
      void w.offsetWidth;
      w.classList.add("is-raised");
      flashTimer = setTimeout(unflash, 900);
    }

    // ---- previews
    function icon(app) { return '<span class="ic ic-' + app + '"><svg aria-hidden="true"><use href="#g-' + app + '"/></svg></span>'; }
    function appsOf(source) {
      return source === chip ? all(".dg-members .dt").map(function (t) { return t.getAttribute("data-app"); }) : [source.getAttribute("data-app")];
    }
    function show(source) {
      clearTimeout(timer);
      var apps = appsOf(source);
      var list = order.slice().reverse().filter(function (w) { return apps.indexOf(w.getAttribute("data-app")) >= 0; });
      list.sort(function (a, b) { return apps.indexOf(a.getAttribute("data-app")) - apps.indexOf(b.getAttribute("data-app")); });
      var column = source === chip, last = "";
      cards.textContent = "";
      panel.classList.toggle("is-column", column);
      list.forEach(function (w) {
        var app = w.getAttribute("data-app");
        // A folded group lists its apps: the icon and name once, then that app's windows.
        if (column && app !== last) {
          var line = document.createElement("div");
          line.className = "dc-app";
          line.innerHTML = icon(app) + "<span></span>";
          line.lastChild.textContent = tileOf(app).getAttribute("data-name");
          cards.appendChild(line);
          last = app;
        }
        var card = document.createElement("button");
        card.type = "button";
        card.className = "dc";
        card.setAttribute("data-win", w.getAttribute("data-win"));
        card.innerHTML = '<span class="dc-title">' + (column ? "" : icon(app)) + '<span></span></span><svg class="dc-pic" aria-hidden="true"><use href="#p-' + w.getAttribute("data-pic") + '"/></svg>';
        card.querySelector(".dc-title > span:last-child").textContent = titleOf(w);
        cards.appendChild(card);
      });
      panel.setAttribute("aria-label", "Windows of " + source.getAttribute("data-name"));
      panel.hidden = false;
      setOwner(source);
      place();
    }
    function setOwner(source) {
      if (owner && owner !== chip) owner.setAttribute("aria-expanded", "false");
      owner = source;
      if (owner && owner !== chip) owner.setAttribute("aria-expanded", "true");
    }
    // Above the middle of its app, inside the screen, the wedge on the app.
    function place() {
      if (!owner || panel.hidden) return;
      var s = screen.getBoundingClientRect(), t = owner.getBoundingClientRect();
      var middle = t.left + t.width / 2 - s.left - screen.clientLeft;
      var width = panel.offsetWidth;
      var left = Math.max(8, Math.min(middle - width / 2, screen.clientWidth - width - 8));
      panel.style.insetInlineStart = left + "px";
      panel.style.setProperty("--wedge", Math.max(20, Math.min(width - 20, middle - left)) + "px");
    }
    function hide() {
      clearTimeout(timer);
      panel.hidden = true;
      setOwner(null);
    }
    function choose(id) {
      var w = byId(id), back = panel.contains(document.activeElement) ? owner : null;
      if (!w) return;
      hide();
      if (back) back.focus();
      raise(w, true);
      say(titleOf(w) + " is in front. It did not move.");
    }

    // ---- group and snapping
    function fold(open, how) {
      group.classList.toggle("is-open", open);
      chip.setAttribute("aria-expanded", String(open));
      hide();
      say(open ? "Group open." : how || "Group folded. Hover it to see its windows.");
    }
    function isOpen() { return group.classList.contains("is-open"); }
    function snap(name) {
      var r = SNAPS[name], w = front();
      hide();
      unflash();
      ["left", "top", "width", "height"].forEach(function (side, i) { w.style[side] = r[i] + "%"; });
      say(titleOf(w) + ": " + r[4] + ", clear of the bar.");
    }
    function reset() {
      hide();
      unflash();
      order = home.map(function (h) { h.w.style.cssText = h.css; return h.w; });
      stack();
      group.classList.add("is-open");
      chip.setAttribute("aria-expanded", "true");
    }

    // ---- the visitor
    var touch = false;
    var showsPreview = function (source) { return source !== chip || !isOpen(); };
    var sources = tiles.concat(chip);
    sources.forEach(function (source) {
      source.addEventListener("pointerenter", function (e) {
        if (e.pointerType === "touch") return;
        stop();
        clearTimeout(timer);
        if (!showsPreview(source)) { timer = setTimeout(hide, HIDE); return; }
        timer = setTimeout(function () { show(source); }, panel.hidden ? SHOW : 0);
      });
      source.addEventListener("pointerleave", function (e) {
        if (e.pointerType !== "touch") later();
      });
      source.addEventListener("keydown", function (e) {
        if (e.key === "ArrowUp" && !e.ctrlKey && showsPreview(source)) {
          e.preventDefault();
          e.stopPropagation(); // or the same press would step on from the first card
          openFromKeys(source);
        }
      });
    });
    function cardList() { return Array.prototype.slice.call(cards.querySelectorAll(".dc")); }
    function later() { clearTimeout(timer); timer = setTimeout(hide, HIDE); }
    function openFromKeys(source) { stop(); show(source); cardList()[0].focus(); }
    panel.addEventListener("pointerenter", function () { clearTimeout(timer); });
    panel.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") later(); });

    root.addEventListener("pointerdown", function (e) {
      touch = e.pointerType === "touch";
      if (!e.target.closest("[data-play]")) stop();
      if (touch && !e.target.closest(".dt, .dg-chip, .demo-panel")) hide();
    });
    tiles.forEach(function (tile) {
      tile.addEventListener("click", function (e) {
        if (e.detail === 0) { openFromKeys(tile); return; }
        if (touch) {
          if (owner === tile) hide(); else show(tile);
          return;
        }
        // As in the app, a click on an icon brings its app forward.
        var mine = order.filter(function (w) { return w.getAttribute("data-app") === tile.getAttribute("data-app"); });
        hide();
        mine.forEach(function (w, i) { raise(w, i === mine.length - 1); });
        say(tile.getAttribute("data-name") + " is in front.");
      });
    });
    chip.addEventListener("click", function (e) {
      stop();
      if (e.detail === 0) { fold(!isOpen(), "Group folded. Press Up Arrow to see its windows."); return; }
      if (!touch) { fold(!isOpen()); return; }
      // No hover on a touch screen: folding the group opens its previews at once.
      fold(!isOpen(), "Group folded. These are its windows.");
      if (!isOpen()) show(chip);
    });
    cards.addEventListener("click", function (e) {
      var card = e.target.closest(".dc");
      if (card) { stop(true); choose(card.getAttribute("data-win")); }
    });
    root.addEventListener("focusin", function (e) {
      if (e.target.matches(":focus-visible") && !e.target.closest("[data-play]")) stop(panel.contains(e.target));
      if (!panel.hidden && !panel.contains(e.target) && e.target !== owner) hide();
    });
    root.addEventListener("keydown", function (e) {
      if (e.ctrlKey && e.altKey && !e.metaKey) {
        var name = Object.keys(SNAPS).filter(function (key) { return SNAPS[key][5] === e.code; })[0];
        if (name) { e.preventDefault(); stop(); snap(name); }
        return;
      }
      if (e.key === "Escape" && !panel.hidden) {
        var back = owner;
        var inside = panel.contains(document.activeElement);
        hide();
        if (inside && back) back.focus();
        return;
      }
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step && panel.contains(document.activeElement)) {
        e.preventDefault();
        var list = cardList();
        list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus();
      }
    });
    all("[data-snap]").forEach(function (key) {
      key.addEventListener("click", function () { stop(); snap(key.getAttribute("data-snap")); });
    });
    one("[data-reset]").addEventListener("click", function () { stop(); reset(); say("Windows are back where they started."); });

    // Drag a window by its title bar; it stays inside the free space.
    order.forEach(function (w) {
      w.addEventListener("pointerdown", function (e) {
        if (e.button) return;
        stop();
        hide();
        raise(w);
        if (!e.target.closest(".dw-bar")) return;
        var box = work.getBoundingClientRect(), r = w.getBoundingClientRect();
        var dx = e.clientX - r.left, dy = e.clientY - r.top;
        e.preventDefault();
        w.setPointerCapture(e.pointerId);
        w.classList.add("is-dragged");
        var move = function (m) {
          w.style.left = Math.max(0, Math.min(box.width - r.width, m.clientX - dx - box.left)) / box.width * 100 + "%";
          w.style.top = Math.max(0, Math.min(box.height - r.height, m.clientY - dy - box.top)) / box.height * 100 + "%";
        };
        var end = function () {
          w.classList.remove("is-dragged");
          w.removeEventListener("pointermove", move);
          w.removeEventListener("pointerup", end);
          w.removeEventListener("pointercancel", end);
          say("Now press a snap key to place " + titleOf(w) + ".");
        };
        w.addEventListener("pointermove", move);
        w.addEventListener("pointerup", end);
        w.addEventListener("pointercancel", end);
      });
    });

    // ---- the self-playing round: stops for good at the first touch, and has a Pause button
    function pointTo(el) {
      var s = screen.getBoundingClientRect(), r = el.getBoundingClientRect();
      pointer.style.transform = "translate(" + (r.left + r.width / 2 - s.left) + "px," + (r.top + r.height * 0.6 - s.top) + "px)";
    }
    function tileOf(app) { return tiles.filter(function (t) { return t.getAttribute("data-app") === app; })[0]; }
    function cardOf(id) { return cards.querySelector('[data-win="' + id + '"]'); }
    function pick(id) {
      return [[function () { pointTo(cardOf(id)); }, 550], [function () { cardOf(id).classList.add("is-hot"); }, 700], [function () { choose(id); }, 1500]];
    }
    function hover(source) {
      return [[function () { pointTo(source); }, 700], [function () { show(source); }, 1500]];
    }
    function press(name) {
      var key = one('[data-snap="' + name + '"]');
      return [[function () { key.classList.add("is-hot"); snap(name); }, 700], [function () { key.classList.remove("is-hot"); }, 1000]];
    }
    function round() {
      return [].concat(
        hover(tileOf("web")), pick("w6"), hover(tileOf("write")), pick("w5"), press("right-half"),
        [[function () { pointTo(chip); }, 700], [function () { fold(false); }, 900], [function () { show(chip); }, 1500]],
        pick("w4"), press("left-half"), [[reset, 900]]);
    }
    function next() {
      if (!playing) return;
      if (turn >= steps.length) turn = 0;
      var step = steps[turn++];
      step[0]();
      timerPlay = setTimeout(next, step[1]);
    }
    function play() {
      if (playing) return;
      reset();
      playing = true;
      steps = round();
      turn = 0;
      root.classList.add("is-playing");
      playButton.textContent = "Pause";
      next();
    }
    // keepPanel: the visitor is using the open preview, so it must not close under them.
    function stop(keepPanel) {
      if (!playing) return;
      playing = false;
      clearTimeout(timerPlay);
      root.classList.remove("is-playing");
      all(".is-hot").forEach(function (el) { el.classList.remove("is-hot"); });
      playButton.textContent = "Play";
      if (keepPanel !== true && !panel.matches(":hover")) hide();
    }
    playButton.addEventListener("click", function () { if (playing) stop(); else play(); });

    function tick() {
      var now = new Date();
      one("[data-clock]").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
      one("[data-day]").textContent = now.toLocaleDateString("en", { weekday: "short" }) + " " + now.getDate();
      setTimeout(tick, 60000 - now.getTime() % 60000);
    }

    root.classList.add("js-demo");
    stack();
    tick();
    setOwner(tileOf("web"));
    place();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    window.addEventListener("resize", place);

    // It plays only while on screen and never by itself with reduced motion: there the first preview stays open.
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    var used = false, own = false, first = null;
    root.addEventListener("pointerdown", function () { used = true; });
    root.addEventListener("pointerover", function (e) { if (e.pointerType !== "touch") used = true; });
    root.addEventListener("focusin", function () { used = true; });
    new IntersectionObserver(function (entries) {
      var seen = entries[entries.length - 1].isIntersecting;
      clearTimeout(first);
      // The open preview is the first thing to see; the round starts after a moment.
      if (seen && !used) first = setTimeout(function () { if (!used) { play(); own = true; } }, 1800);
      else if (!seen && playing && own) stop();
    }, { threshold: 0.35 }).observe(screen);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
