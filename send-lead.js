// Отправка заявки: боту (он делает PDF и присылает команде) и, если настроено, в Google Таблицу.
// Адреса задаются в config.js: botEndpoint и sheetEndpoint.
(function () {
  'use strict';
  var CFG = window.CLOUD_CONFIG || {};

  function toSheet(p) {
    var d = new URLSearchParams();
    ['source', 'name', 'contact', 'message', 'services', 'estimate', 'brief'].forEach(function (k) {
      if (typeof p[k] === 'string') d.append(k, p[k]);
    });
    return fetch(CFG.sheetEndpoint, { method: 'POST', mode: 'no-cors', body: d });
  }

  function toBot(p) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    return fetch(CFG.botEndpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(p),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j.ok) return j;
        var err = new Error(j.message || 'Сервер не принял заявку.');
        err.userMessage = j.message || '';
        throw err;
      });
    }).then(function (j) { if (timer) clearTimeout(timer); return j; },
            function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  // payload: source, name, contact, message, services, estimate, brief (строки)
  // и по желанию pairs и calc: массивы пар [название, значение] для PDF.
  // Возвращает промис. { demo: true }, если ни один адрес не настроен.
  // Если страницу открыли файлом (file://), относительный адрес никуда не ведёт: остаёмся в демо-режиме.
  if (location.protocol === 'file:' && CFG.botEndpoint && CFG.botEndpoint.charAt(0) === '/') {
    CFG = Object.assign({}, CFG, { botEndpoint: '' });
  }

  window.cloudSendLead = function (payload) {
    if (!CFG.botEndpoint && !CFG.sheetEndpoint) return Promise.resolve({ demo: true });
    if (CFG.botEndpoint) {
      if (CFG.sheetEndpoint) toSheet(payload).catch(function () {}); // таблица как резервная копия, ошибки не важны
      return toBot(payload);
    }
    return toSheet(payload);
  };
})();
