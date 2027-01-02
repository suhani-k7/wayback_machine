/**
 * Cookie consent loader — injects stylesheet and banner script from CDN base (data-base).
 * Production path: cookie-consent/v1/sdk/cookie-consent-loader.js
 */
(function amlCookieConsentLoader() {
  var script = document.currentScript;
  if (!script) return;

  var base = script.getAttribute("data-base") || "";
  if (base && base.charAt(base.length - 1) !== "/") base += "/";

  var cssHref = script.getAttribute("data-css") || base + "sdk/cookie-consent.css";
  var bannerSrc = script.getAttribute("data-banner") || base + "sdk/cookie-consent-banner.js";

  var link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = cssHref;
  document.head.appendChild(link);

  function injectBannerScript() {
    var banner = document.createElement("script");
    banner.src = bannerSrc;
    banner.setAttribute("data-config-url", script.getAttribute("data-config-url") || base + "assets/config_active.json");
    banner.setAttribute("data-text-url", script.getAttribute("data-text-url") || base + "assets/en.json");
    banner.setAttribute("data-consent-url", script.getAttribute("data-consent-url") || "");
    banner.setAttribute("data-site", script.getAttribute("data-site") || "demo");
    var locationUrl = script.getAttribute("data-location-url");
    if (locationUrl) banner.setAttribute("data-location-url", locationUrl);
    document.head.appendChild(banner);
  }

  /* Dynamically injected scripts must not rely on defer; wait for body when loader is in <head>. */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectBannerScript);
  } else {
    injectBannerScript();
  }
})();