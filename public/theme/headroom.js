// tiedy theme — headroom (markup contract: README.md). Load with `defer` after chrome.js, on every page.
// The header stays at the top of the window: it slides away while the reader scrolls down and returns when they
// scroll up by hand (touch, wheel, keys). A scroll the page makes itself (follow-along, 目次 jump) only hides it,
// so it never lands on top of the line just scrolled to. Sets html.headroom and --head-off (the header's height
// while shown, 0 while hidden): every sticky bar uses `top: var(--head-off, 0px)`. Adds the 頂部 / Top button.
(() => {
  const head = document.querySelector(".site-head");
  if (!head) return;
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
  const en = /^en/i.test(root.lang);
  root.classList.add("headroom");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.hidden = true;
  btn.setAttribute("aria-label", en ? "Back to top" : "回到頁首");
  btn.innerHTML = '<span aria-hidden="true">↑</span>' + (en ? "Top" : "頂部");
  document.body.appendChild(btn);

  let hidden = false, lastY = scrollY, queued = false, gesture = -1e9, prevEvt = -1e9, byHand = false, toTop = false;
  const offset = () => root.style.setProperty("--head-off", (hidden ? 0 : head.offsetHeight) + "px");
  const set = (h) => { if (h !== hidden) { hidden = h; head.classList.toggle("head-hidden", h); offset(); } };
  const mark = () => { gesture = performance.now(); };
  for (const t of ["wheel", "touchstart", "touchmove"]) addEventListener(t, mark, { passive: true });
  addEventListener("keydown", (e) => { if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) mark(); });

  const update = () => {
    queued = false;
    const now = performance.now(), y = scrollY, dy = y - lastY;
    // momentum after a flick keeps the scroll events coming: the chain stays "by hand" while they do
    byHand = now - gesture < 600 || (byHand && now - prevEvt < 250);
    prevEvt = now;
    if (toTop && y <= 1) toTop = false;
    if (toTop || y <= head.offsetHeight || head.classList.contains("menu-open")) {
      set(false); lastY = y;
    } else if (dy > 6) { set(true); lastY = y; }
    else if (dy < -6) { set(!byHand); lastY = y; }
    btn.hidden = y < innerHeight * 1.5;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  head.addEventListener("focusin", () => set(false));
  new ResizeObserver(offset).observe(head);

  btn.addEventListener("click", () => {
    toTop = true;
    set(false);
    scrollTo({ top: 0, behavior: still.matches ? "auto" : "smooth" });
    const toggle = head.querySelector(".menu-toggle");
    const target = toggle && toggle.offsetParent ? toggle : head.querySelector("nav a, .brand a");
    if (target) target.focus({ preventScroll: true });
  });
  offset();
  update();
})();
