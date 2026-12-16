// Docked YouTube player shared by the note reader and the transcript page.
// window.notesPlayer(box, videoId) -> { ensure, poster, play, onTime, status, now }
// window.notesFollow(player, rows, opt): mark the row being spoken and keep it in view
// window.notesTranscript(player, box, ts, enabled): wire the transcript page's paragraphs to the player
// scrolls the reader triggers itself: instant when the user asks for reduced motion
// wide landscape screens: the player sits in a panel beside the text instead of over it.
// Keep in step with the matching @media block in src/styles/site.css.
window.notesWide = matchMedia("(min-width: 1180px) and (orientation: landscape) and (min-height: 600px)");
// the player sits beside the text: the note page on a wide screen (a transcript, standalone or shown in place
// on the note page, always docks it on top)
window.notesBeside = (box) => notesWide.matches && !box.closest(".ts-page, .ts-mode");
// how much of the text the docked player covers at the top of the screen
// (with the lesson's title strip hanging under it on phones)
window.notesBar = (box) => box.querySelector(":scope > .lesson-bar")?.offsetHeight ?? 0;
window.notesCover = (box) => (notesBeside(box) ? 0 : box.offsetHeight + notesBar(box));
window.notesScroll = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
// the reader moved the page or panel by hand: wheel, touch, scroll keys (f gets the event)
window.notesOnManualScroll = (el, f) => {
  for (const ev of ["wheel", "touchmove"]) el.addEventListener(ev, f, { passive: true });
  el.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) f(e);
  });
};
window.notesFmt = (sec) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
};
window.notesPlayer = (box, videoId) => {
  let yt = null, ready = null, timer = null, started = false, savedAt = 0;
  const listeners = [];

  // where this video was left, on this page or the note/transcript sibling: { t, d, playing, at }
  const posKey = "pos:" + videoId;
  const load = () => { try { return JSON.parse(localStorage.getItem(posKey)) || null; } catch (e) { return null; } };
  const save = (playing) => {
    const t = yt?.getCurrentTime?.(), d = yt?.getDuration?.();
    if (typeof t !== "number" || !started) return;
    const done = d && t > d - 15;
    try {
      if (done || t < 5) localStorage.removeItem(posKey);
      else localStorage.setItem(posKey, JSON.stringify({ t: Math.floor(t), d: Math.floor(d || 0), playing, at: Date.now() }));
    } catch (e) {}
  };
  const saved = load();
  const resumeAt = saved && saved.t > 5 && !(saved.d && saved.t > saved.d - 15) ? saved.t : 0;
  // keep playing across note <-> transcript, or straight into the next lesson
  let autoplay = false;
  try {
    autoplay = (saved?.playing && Date.now() - saved.at < 10 * 60 * 1000) || sessionStorage.getItem("autoplay") === "1";
    sessionStorage.removeItem("autoplay");
  } catch (e) {}

  // the frame opens on the video's thumbnail (.player-poster, a link to the video on YouTube); YouTube's
  // player (about 1 MB of script) loads on the first tap, or at once when playback carries on from the
  // previous page
  function poster() {
    const b = box.querySelector(".player-poster");
    if (ready || autoplay || !b) return void ensure();
    showVideo(true);
    if (resumeAt) b.setAttribute("aria-label", `播放影片（從 ${notesFmt(resumeAt)} 繼續）`);
    b.addEventListener("click", (e) => { e.preventDefault(); ensure().then((p) => p.playVideo()); });
  }

  function ensure() {
    showVideo(true);
    if (ready) return ready;
    box.querySelector(".player-poster")?.remove();
    // the frame stays black until YouTube is ready: show a waiting spinner over it
    const frame = box.querySelector(".player-frame");
    const loader = document.createElement("div");
    loader.className = "player-loading";
    loader.setAttribute("role", "status");
    loader.innerHTML = `<span class="spinner" aria-hidden="true"></span><span data-msg>影片載入中…</span>`;
    frame.appendChild(loader);
    const msg = (text) => { loader.querySelector("[data-msg]").textContent = text; };
    const slow = setTimeout(() => msg("影片載入較慢，請稍候…"), 12000);
    const done = () => { clearTimeout(slow); loader.remove(); };
    ready = new Promise((resolve) => {
      const make = () => {
        yt = new YT.Player(box.querySelector("[data-yt]"), {
          videoId, host: "https://www.youtube-nocookie.com",
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: resumeAt || undefined },
          events: {
            onReady: () => {
              done();
              resolve(yt);
              if (resumeAt) {
                emit(resumeAt);
                status(`從 ${notesFmt(resumeAt)} 繼續`);
              }
              if (autoplay) yt.playVideo();
            },
            // poll the clock only while playing
            onStateChange: (e) => {
              clearInterval(timer);
              if (e.data === YT.PlayerState.PLAYING) {
                started = true;
                timer = setInterval(tick, 250);
                endCard(false);
              }
              if (e.data === YT.PlayerState.PAUSED) save(false);
              if (e.data === YT.PlayerState.ENDED) { save(false); endCard(true); }
              tick();
            },
          },
        });
      };
      if (window.YT?.Player) return make();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); make(); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        s.onerror = () => { clearTimeout(slow); loader.classList.add("failed"); msg("影片無法載入，請檢查網路或改用 YouTube 原影片"); };
        document.head.appendChild(s);
      }
    });
    return ready;
  }
  const emit = (t) => listeners.forEach((f) => f(t));
  function tick() {
    // before the first play the clock reads 0: report the resume point instead
    const t = started ? yt?.getCurrentTime?.() : resumeAt;
    if (typeof t !== "number") return;
    emit(t);
    if (started && yt.getPlayerState?.() === YT.PlayerState.PLAYING && Date.now() - savedAt > 3000) {
      savedAt = Date.now(); save(true);
    }
  }
  async function play(sec) {
    const p = await ensure();
    p.seekTo(sec, true); p.playVideo();
  }
  addEventListener("pagehide", () => { if (started) save(yt?.getPlayerState?.() === YT.PlayerState.PLAYING); });

  // short spoken + visible note under the player ("從 12:34 繼續", "已跳到…")
  const statusEl = box.querySelector("[data-status]");
  let statusTimer = null;
  function status(text) {
    if (!statusEl) return;
    statusEl.textContent = text; statusEl.classList.add("show");
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => statusEl.classList.remove("show"), 3500);
  }

  // end of video: offer the next lesson over the video area
  let card = null;
  function endCard(on) {
    if (!on) { if (card) card.hidden = true; return; }
    if (!card) {
      card = document.createElement("div");
      card.className = "end-card";
      const next = box.dataset.next;
      card.innerHTML = (next
        ? `<p>本講播放完畢</p><a class="btn btn-next" href="${next}">下一講：${box.dataset.nextTitle} →</a>`
        : `<p>本系列已播放到最後一講</p>`) +
        `<button type="button" class="btn" data-replay>重新播放</button>`;
      card.querySelector(".btn-next")?.addEventListener("click", () => {
        try { sessionStorage.setItem("autoplay", "1"); } catch (e) {}
      });
      card.querySelector("[data-replay]").addEventListener("click", () => play(0));
      box.querySelector(".player-frame").appendChild(card);
    }
    card.hidden = false;
  }

  // anchors (#heading, #L123) scroll to just below the docked player, not behind it
  const root = document.documentElement;
  const setH = () => root.style.setProperty("--player-h", notesCover(box) + "px");
  setH();
  new ResizeObserver(setH).observe(box);
  notesWide.addEventListener("change", setH);
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();

  // ✕ closes the video down to the bar; the same button, now ▶, shows it again
  function showVideo(open) {
    if (!open) yt?.pauseVideo();
    box.classList.toggle("open", open);
    const btn = box.querySelector("[data-close-player]"), label = open ? "關閉影片" : "顯示影片";
    btn?.setAttribute("aria-label", label);
    if (btn) btn.title = label;
  }
  box.querySelector("[data-close-player]")?.addEventListener("click", () => showVideo(!box.classList.contains("open")));
  const mini = box.querySelector("[data-mini]");
  mini?.addEventListener("click", () => {
    const on = box.classList.toggle("mini"), label = on ? "放大播放器" : "縮小播放器";
    mini.setAttribute("aria-pressed", String(on));
    mini.setAttribute("aria-label", label); mini.title = label;
  });
  if (!box.closest(".ts-page")) panelGrip(box);
  const hintBtn = box.querySelector("[data-hint]"), hint = box.querySelector(".player-hint");
  hintBtn?.addEventListener("click", () => {
    hint.hidden = !hint.hidden;
    hintBtn.setAttribute("aria-expanded", String(!hint.hidden));
  });

  return {
    ensure, poster, play, onTime: (f) => listeners.push(f), status, resumeAt, started: () => started,
    now: () => (started ? yt?.getCurrentTime?.() ?? 0 : resumeAt),
  };
};

// wide screens: a handle on the side panel's left edge sets its width (drag, or arrow keys; a double-click
// goes back to the default). The width is kept for every page; CSS still leaves the text at least 440px.
function panelGrip(box) {
  const root = document.documentElement, KEY = "panel-w", MIN = 320;
  const grip = document.createElement("div");
  grip.className = "panel-grip";
  grip.tabIndex = 0;
  grip.setAttribute("role", "separator");
  grip.setAttribute("aria-orientation", "vertical");
  grip.setAttribute("aria-label", "拖曳或用左右鍵調整右側面板寬度，按兩下恢復預設");
  grip.title = "拖曳調整面板寬度（按兩下恢復預設）";
  box.appendChild(grip);
  // widest the panel may be: what leaves the text column its 440px (plus the 28px gap)
  const max = () => Math.max(MIN, box.parentElement.clientWidth - 468);
  const set = (px, keep) => {
    const w = Math.round(Math.min(Math.max(px, MIN), max()));
    root.style.setProperty("--panel-w", w + "px");
    grip.setAttribute("aria-valuenow", String(w));
    if (keep) try { localStorage.setItem(KEY, String(w)); } catch (e) {}
  };
  try { const w = Number(localStorage.getItem(KEY)); if (w) root.style.setProperty("--panel-w", w + "px"); } catch (e) {}
  grip.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    grip.setPointerCapture(ev.pointerId);
    const x0 = ev.clientX, w0 = box.offsetWidth;
    root.classList.add("panel-dragging");
    // the handle is on the panel's left edge: dragging left widens it
    const move = (e) => set(w0 + x0 - e.clientX);
    const up = () => {
      root.classList.remove("panel-dragging");
      set(box.offsetWidth, true);
      grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up);
      grip.removeEventListener("pointercancel", up);
    };
    grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up);
    grip.addEventListener("pointercancel", up);
  });
  grip.addEventListener("keydown", (ev) => {
    const d = { ArrowLeft: 1, ArrowRight: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    set(box.offsetWidth + d * 24, true);
  });
  grip.addEventListener("dblclick", () => {
    root.style.removeProperty("--panel-w");
    grip.removeAttribute("aria-valuenow");
    try { localStorage.removeItem(KEY); } catch (e) {}
  });
}

// rows: [{ el, t, len }] in reading order, t = the row's own time or the last one before it.
// opt: { scroller: element | window | () => either (when it changes with the layout), cls, enabled(),
//        top() = px hidden under the player (window only) }
window.notesFollow = (player, rows, opt) => {
  // each row gets a start time: rows sharing one time split it by text length up to the next time
  const n = rows.length, s = new Array(n);
  let prev = 0;
  for (let i = 0; i < n; ) {
    const t0 = Math.max(rows[i].t, prev);
    let j = i + 1;
    while (j < n && rows[j].t <= t0) j++;
    const total = rows.slice(i, j).reduce((a, r) => a + r.len, 0) || 1;
    const t1 = j < n ? rows[j].t : t0 + total / 4;
    for (let k = i, acc = 0; k < j; k++) { s[k] = t0 + (t1 - t0) * acc / total; acc += rows[k].len; }
    prev = t0; i = j;
  }
  const dyn = typeof opt.scroller === "function";
  const scroller = dyn ? opt.scroller : () => opt.scroller;
  let active = -1, shown = -1, userScrolled = 0;
  // a scroller that changes: listen on the window, count only what happens in the current one
  notesOnManualScroll(dyn ? window : opt.scroller, (e) => {
    const sc = scroller();
    if (!dyn || sc === window || sc.contains(e?.target)) userScrolled = Date.now();
  });

  function follow(now, behavior = notesScroll()) {
    let lo = 0, hi = n - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m] <= now) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k < 0) return;
    if (k !== active) {
      rows[active]?.el.classList.remove(opt.cls);
      rows[k].el.classList.add(opt.cls);
      active = k;
    }
    if (!opt.enabled() || Date.now() - userScrolled < 5000) return;
    const sc = scroller(), win = sc === window;
    // not yet played: only the resume point moves the view, and never past a #L link
    if (!player.started() && (!player.resumeAt || (win && location.hash))) return;
    // when a new row starts, bring it to the top of the view
    if (k === shown) return;
    shown = k;
    const el = rows[k].el;
    const top = win ? el.getBoundingClientRect().top + scrollY - opt.top() - 8
      : el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 4;
    sc.scrollTo({ top, behavior });
    if (!win) settle(sc, k);
  }
  // panel rows in blocks not yet laid out hold estimated heights (reader.js), so a long scroll can land
  // off the row, and blocks that render beside it can move it again: once the scroll ends, put the row
  // back at the top until it stays there
  function settle(sc, k) {
    let started = false;
    const fix = (tries) => {
      if (shown !== k || Date.now() - userScrolled < 5000) return;
      const d = rows[k].el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 4;
      if (Math.abs(d) > 4) sc.scrollTo({ top: sc.scrollTop + d, behavior: "auto" });
      if (Math.abs(d) > 4 && tries > 1) requestAnimationFrame(() => requestAnimationFrame(() => fix(tries - 1)));
    };
    const start = () => {
      if (started) return;
      started = true;
      sc.removeEventListener("scrollend", start);
      fix(6);
    };
    sc.addEventListener("scrollend", start);
    setTimeout(start, 1200);
  }
  player.onTime(follow);
  if (player.resumeAt) follow(player.resumeAt);
  return {
    resume: () => { userScrolled = 0; shown = -1; },
    // jump straight to the row at `now`, as if the reader had just arrived
    sync: (now) => { userScrolled = 0; shown = -1; follow(now, "auto"); },
  };
};

// the transcript page's paragraphs (.ts), on that page or shown inside the note page:
// time links seek the player; the paragraph being spoken is marked and, while enabled(), kept in view.
// scroller: what scrolls them (see notesFollow), the window unless they sit in the side panel
window.notesTranscript = (player, box, ts, enabled, scroller = window) => {
  ts.addEventListener("click", (ev) => {
    const a = ev.target.closest("a.tc[data-t]");
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault();
    player.play(Number(a.dataset.t));
  });
  const rows = [...ts.querySelectorAll("p")]
    .map((p) => ({ el: p, t: Number(p.querySelector("a.tc")?.dataset.t ?? NaN), len: p.textContent.length }))
    .filter((r) => !Number.isNaN(r.t));
  if (!rows.length) return null;
  return notesFollow(player, rows, {
    scroller, cls: "now", enabled,
    top: () => (notesBeside(box) ? 0 : Math.max(0, box.getBoundingClientRect().bottom) + notesBar(box)),
  });
};
// 〔行N〕 counts physical lines, so N may be a blank one: the nearest paragraph at or before it
window.notesLine = (n) => {
  for (; n > 0; n--) { const el = document.getElementById("L" + n); if (el) return el; }
  return null;
};
