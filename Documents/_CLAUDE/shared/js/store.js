// ── shared/js/store.js ────────────────────────────────────────────
// Wrapper localStorage avec fallback mémoire (clé préfixée 'ab3_')
// ─────────────────────────────────────────────────────────────────

var _storeMem = {};
var S = {
  get: function(k) {
    try {
      var raw = localStorage.getItem('ab3_' + k);
      if (raw !== null) return JSON.parse(raw);
    } catch(e) {}
    return _storeMem[k] !== undefined ? _storeMem[k] : null;
  },
  set: function(k, v) {
    _storeMem[k] = v;
    try { localStorage.setItem('ab3_' + k, JSON.stringify(v)); } catch(e) {}
    return v;
  },
  del: function(k) {
    delete _storeMem[k];
    try { localStorage.removeItem('ab3_' + k); } catch(e) {}
  }
};
