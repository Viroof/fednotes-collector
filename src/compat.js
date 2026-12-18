/*
 * FedNotes Collector - cross-browser compatibility layer.
 * Wraps the Chrome / Firefox Manifest V3 extension APIs behind one interface
 * for extension pages (background, sidebar, options, print).
 */
(function initFednotesCompat(root) {
  "use strict";

  const FEDERICA_ORIGINS = ["*://*.federica.eu/*"];
  const SESSION_PREFIX = "_session_";

  function createCompat(apiOverride) {
    function getApi() {
      return apiOverride || root.browser || root.chrome || null;
    }

    function requireApi() {
      const api = getApi();
      if (!api) throw new Error("Extension API unavailable");
      return api;
    }

    function toPromise(value) {
      return Promise.resolve(value);
    }

    function errorMessage(err) {
      if (err && typeof err.message === "string") return err.message;
      return String(err || "Unknown error");
    }

    function isFirefox() {
      try {
        const api = getApi();
        const base = api && api.runtime && typeof api.runtime.getURL === "function" ? api.runtime.getURL("") : "";
        return typeof base === "string" && base.startsWith("moz-extension://");
      } catch {
        return false;
      }
    }

    function getBrowserBrand() {
      return isFirefox() ? "Firefox" : "Chrome";
    }

    function onMessage(handler) {
      const api = requireApi();
      const listener = (message, sender, sendResponse) => {
        let result;
        try {
          result = handler(message, sender);
        } catch (err) {
          sendResponse({ ok: false, error: errorMessage(err) });
          return false;
        }
        if (result === undefined) return false;
        Promise.resolve(result).then(
          (value) => {
            try {
              sendResponse(value);
            } catch {
              /* receiver already gone */
            }
          },
          (err) => {
            try {
              sendResponse({ ok: false, error: errorMessage(err) });
            } catch {
              /* receiver already gone */
            }
          }
        );
        return true;
      };
      api.runtime.onMessage.addListener(listener);
      return listener;
    }

    function sendMessage(msg) {
      try {
        return toPromise(requireApi().runtime.sendMessage(msg));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function sendTabMessage(tabId, msg, options = { frameId: 0 }) {
      try {
        return toPromise(requireApi().tabs.sendMessage(tabId, msg, options));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function executeContentScript(tabId, files = ["src/content.js"]) {
      try {
        return toPromise(
          requireApi().scripting.executeScript({ target: { tabId, frameIds: [0] }, files })
        );
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function tabsQuery(queryInfo) {
      try {
        return toPromise(requireApi().tabs.query(queryInfo));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function tabsGet(tabId) {
      try {
        return toPromise(requireApi().tabs.get(tabId));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function tabsCreate(props) {
      try {
        return toPromise(requireApi().tabs.create(props));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function tabsOnUpdated(fn) {
      requireApi().tabs.onUpdated.addListener(fn);
    }

    function tabsOnRemoved(fn) {
      requireApi().tabs.onRemoved.addListener(fn);
    }

    function storageLocalGet(keys) {
      try {
        return toPromise(requireApi().storage.local.get(keys)).then((data) => data || {});
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function storageLocalSet(obj) {
      try {
        return toPromise(requireApi().storage.local.set(obj));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function storageLocalRemove(keys) {
      try {
        return toPromise(requireApi().storage.local.remove(keys));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function hasSessionStorage() {
      const api = getApi();
      return Boolean(api && api.storage && api.storage.session && typeof api.storage.session.get === "function");
    }

    function toKeyList(keys) {
      if (keys === null || keys === undefined) return null;
      if (typeof keys === "string") return [keys];
      if (Array.isArray(keys)) return keys.slice();
      if (typeof keys === "object") return Object.keys(keys);
      return [];
    }

    function storageSessionGet(keys) {
      try {
        const api = requireApi();
        if (hasSessionStorage()) {
          return toPromise(api.storage.session.get(keys)).then((data) => data || {});
        }
        const list = toKeyList(keys);
        const defaults = keys && typeof keys === "object" && !Array.isArray(keys) ? keys : {};
        const query = list === null ? null : list.map((k) => SESSION_PREFIX + k);
        return toPromise(api.storage.local.get(query)).then((data) => {
          const out = {};
          const source = data || {};
          if (list === null) {
            for (const key of Object.keys(source)) {
              if (key.startsWith(SESSION_PREFIX)) out[key.slice(SESSION_PREFIX.length)] = source[key];
            }
            return out;
          }
          for (const key of list) {
            const prefixed = SESSION_PREFIX + key;
            if (Object.prototype.hasOwnProperty.call(source, prefixed)) out[key] = source[prefixed];
            else if (Object.prototype.hasOwnProperty.call(defaults, key)) out[key] = defaults[key];
          }
          return out;
        });
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function storageSessionSet(obj) {
      try {
        const api = requireApi();
        if (hasSessionStorage()) return toPromise(api.storage.session.set(obj));
        const prefixed = {};
        for (const key of Object.keys(obj || {})) prefixed[SESSION_PREFIX + key] = obj[key];
        return toPromise(api.storage.local.set(prefixed));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function storageSessionRemove(keys) {
      try {
        const api = requireApi();
        if (hasSessionStorage()) return toPromise(api.storage.session.remove(keys));
        const list = toKeyList(keys) || [];
        return toPromise(api.storage.local.remove(list.map((k) => SESSION_PREFIX + k)));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function clearSessionFallback() {
      try {
        const api = requireApi();
        return toPromise(api.storage.local.get(null)).then((data) => {
          const stale = Object.keys(data || {}).filter((k) => k.startsWith(SESSION_PREFIX));
          if (stale.length === 0) return undefined;
          return api.storage.local.remove(stale);
        });
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function alarmsCreate(name, info) {
      try {
        return toPromise(requireApi().alarms.create(name, info));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function alarmsClear(name) {
      try {
        return toPromise(requireApi().alarms.clear(name));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function alarmsOnAlarm(fn) {
      requireApi().alarms.onAlarm.addListener(fn);
    }

    function hasHostPermission(origins = FEDERICA_ORIGINS) {
      try {
        return toPromise(requireApi().permissions.contains({ origins })).then(Boolean, () => false);
      } catch {
        return Promise.resolve(false);
      }
    }

    function requestHostPermission(origins = FEDERICA_ORIGINS) {
      try {
        return toPromise(requireApi().permissions.request({ origins })).then(Boolean);
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function setActionBadge(text, color) {
      try {
        const api = requireApi();
        const action = api.action || api.browserAction;
        if (!action) return Promise.resolve();
        const jobs = [toPromise(action.setBadgeText({ text: text || "" }))];
        if (color) jobs.push(toPromise(action.setBadgeBackgroundColor({ color })));
        return Promise.all(jobs).then(() => undefined, () => undefined);
      } catch {
        return Promise.resolve();
      }
    }

    function openOptionsPage() {
      try {
        return toPromise(requireApi().runtime.openOptionsPage());
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function getURL(path) {
      return requireApi().runtime.getURL(path);
    }

    function getManifest() {
      return requireApi().runtime.getManifest();
    }

    function getUILanguage() {
      try {
        const api = getApi();
        return (api && api.i18n && api.i18n.getUILanguage && api.i18n.getUILanguage()) || "en";
      } catch {
        return "en";
      }
    }

    function setupSidePanel() {
      const api = getApi();
      if (!api) return;
      if (isFirefox()) {
        const action = api.action || api.browserAction;
        if (action && action.onClicked && api.sidebarAction) {
          action.onClicked.addListener(() => {
            api.sidebarAction.toggle();
          });
        }
        return;
      }
      if (api.sidePanel && typeof api.sidePanel.setPanelBehavior === "function") {
        toPromise(api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })).catch(() => {});
      }
    }

    function onInstalled(fn) {
      requireApi().runtime.onInstalled.addListener(fn);
    }

    function onStartup(fn) {
      requireApi().runtime.onStartup.addListener(fn);
    }

    return {
      createCompat,
      isFirefox,
      getBrowserBrand,
      onMessage,
      sendMessage,
      sendTabMessage,
      executeContentScript,
      tabsQuery,
      tabsGet,
      tabsCreate,
      tabsOnUpdated,
      tabsOnRemoved,
      storageLocalGet,
      storageLocalSet,
      storageLocalRemove,
      storageSessionGet,
      storageSessionSet,
      storageSessionRemove,
      clearSessionFallback,
      alarmsCreate,
      alarmsClear,
      alarmsOnAlarm,
      hasHostPermission,
      requestHostPermission,
      setActionBadge,
      openOptionsPage,
      getURL,
      getManifest,
      getUILanguage,
      setupSidePanel,
      onInstalled,
      onStartup
    };
  }

  const compat = createCompat();
  root.FEDNOTES_COMPAT = compat;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = compat;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
