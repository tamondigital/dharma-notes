// 筆記 reader: citation popovers, the docked YouTube player with a follow-along transcript, TOC highlight.
(() => {
  const art = document.querySelector("article[data-transcript]");
  if (!art) return;
  const videoId = art.dataset.video;
  const reader = art.closest(".reader");

  // ---------- transcript data (lazy) ----------
  let dataP = null;
  const loadData = () => (dataP ??= fetch(art.dataset.transcript).then((r) => r.json()).catch(() => null));

  const fmt = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const p = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  };
  // time of line n: its own, else the nearest timed line at or before it, else after
  function timeOf(data, n) {
    if (data.t[n]) return data.t[n];
    for (let k = n - 1; k > n - 12 && k > 0; k--) if (data.t[k]) return [data.t[k][0], 1];
    for (let k = n + 1; k < n + 12; k++) if (data.t[k]) return [data.t[k][0], 1];
    return null;
  }
  function excerpt(data, s, e) {
    const out = [];
    for (let n = s; n <= Math.min(e, s + 6); n++) {
      const t = (data.lines[n - 1] || "").trim();
      if (t) out.push(t.replace(/\*\*/g, ""));
    }
    return out.join(" ");
  }
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- popover ----------
  let pop = null, popFor = null, hoverTimer = null;
  function closePop() {
    pop?.remove(); pop = null;
    popFor?.classList.remove("on"); popFor = null;
  }
  function place(el) {
    const r = popFor.getBoundingClientRect();
    const w = el.offsetWidth, vw = document.documentElement.clientWidth;
    let left = r.left + window.scrollX - w / 2 + r.width / 2;
    left = Math.max(window.scrollX + 16, Math.min(left, window.scrollX + vw - w - 16));
    let top = r.bottom + window.scrollY + 6;
    if (r.bottom + el.offsetHeight + 12 > window.innerHeight && r.top > el.offsetHeight + 12)
      top = r.top + window.scrollY - el.offsetHeight - 6;
    el.style.left = left + "px"; el.style.top = top + "px";
  }
  async function openPop(a) {
    if (popFor === a) return;
    closePop();
    popFor = a; a.classList.add("on");
    pop = document.createElement("div");
    pop.className = "pop"; pop.setAttribute("role", "dialog");
    pop.innerHTML = '<div class="pop-head">載入中…</div>';
    document.body.appendChild(pop); place(pop);
    const mine = pop;
    const data = await loadData();
    if (pop !== mine) return;
    const ranges = a.dataset.r.split(",").map((x) => x.split("-").map(Number));
    let html = a.dataset.note ? `<div class="pop-note">${esc(a.dataset.note)}</div>` : "";
    for (const [s, e0] of ranges) {
      const e = e0 || s;
      const t = data && timeOf(data, s);
      const label = `行${s}${e !== s ? "–" + e : ""}`;
      const time = t ? `${t[1] ? "≈" : ""}${fmt(t[0])}` : "";
      // each range carries its own two ways in: ▶ 播放 on the left, 在逐字稿中看 on the right
      html += `<div class="pop-row"><div class="pop-head"><span class="pop-at">` +
        (t && videoId ? `<button class="play" data-seek="${t[0]}">▶ 播放</button>` : "") +
        `<span>${label}${time ? " · " + time : ""}</span></span>` +
        `<a class="pop-ts" href="transcript/#L${s}">在逐字稿中看 →</a></div>` +
        (data ? `<p class="pop-text">${esc(excerpt(data, s, e))}</p>` : "") + `</div>`;
    }
    pop.innerHTML = html;
    place(pop);
  }

  const body = art.querySelector(".prose");
  body.addEventListener("click", (ev) => {
    const a = ev.target.closest("a.c");
    if (!a) return;
    ev.preventDefault();
    popFor === a ? closePop() : openPop(a);
  });
  if (matchMedia("(hover: hover)").matches) {
    body.addEventListener("mouseover", (ev) => {
      const a = ev.target.closest("a.c");
      if (!a) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => openPop(a), 250);
    });
    body.addEventListener("mouseout", (ev) => {
      if (ev.target.closest("a.c")) clearTimeout(hoverTimer);
    });
  }
  document.addEventListener("click", (ev) => {
    if (!pop) return;
    const seek = ev.target.closest("[data-seek]");
    if (seek) { play(Number(seek.dataset.seek)); closePop(); return; }
    if (!ev.target.closest(".pop, a.c")) closePop();
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closePop(); });
  window.addEventListener("resize", () => pop && place(pop));

  // ---------- player (open by default) + follow-along transcript ----------
  const box = document.getElementById("player");
  const player = box && videoId ? window.notesPlayer(box, videoId) : null;
  const play = (sec) => player?.play(sec);
  if (player) {
    player.poster();

    // two separate switches: show the transcript panel; let it follow the video
    const follow = box.querySelector("[data-follow]");
    const toggle = (btn, cls, key) => {
      const set = (on) => {
        box.classList.toggle(cls, !on);
        btn.setAttribute("aria-pressed", String(on));
        try { localStorage.setItem(key, on ? "1" : "0"); } catch (e) {}
      };
      try { if (localStorage.getItem(key) === "0") set(false); } catch (e) {}
      btn.addEventListener("click", () => set(box.classList.contains(cls)));
      return set;
    };
    toggle(box.querySelector("[data-toggle-panel]"), "no-ts", "ts-panel");
    const followBtn = box.querySelector("[data-toggle-follow]");
    toggle(followBtn, "no-follow", "ts-follow");
    let tracker = null, tsTracker = null;
    followBtn.addEventListener("click", () => { tracker?.resume(); tsTracker?.resume(); });

    // panel height: drag the grip under it, or arrow keys on the grip
    const grip = box.querySelector("[data-grip]");
    const lineH = () => parseFloat(getComputedStyle(follow).lineHeight) || 28;
    const setH = (px, keep) => {
      const h = Math.round(Math.min(Math.max(px, lineH() * 1.5), innerHeight * 0.6));
      box.style.setProperty("--follow-h", h + "px");
      // the separator's value for assistive tech: the height as a share of its allowed range
      const lo = lineH() * 1.5, hi = innerHeight * 0.6;
      grip.setAttribute("aria-valuenow", String(Math.round(hi > lo ? ((h - lo) / (hi - lo)) * 100 : 50)));
      if (keep) try { localStorage.setItem("ts-h", String(h)); } catch (e) {}
    };
    try { const h = Number(localStorage.getItem("ts-h")); if (h) setH(h); } catch (e) {}
    grip.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      grip.setPointerCapture(ev.pointerId);
      const y0 = ev.clientY, h0 = follow.offsetHeight;
      const move = (e) => setH(h0 + e.clientY - y0);
      const up = () => {
        setH(follow.offsetHeight, true);
        grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up);
      };
      grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up);
    });
    grip.addEventListener("keydown", (ev) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
      if (!d) return;
      ev.preventDefault();
      setH(follow.offsetHeight + d * lineH(), true);
    });

    // paragraphs after the title block; each keeps its own time or inherits the last one
    let rows = null;
    loadData().then((data) => {
      if (!data) { follow.innerHTML = '<p class="muted">逐字稿載入失敗。</p>'; return; }
      const title = data.lines.findIndex((x) => x.startsWith("# "));
      const start = data.lines.findIndex((x, i) => i > title && x.trim() === "---") + 1;
      let last = null, html = "", group = "", lines = 0;
      rows = [];
      // rows go in blocks of 40 (.fg), each laid out only near the panel's view (content-visibility in
      // site.css); until then a block holds a height estimated from its rows' length at the panel's width
      const fs = parseFloat(getComputedStyle(follow).fontSize) || 15;
      const perLine = Math.max(8, Math.floor((follow.clientWidth - 26) / fs - 4));
      const flush = () => {
        if (group) html += `<div class="fg" style="contain-intrinsic-size:auto ${Math.round(lines * fs * 1.75 + ((rows.length - 1) % 40 + 1) * 6)}px">${group}</div>`;
        group = ""; lines = 0;
      };
      data.lines.forEach((raw, i) => {
        const text = raw.trim().replace(/^> /, "").replace(/\*\*/g, "");
        if (i < start || !text) return;
        const own = data.t[i + 1];
        if (own) last = own[0];
        if (last == null) return;
        rows.push({ t: last, len: text.length });
        group += `<p data-i="${rows.length - 1}"><span class="tm">${own ? fmt(own[0]) : ""}</span>${esc(text)}</p>`;
        lines += Math.ceil(text.length / perLine);
        if (rows.length % 40 === 0) flush();
      });
      flush();
      follow.innerHTML = html || '<p class="muted">這一講沒有時間對照的逐字稿。</p>';
      if (!rows.length) return;
      follow.querySelectorAll("p[data-i]").forEach((el, i) => { rows[i].el = el; });
      tracker = notesFollow(player, rows, {
        scroller: follow, cls: "on",
        enabled: () => !box.classList.contains("no-follow") && !box.classList.contains("no-ts")
          && !reader.classList.contains("ts-mode"),
      });
    });
    follow.addEventListener("click", (ev) => {
      const p = ev.target.closest("p[data-i]");
      if (p) play(rows[p.dataset.i].t);
    });

    // video -> note: the citations covering the line being spoken (else the latest one before it);
    // tapping again moves on to the next such place
    const toNote = box.querySelector("[data-to-note]");
    const toNoteN = box.querySelector("[data-to-note-n]");
    let cycle = { blocks: [], i: -1 }, nTimer = null;
    toNote?.addEventListener("click", async () => {
      const [data, yt] = await Promise.all([loadData(), player.ensure()]);
      if (!data) return;
      const now = player.started() ? yt.getCurrentTime?.() ?? 0 : player.resumeAt;
      let line = 0;
      for (const [n, v] of Object.entries(data.t)) if (v[0] <= now && Number(n) > line) line = Number(n);
      const covering = [], byTime = new Map();
      let bestT = -1, firstT = Infinity;
      for (const a of body.querySelectorAll("a.c")) {
        const ranges = a.dataset.r.split(",").map((x) => x.split("-").map(Number));
        if (line && ranges.some(([s, e]) => s <= line && line <= (e || s))) covering.push(a);
        const t = timeOf(data, ranges[0][0])?.[0];
        if (t == null) continue;
        if (!byTime.has(t)) byTime.set(t, []);
        byTime.get(t).push(a);
        if (t <= now && t > bestT) bestT = t;
        if (t < firstT) firstT = t;
      }
      const found = covering.length ? covering : byTime.get(bestT >= 0 ? bestT : firstT) ?? [];
      // one stop per paragraph, in reading order
      const blocks = [...new Set(found.map((a) => a.closest("p, li, blockquote, h2, h3, h4, td, pre") ?? a))]
        .sort((x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      if (!blocks.length) { player.status("筆記中沒有對應目前影片的段落"); return; }
      const same = blocks.length === cycle.blocks.length && blocks.every((b, i) => b === cycle.blocks[i]);
      cycle = { blocks, i: same ? (cycle.i + 1) % blocks.length : 0 };
      const block = blocks[cycle.i];
      const top = block.getBoundingClientRect().top + window.scrollY - notesCover(box) - 24;
      window.scrollTo({ top, behavior: notesScroll() });
      block.classList.remove("flash"); void block.offsetWidth; block.classList.add("flash");
      // where we landed: the section heading above the paragraph
      let h = block.closest("h2") ? block : null;
      for (let el = block; !h && el && el !== body; el = el.previousElementSibling ?? el.parentElement)
        if (el.tagName === "H2") h = el;
      const n = blocks.length > 1 ? `${cycle.i + 1}/${blocks.length}` : "";
      toNoteN.textContent = n ? ` ${n}` : "";
      clearTimeout(nTimer);
      nTimer = setTimeout(() => { toNoteN.textContent = ""; }, 8000);
      player.status(`已跳到筆記${h ? "「" + h.textContent.replace(/〔[^〕]*〕/g, "").trim() + "」" : ""}${n ? `，第 ${n} 處，再點跳下一處` : ""}`);
    });

    // 筆記 <-> 逐字稿 without leaving the page, so the video never reloads: the transcript page is fetched
    // once, its paragraphs shown here, and the address bar moves to transcript/ (a reload there gets the
    // standalone page). Any link to transcript/ switches in place, including 〔行N〕 and 在逐字稿中看.
    // The transcript takes the note's place (.ts-mode) on every screen, laid out like the standalone page,
    // so switching looks the same as reloading there; on a wide screen the video docks on top meanwhile.
    const tsView = art.querySelector("[data-ts-view]");
    if (tsView) {
      const noteUrl = location.pathname, tsUrl = new URL(art.dataset.tsSrc, location.href).pathname;
      const noteTitle = document.title;
      let tsTitle = noteTitle, mode = "note", mounted = false, tsP = null;
      // where each view was left, to come back to it
      const y = { note: 0, ts: 0 };
      addEventListener("scroll", () => { y[mode] = scrollY; }, { passive: true });
      const loadTs = () => (tsP ??= fetch(tsUrl)
        .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((html) => {
          const doc = new DOMParser().parseFromString(html, "text/html");
          const ts = doc.querySelector(".ts");
          if (!ts) throw new Error("no transcript");
          tsTitle = doc.title;
          tsView.append(...[doc.querySelector("[data-ts-intro]"), ts].filter(Boolean));
          tsTracker = notesTranscript(player, box, ts, () => mode === "ts" && !box.classList.contains("no-follow"),
            () => window);
          mounted = true;
        })
        .catch(() => { tsP = null; }));

      const nav = box.querySelector(".pb-views");
      nav.innerHTML = `<a href="${noteUrl}">筆記</a><a href="${tsUrl}">逐字稿</a>`;
      const links = { note: nav.children[0], ts: nav.children[1] };
      function show(m) {
        mode = m;
        reader.classList.toggle("ts-mode", m === "ts");
        tsView.hidden = m !== "ts";
        document.title = m === "ts" ? tsTitle : noteTitle;
        for (const [k, a] of Object.entries(links)) k === m ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
        closePop();
      }
      box.after(tsView);
      show("note");
      async function go(m, line) {
        if (m === "ts") await loadTs();
        // the fetch failed: fall back to the standalone page
        if (m === "ts" && !mounted) { location.href = tsUrl + (line ? "#L" + line : ""); return; }
        history.pushState(null, "", m === "ts" ? tsUrl + (line ? "#L" + line : "") : noteUrl);
        show(m);
        if (m === "note") { scrollTo(0, y.note); return; }
        tsView.querySelector(".hl")?.classList.remove("hl");
        const el = line && notesLine(line);
        if (el) el.classList.add("hl");
        if (el) window.notesReveal ? notesReveal(el) : el.scrollIntoView();
        else { scrollTo(0, 0); tsTracker?.sync(player.now()); }
      }
      const target = (a) => a?.origin === location.origin && { [tsUrl]: "ts", [noteUrl]: "note" }[a.pathname];
      document.addEventListener("click", (ev) => {
        const a = ev.target.closest("a[href]"), m = target(a);
        if (!m || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || a.target) return;
        // same view: anchors within it scroll as usual; the view's own link does nothing
        if (m === mode) { if (!a.hash) ev.preventDefault(); return; }
        ev.preventDefault();
        go(m, Number(a.hash.match(/^#L(\d+)$/)?.[1]) || 0);
      });
      // fetch ahead when the reader points at a way in
      const warm = (ev) => { if (target(ev.target.closest?.("a[href]")) === "ts") loadTs(); };
      document.addEventListener("pointerover", warm);
      document.addEventListener("focusin", warm);
      // and on idle, for touch screens that never hover; skipped when the user asks to save data
      if (!navigator.connection?.saveData) (window.requestIdleCallback || ((f) => setTimeout(f, 2500)))(() => loadTs(), { timeout: 5000 });
      // back/forward between the two views
      addEventListener("popstate", () => {
        const m = location.pathname === tsUrl ? "ts" : "note";
        if (m === mode) return;
        if (m === "ts" && !mounted) { location.reload(); return; }
        show(m);
        scrollTo(0, y[m]);
      });
    }
  }

  // ---------- left column: fold into a rail on a wide screen; the choice is kept (the page applies it before paint) ----------
  if (reader) {
    const open = reader.querySelector(".side-open"), close = reader.querySelector(".side-close");
    const sideWide = matchMedia("(min-width: 960px) and (min-height: 501px)");
    const setSide = (off, moveFocus) => {
      reader.classList.toggle("side-off", off);
      try { localStorage.setItem("side-off", off ? "1" : "0"); } catch (e) {}
      if (moveFocus) (off ? open : close)?.focus();
    };
    open?.addEventListener("click", () => setSide(false, true));
    close?.addEventListener("click", () => setSide(true, true));
    // \ toggles it, except while typing
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "\\" || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
      if (!sideWide.matches || reader.classList.contains("ts-mode")) return;
      if (ev.target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])")) return;
      ev.preventDefault();
      const off = !reader.classList.contains("side-off");
      setSide(off, reader.contains(document.activeElement) && (document.activeElement === open || close.parentElement.contains(document.activeElement)));
    });
  }

  // ---------- the lesson's title strip on phones: shown once the heading has scrolled away ----------
  const h1 = document.querySelector(".note-head h1");
  if (reader && h1 && document.querySelector(".lesson-bar") && "IntersectionObserver" in window)
    new IntersectionObserver(([e]) => reader.classList.toggle("past-title", !e.isIntersecting && e.boundingClientRect.top < 0))
      .observe(h1);

  // ---------- TOC highlight ----------
  const links = [...document.querySelectorAll(".toc a")];
  if (links.length && "IntersectionObserver" in window) {
    const byId = new Map(links.map((l) => [l.hash.slice(1), l]));
    let io = null;
    // the band below the docked player; rebuilt when the player moves beside the note or back over it
    const watch = () => {
      io?.disconnect();
      io = new IntersectionObserver((ents) => {
        for (const e of ents) if (e.isIntersecting) {
          links.forEach((l) => l.classList.remove("on"));
          byId.get(e.target.id)?.classList.add("on");
        }
      }, { rootMargin: `-${box ? notesCover(box) : 0}px 0px -60% 0px` });
      body.querySelectorAll("h2[id]").forEach((h) => io.observe(h));
    };
    watch();
    notesWide.addEventListener("change", watch);
  }
})();
