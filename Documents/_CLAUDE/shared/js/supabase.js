// ── shared/js/supabase.js ─────────────────────────────────────────
// Client Supabase unifié — chargé avant tout autre script
// TODO production : remplacer par des variables d'env Vercel
// ─────────────────────────────────────────────────────────────────

var SUPABASE_URL  = 'https://jxytzhpyengfqlfnzagg.supabase.co';
var SUPABASE_KEY  = 'sb_publishable_tlWC1Yo5Eohm6wBp3O-oMg_3ASIix0L';
var SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp4eXR6aHB5ZW5nZnFsZm56YWdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MTY2MDksImV4cCI6MjA5NjQ5MjYwOX0.F8NOo4iqwWgoeSqjl4WWJdEXZ5b6p4Tqp3xAmciSBJY';

// ── Objet SB complet (directeur + chauffeur) ──────────────────────
var SB = {
  _h: function() {
    return {
      'Content-Type':  'application/json',
      'apikey':        SUPABASE_KEY,
      'Authorization': 'Bearer ' + SUPABASE_KEY,
      'Prefer':        'return=representation'
    };
  },

  select: async function(table, params) {
    var url = SUPABASE_URL + '/rest/v1/' + table + '?select=*';
    if (params) url += '&' + params;
    var r = await fetch(url, { headers: SB._h() });
    if (!r.ok) { console.error('SB.select', table, r.status); return []; }
    return r.json();
  },

  selectWhere: async function(table, col, val) {
    return SB.select(table, col + '=eq.' + encodeURIComponent(val));
  },

  insert: async function(table, obj) {
    var r = await fetch(SUPABASE_URL + '/rest/v1/' + table, {
      method: 'POST', headers: SB._h(), body: JSON.stringify(obj)
    });
    if (!r.ok) { console.error('SB.insert', table, r.status); return null; }
    var res = await r.json();
    return Array.isArray(res) ? res[0] : res;
  },

  upsert: async function(table, obj, conflitCol) {
    var filterParts = [];
    if (conflitCol) {
      conflitCol.split(',').map(function(c) { return c.trim(); }).forEach(function(col) {
        if (obj[col] !== undefined && obj[col] !== null)
          filterParts.push(col + '=eq.' + encodeURIComponent(obj[col]));
      });
    }
    if (filterParts.length) {
      var rPatch = await fetch(SUPABASE_URL + '/rest/v1/' + table + '?' + filterParts.join('&'), {
        method: 'PATCH', headers: SB._h(), body: JSON.stringify(obj)
      });
      if (rPatch.ok) {
        var patched = await rPatch.json();
        if (Array.isArray(patched) && patched.length > 0) return patched[0];
        if (!Array.isArray(patched) && patched) return patched;
      }
    }
    var rPost = await fetch(SUPABASE_URL + '/rest/v1/' + table, {
      method: 'POST', headers: SB._h(), body: JSON.stringify(obj)
    });
    if (!rPost.ok) { console.error('SB.upsert POST', table, rPost.status); return null; }
    var res = await rPost.json();
    return Array.isArray(res) ? res[0] : res;
  },

  update: async function(table, col, val, obj) {
    var r = await fetch(SUPABASE_URL + '/rest/v1/' + table + '?' + col + '=eq.' + encodeURIComponent(val), {
      method: 'PATCH', headers: SB._h(), body: JSON.stringify(obj)
    });
    if (!r.ok) { console.error('SB.update', table, r.status); return null; }
    return r.json();
  },

  delete: async function(table, col, val) {
    var r = await fetch(SUPABASE_URL + '/rest/v1/' + table + '?' + col + '=eq.' + encodeURIComponent(val), {
      method: 'DELETE', headers: SB._h()
    });
    if (!r.ok) { console.error('SB.delete', table, r.status); return false; }
    return true;
  },

  getConfig: async function(k) {
    var rows = await SB.selectWhere('config', 'key', k);
    return rows.length ? rows[0].value : null;
  },

  setConfig: async function(k, v) {
    return SB.upsert('config', { key: k, value: v, updated_at: new Date().toISOString() }, 'key');
  }
};

// ── Helpers légers (usager) ───────────────────────────────────────
// Headers avec token JWT anon (auth Supabase côté usager)
function _hUsager(token) {
  return {
    'apikey':        SUPABASE_KEY,
    'Authorization': 'Bearer ' + (token || SUPABASE_ANON),
    'Content-Type':  'application/json',
    'Prefer':        'return=representation'
  };
}

async function sbGet(table, params) {
  var url = SUPABASE_URL + '/rest/v1/' + table + (params ? '?' + params : '?select=*');
  var r = await fetch(url, { headers: _hUsager() });
  return r.ok ? r.json() : null;
}

async function sbGetCfg(key) {
  var r = await fetch(SUPABASE_URL + '/rest/v1/config?key=eq.' + key + '&select=value',
    { headers: _hUsager() });
  if (!r.ok) return null;
  var d = await r.json();
  return d && d[0] ? d[0].value : null;
}

function sbPost(table, obj, token) {
  return fetch(SUPABASE_URL + '/rest/v1/' + table, {
    method: 'POST',
    headers: _hUsager(token),
    body: JSON.stringify(obj)
  });
}
