// ==UserScript==
// @name         WME URLoc (SDK)
// @version      2026.12.19.001
// @description  Оновлює URL сторінки під поточну позицію WME (тільки новий SDK)
// @include      /^https:\/\/(www|beta)\.waze\.com(\/\w{2,3}|\/\w{2,3}-\w{2,3}|\/\w{2,3}-\w{2,3}-\w{2,3})?\/editor\b/
// @grant        none
// @namespace    https://greasyfork.org/users/166361
// ==/UserScript==

(function () {
    "use strict";

    let sdk;
    let moveTimer = null;
    // Останні записані значення, щоб не переписувати URL без потреби
    let last = { lat: null, lon: null, zoom: null };

    // Чи є виділений об'єкт (SDK повертає null, коли виділення немає)
    function hasActiveSelection() {
        try {
            const sel = sdk.Editing.getSelection();
            return !!(sel && sel.ids && sel.ids.length);
        } catch (e) {
            return false;
        }
    }

    // Записує центр і зум карти в адресний рядок
    function updateURL() {
        // Поки користувач працює з виділеним об'єктом, URL не чіпаємо
        if (hasActiveSelection()) return;

        let center, zoom;
        try {
            center = sdk.Map.getMapCenter(); // вже у градусах: { lon, lat }
            zoom = sdk.Map.getZoomLevel();
        } catch (e) {
            return; // карта ще не готова
        }
        if (!center || zoom == null) return;

        // Округлюємо до 5 знаків, як і в оригіналі
        const lon = Math.round(center.lon * 100000) / 100000;
        const lat = Math.round(center.lat * 100000) / 100000;

        if (last.lat === lat && last.lon === lon && last.zoom === zoom) return;

        const url = new URL(window.location.href);
        url.searchParams.set("lon", String(lon));
        url.searchParams.set("lat", String(lat));
        url.searchParams.set("zoomLevel", String(zoom));

        // replaceState, щоб не засмічувати історію браузера
        window.history.replaceState(window.history.state, document.title, url.toString());
        last = { lat, lon, zoom };
    }

    // Затримка 600 мс після останньої події руху/зуму
    function scheduleUpdate() {
        clearTimeout(moveTimer);
        moveTimer = setTimeout(updateURL, 600);
    }

    // Ініціалізація: чекаємо SDK, потім повної готовності WME
    window.SDK_INITIALIZED.then(() => {
        sdk = getWmeSdk({ scriptId: "wme-urloc", scriptName: "WME URLoc" });
        sdk.Events.once({ eventName: "wme-ready" }).then(() => {
            sdk.Events.on({ eventName: "wme-map-move-end", eventHandler: scheduleUpdate });
            sdk.Events.on({ eventName: "wme-map-zoom-changed", eventHandler: scheduleUpdate });
        });
    });
})();
