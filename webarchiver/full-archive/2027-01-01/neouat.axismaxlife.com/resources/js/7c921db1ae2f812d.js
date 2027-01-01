/**
 * Axis Max Life cookie consent banner (user-story contract; content from CDN JSON).
 */
(function amlCookieConsentBanner() {
  "use strict";

  var COOKIE_NAMES = {
    uuid: "aml_cookie_consent_uuid",
    policyVersion: "aml_cookie_consent_policy_version",
    consents: "aml_cookie_consents",
  };

  var ONE_YEAR_SECONDS = 31536000;
  var recorded = false;
  var config = null;
  var text = null;
  var locationValue = "";
  var bannerEl = null;

  var script = document.currentScript;
  if (!script) {
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && scripts[i].src.indexOf("cookie-consent-banner") !== -1) {
        script = scripts[i];
        break;
      }
    }
  }
  if (!script) return;

  var configUrl = script.getAttribute("data-config-url");
  var textUrl = script.getAttribute("data-text-url");
  var consentUrl = script.getAttribute("data-consent-url");
  var locationUrl = script.getAttribute("data-location-url");

  function getCapturedOn() {
    var loc = window.location;
    if (!loc.pathname || loc.pathname === "/") {
      return loc.origin + "/";
    }
    return loc.href.split("#")[0];
  }

  function parseCookies() {
    var out = {};
    var parts = document.cookie ? document.cookie.split(";") : [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      var eq = p.indexOf("=");
      if (eq === -1) continue;
      var key = p.slice(0, eq);
      var val = p.slice(eq + 1);
      try {
        out[key] = decodeURIComponent(val);
      } catch (e) {
        out[key] = val;
      }
    }
    return out;
  }

  function setCookie(name, value, maxAgeSeconds) {
    var secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      name +
      "=" +
      encodeURIComponent(value) +
      "; Path=/" +
      "; Max-Age=" +
      maxAgeSeconds +
      "; SameSite=Lax" +
      secure;
  }

  function policyFromToken(raw) {
    if (!raw) return null;
    var idx = raw.lastIndexOf(":");
    if (idx === -1) return null;
    var ver = parseInt(raw.slice(idx + 1), 10);
    return isNaN(ver) ? null : ver;
  }

  function hasValidConsent(cookies, policyVersion) {
    if (!cookies[COOKIE_NAMES.consents]) return false;
    if (!cookies[COOKIE_NAMES.uuid] || !cookies[COOKIE_NAMES.policyVersion]) return false;
    if (cookies[COOKIE_NAMES.uuid] !== cookies[COOKIE_NAMES.policyVersion]) return false;
    var storedPolicy = policyFromToken(cookies[COOKIE_NAMES.uuid]);
    if (storedPolicy === null) return false;
    return storedPolicy === policyVersion;
  }

  function generateUuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function hideBanner() {
    if (bannerEl) bannerEl.setAttribute("hidden", "hidden");
  }

  function showBanner() {
    if (bannerEl) bannerEl.removeAttribute("hidden");
  }

  function onFirstClick(ev) {
    if (recorded) return;
    recorded = true;
    document.removeEventListener("click", onFirstClick, true);
    recordConsent();
    hideBanner();
    if (ev && ev.preventDefault && ev.target && ev.target.classList.contains("aml-cc-banner__close")) {
      ev.preventDefault();
    }
  }

  /** Consents cookie JSON (story §6.3). */
  function buildConsentsCookieJson(uuid, policyVersion, tsSec) {
    return {
      visitor_id: uuid,
      policy_version: String(policyVersion),
      location: locationValue || "",
      lang: "en",
      status: "record-consentsuccess",
      implied_consent: true,
      ts: String(tsSec),
    };
  }

  function buildServerPayload(uuid, policyVersion, tsSec, consentDetails) {
    return {
      uuid: uuid,
      policy_version: policyVersion,
      captured_on: getCapturedOn(),
      cookie_consents: [{ granted: true, timestamp: tsSec }],
      cookie_consent_details: consentDetails,
    };
  }

  function postConsent(body) {
    if (!consentUrl) return Promise.resolve();
    return fetch(consentUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    }).catch(function () {
      /* cookies still set if POST fails */
    });
  }

  function recordConsent() {
    if (!config) return;
    var policyVersion = config.policy_version;
    var uuid = generateUuid();
    var tsSec = Math.floor(Date.now() / 1000);
    var token = uuid + ":" + policyVersion;
    var consentDetails = buildConsentsCookieJson(uuid, policyVersion, tsSec);

    setCookie(COOKIE_NAMES.uuid, token, ONE_YEAR_SECONDS);
    setCookie(COOKIE_NAMES.policyVersion, token, ONE_YEAR_SECONDS);
    setCookie(COOKIE_NAMES.consents, JSON.stringify(consentDetails), ONE_YEAR_SECONDS);

    postConsent(buildServerPayload(uuid, policyVersion, tsSec, consentDetails));

    window.dispatchEvent(
      new CustomEvent("aml-cookie-consent-recorded", {
        detail: { uuid: uuid, policy_version: policyVersion },
      })
    );
  }

  function renderBanner(copy) {
    if (bannerEl) return;

    bannerEl = document.createElement("aside");
    bannerEl.className = "aml-cc-banner aml-cc-theme-axm cc-window cc-banner cc-bottom";
    bannerEl.setAttribute("role", "dialog");
    bannerEl.setAttribute("aria-labelledby", "aml-cc-title");
    bannerEl.setAttribute("aria-describedby", "aml-cc-desc");

    var messageContainer = document.createElement("div");
    messageContainer.className = "cc-message-container";

    var message = document.createElement("div");
    message.className = "cc-message";

    var title = document.createElement("h2");
    title.id = "aml-cc-title";
    title.className = "cc-header aml-cc-banner__title";
    title.textContent = copy.title;

    var body = document.createElement("p");
    body.id = "aml-cc-desc";
    body.className = "aml-cc-banner__text";
    if (copy.body) body.appendChild(document.createTextNode(copy.body));

    var policyLink = document.createElement("a");
    policyLink.className = "aml-cc-banner__link cc-link";
    policyLink.href = copy.policyLinkHref || "/cookie-policy";
    policyLink.textContent = copy.policyLinkLabel || "Cookie Policy";
    body.appendChild(policyLink);
    body.appendChild(document.createTextNode("."));

    message.appendChild(title);
    message.appendChild(body);
    messageContainer.appendChild(message);

    var compliance = document.createElement("div");
    compliance.className = "cc-compliance";

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "cc-btn cc-dismiss aml-cc-banner__close";
    closeBtn.textContent = copy.closeLabel || "Close";
    closeBtn.addEventListener("click", onFirstClick);

    compliance.appendChild(closeBtn);
    bannerEl.appendChild(messageContainer);
    bannerEl.appendChild(compliance);

    function mount() {
      if (!document.body) return;
      document.body.appendChild(bannerEl);
      document.addEventListener("click", onFirstClick, true);
    }
    if (document.body) mount();
    else document.addEventListener("DOMContentLoaded", mount);
  }

  /**
   * When data-location-url is set (future Location Service), fetch country#region (e.g. MH#IN).
   * Plain text or JSON { "location": "MH#IN" }.
   */
  function fetchLocationFromApi() {
    return fetch(locationUrl, { credentials: "same-origin" })
      .then(function (res) {
        return res.text();
      })
      .then(function (raw) {
        var t = raw.trim();
        if (t.indexOf("{") === 0) {
          try {
            var j = JSON.parse(t);
            return j.location || j.region_country || "";
          } catch (e) {
            return "";
          }
        }
        return t;
      })
      .catch(function () {
        return "";
      });
  }

  function resolveLocationForConsent() {
    if (locationUrl) return fetchLocationFromApi();
    return Promise.resolve("");
  }

  function start() {
    var cookies = parseCookies();
    if (hasValidConsent(cookies, config.policy_version)) {
      window.dispatchEvent(
        new CustomEvent("aml-cookie-consent-skipped", {
          detail: { reason: "valid_consent_cookie", policy_version: config.policy_version },
        })
      );
      return;
    }
    renderBanner(text);
    showBanner();
    window.dispatchEvent(new CustomEvent("aml-cookie-consent-ready", { detail: {} }));
  }

  function fetchJson(url, label) {
    return fetch(url, { credentials: "same-origin" }).then(function (r) {
      if (!r.ok) throw new Error(label + " HTTP " + r.status + " for " + url);
      return r.json();
    });
  }

  if (!configUrl || !textUrl) {
    console.error("[aml-cookie-consent] missing data-config-url or data-text-url on banner script");
    return;
  }

  Promise.all([fetchJson(configUrl, "config"), fetchJson(textUrl, "text"), resolveLocationForConsent()])
    .then(function (results) {
      config = results[0];
      text = results[1];
      locationValue = results[2];
      if (config.auto_blocking_enabled) {
        /* Story: auto_blocking_enabled stays false; SDK does not block tags */
      }
      start();
    })
    .catch(function (err) {
      console.error("[aml-cookie-consent] failed to load config or text", err);
      window.dispatchEvent(
        new CustomEvent("aml-cookie-consent-error", { detail: { message: String(err && err.message ? err.message : err) } })
      );
    });
})();