(function () {
  'use strict';
  window.__erroresPrueba = [];
  window.addEventListener('error', function (e) {
    if (e && e.target && e.target !== window && (e.target.src || e.target.href)) {
      window.__erroresPrueba.push('recurso: ' + (e.target.src || e.target.href));
    } else {
      window.__erroresPrueba.push(String(e.message || e) + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    window.__erroresPrueba.push('rechazo: ' + String(e.reason));
  });
  var original = console.error;
  console.error = function () {
    try {
      window.__erroresPrueba.push('console.error: ' + Array.prototype.slice.call(arguments).join(' '));
    } catch (e) { /* sin acción */ }
    return original.apply(console, arguments);
  };
})();
