// Google Analytics behind an opt-in banner, shared by every tiedy.com site. Nothing is requested from Google and no
// cookie is set until the visitor presses Accept; Decline, or a browser sending Global Privacy Control, keeps it off.
// The choice lives in localStorage "tiedy-consent" ("granted" | "denied"), one per origin, so it covers every app.
// Any element with [data-consent-open] (the footer's Cookie settings link) is unhidden and reopens the banner;
// withdrawing deletes the _ga cookies and reloads. With GA_ID empty, or off tiedy.com, the script does nothing.
// ES5 on purpose: dharma-notes keeps an old-browser mode, and this file must parse there.
(function () {
  var GA_ID = "G-776XSHGV5S";
  var HOSTS = ["tiedy.com", "www.tiedy.com"];
  var KEY = "tiedy-consent";
  if (!GA_ID || HOSTS.indexOf(location.hostname) < 0) return;

  var en = (document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  var T = en ? {
    text: "May this site use Google Analytics to see how long pages are read, so they can be improved? It stays off unless you agree: no Google script, no cookies.",
    short: "May this site use Google Analytics to see how pages are read? Off unless you agree: no Google script, no cookies.",
    more: "Privacy", href: "/dharma-translations/#privacy", yes: "Accept", no: "Decline", label: "Cookie consent"
  } : {
    text: "本站想用 Google Analytics 了解各頁的閱讀時間，以便改進內容。你同意才會啟用；不同意則不載入 Google 的程式，也不設任何 Cookie。",
    short: "本站可否用 Google Analytics 了解各頁的閱讀時間？你同意才啟用；否則不載入 Google 的程式，也不設 Cookie。",
    more: "隱私說明", href: "/dharma-notes/about/#privacy", yes: "同意", no: "不同意", label: "Cookie 同意"
  };

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function put(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function load() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted"
    });
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  function clearCookies() {
    var names = document.cookie.split(";"), host = location.hostname, parts = host.split(".");
    var domains = ["", host, "." + host, "." + parts.slice(-2).join(".")];
    for (var i = 0; i < names.length; i++) {
      var n = names[i].split("=")[0].replace(/^\s+|\s+$/g, "");
      if (n !== "_ga" && n.indexOf("_ga_") !== 0) continue;
      for (var j = 0; j < domains.length; j++) {
        document.cookie = n + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (domains[j] ? "; domain=" + domains[j] : "");
      }
    }
  }

  var box = null;
  function close() { if (box && box.parentNode) box.parentNode.removeChild(box); box = null; }
  function decide(v) {
    var was = get();
    put(v);
    close();
    if (v === "granted" && was !== "granted") load();
    if (v === "denied" && was === "granted") { clearCookies(); location.reload(); }
  }
  function show() {
    if (box) return;
    box = document.createElement("div");
    box.className = "consent";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", T.label);
    box.innerHTML = '<p class="consent-t"><span class="consent-long"></span><span class="consent-short"></span></p><p class="consent-act">'
      + '<button type="button" class="btn" data-v="granted"></button>'
      + '<button type="button" class="btn" data-v="denied"></button>'
      + '<a class="consent-more"></a></p>';
    box.querySelector(".consent-long").textContent = T.text;
    box.querySelector(".consent-short").textContent = T.short;
    var b = box.getElementsByTagName("button");
    b[0].textContent = T.yes; b[1].textContent = T.no;
    b[0].onclick = function () { decide("granted"); };
    b[1].onclick = function () { decide("denied"); };
    var a = box.querySelector(".consent-more");
    a.href = T.href; a.textContent = T.more;
    document.body.appendChild(box);
  }

  function init() {
    var links = document.querySelectorAll("[data-consent-open]");
    for (var i = 0; i < links.length; i++) {
      links[i].hidden = false;
      links[i].onclick = function (e) { e.preventDefault(); show(); };
    }
    var c = get();
    if (c === "granted") load();
    else if (c !== "denied" && !navigator.globalPrivacyControl) show();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
