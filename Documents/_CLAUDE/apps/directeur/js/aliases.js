// ── apps/directeur/js/aliases.js ──────────────────────────────────
// Gestion des alias et noms canoniques des arrêts
// Dépend de : main.js (SB, LINE_DETAILS), horaires.js (renderHorairesDir)
// ─────────────────────────────────────────────────────────────────

var STOP_ALIASES = {};

async function loadStopAliases() {
  var d = await SB.getConfig('app_stop_aliases');
  STOP_ALIASES = d || getDefaultAliases();
}

function getDefaultAliases() {
  return {
    'Gare Routière':              'Gare routière',
    'Gare routière / Les allées': 'Gare routière',
    'Ile-Rousse/Gare Routière':   'Gare routière',
    'Ile-Rousse/ Gare Routière':  'Gare routière',
    'Ile-Rousse/Gare routière':   'Gare routière',
    'Fogata':                     'Fogata / Leclerc',
    'Monticellu':                 'Monticellu centre',
    "Zone Commerciale L'Osari":   'Lozari Zone Commerciale',
    'Losari Zone Commerciale':    'Lozari Zone Commerciale',
    "L'Osari":                    'Lozari Zone Commerciale',
    "Plage de L'Osari / Tesa":    'Lozari Zone Commerciale',
    'Belgodere':                  'Belgodère',
    'Belgodère Village':          'Belgodère',
    'Ville di parasu':            'Ville-di-Parasu'
  };
}

async function saveStopAliases() {
  await SB.setConfig('app_stop_aliases', STOP_ALIASES);
}

function getAllNetworkStops() {
  var stops = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      (sec.rotations||[]).forEach(function(rot) {
        (rot.stops||[]).forEach(function(s) {
          if (s.name && s.name.length > 1) stops[s.name] = true;
        });
      });
    });
  });
  return Object.keys(stops).sort();
}

async function renderAliasArrets() {
  if (!Object.keys(STOP_ALIASES).length) await loadStopAliases();
  renderAliasList();
}

function renderAliasList() {
  var el = document.getElementById('alias-list-container'); if (!el) return;
  var entries = Object.entries(STOP_ALIASES);
  if (!entries.length) {
    el.innerHTML = '<div style="text-align:center;padding:24px;color:#9CA3AF;font-size:13px">Aucun alias. Cliquez "+ Nouvel alias".</div>';
    return;
  }

  var byCanon = {};
  entries.forEach(function(e) {
    var v = e[0], c = e[1];
    if (!byCanon[c]) byCanon[c] = [];
    byCanon[c].push(v);
  });

  var html = '';
  Object.keys(byCanon).sort().forEach(function(canon) {
    var variants = byCanon[canon];
    html += '<div style="background:#fff;border-radius:12px;border:1px solid #E5E7EB;margin-bottom:10px;overflow:hidden">'
      + '<div style="background:#F9FAFB;padding:10px 14px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #E5E7EB">'
      + '<span>🏷️</span>'
      + '<div style="flex:1"><div style="font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:.5px">Nom canonique</div>'
      + '<div style="font-size:13px;font-weight:900;color:#111827">' + canon + '</div></div>'
      + '<button onclick="editCanon(this.dataset.canon)" data-canon="' + canon + '" style="background:#EFF6FF;color:#1D4ED8;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">✏️ Renommer</button>'
      + '<div style="font-size:10px;color:#6B7280;font-weight:700;background:#E5E7EB;padding:2px 8px;border-radius:20px;margin-left:4px">' + variants.length + ' var.</div>'
      + '</div>';

    variants.forEach(function(variant) {
      html += '<div style="display:flex;align-items:center;gap:10px;padding:9px 14px;border-bottom:1px solid #F3F4F6">'
        + '<span style="font-size:12px;color:#9CA3AF">↳</span>'
        + '<div style="flex:1;font-size:12px;font-weight:700;color:#374151;font-style:italic">' + variant + '</div>'
        + '<button onclick="editAliasVariant(this.dataset.variant,this.dataset.canon)" data-variant="' + variant + '" data-canon="' + canon + '" style="background:#EFF6FF;color:#1D4ED8;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">✏️</button>'
        + '<button onclick="deleteAliasVariant(this.dataset.variant)" data-variant="' + variant + '" style="background:#FEF2F2;color:#DC2626;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">🗑️</button>'
        + '</div>';
    });

    html += '<div style="padding:7px 14px;background:#FAFAFA">'
      + '<button onclick="addVariantToCanon(this.dataset.canon)" data-canon="' + canon + '" style="background:none;border:1px dashed #D1D5DB;color:#6B7280;border-radius:6px;padding:4px 12px;font-size:11px;font-weight:700;cursor:pointer;width:100%">+ Ajouter variante</button>'
      + '</div></div>';
  });

  html += '<div style="margin-top:14px;padding:12px 14px;background:#F0FDF4;border:1px solid #86EFAC;border-radius:10px;display:flex;align-items:center;gap:10px">'
    + '<span style="font-size:18px">🔄</span>'
    + '<div style="flex:1;font-size:12px;color:#14532D"><strong>' + entries.length + ' alias</strong> · L\'app usager les utilise pour la recherche d\'itinéraires</div>'
    + '<button onclick="publishAliases()" style="background:#009641;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:800;cursor:pointer">💾 Sauvegarder</button>'
    + '</div>';

  el.innerHTML = html;
}

function editCanon(oldCanon) {
  var newCanon = prompt('Renommer le nom canonique "' + oldCanon + '" en :', oldCanon);
  if (!newCanon || newCanon.trim() === '' || newCanon.trim() === oldCanon) return;
  newCanon = newCanon.trim();
  Object.keys(STOP_ALIASES).forEach(function(v) {
    if (STOP_ALIASES[v] === oldCanon) STOP_ALIASES[v] = newCanon;
  });
  renderAliasList();
  showAliasToast('Nom canonique renommé → "' + newCanon + '"');
}

function editAliasVariant(oldVariant, canon) {
  document.getElementById('alias-form').style.display = 'block';
  document.getElementById('alias-edit-key').value = oldVariant;
  document.getElementById('alias-form-title').textContent = 'Modifier la variante';
  document.getElementById('alias-from').value = oldVariant;
  document.getElementById('alias-to').value   = canon;
  document.getElementById('alias-from-sug').style.display = 'none';
  document.getElementById('alias-to-sug').style.display   = 'none';
  document.getElementById('alias-from').focus();
  document.getElementById('alias-form').scrollIntoView({ behavior:'smooth', block:'center' });
}

function addVariantToCanon(canon) {
  document.getElementById('alias-form').style.display = 'block';
  document.getElementById('alias-edit-key').value = '';
  document.getElementById('alias-form-title').textContent = 'Nouvelle variante';
  document.getElementById('alias-from').value = '';
  document.getElementById('alias-to').value   = canon;
  document.getElementById('alias-from-sug').style.display = 'none';
  document.getElementById('alias-to-sug').style.display   = 'none';
  document.getElementById('alias-from').focus();
  document.getElementById('alias-form').scrollIntoView({ behavior:'smooth', block:'center' });
}

function deleteAliasVariant(variant) {
  if (!confirm('Supprimer la variante "' + variant + '" ?')) return;
  delete STOP_ALIASES[variant];
  renderAliasList();
}

function openAliasForm() {
  document.getElementById('alias-edit-key').value = '';
  document.getElementById('alias-form-title').textContent = 'Nouvel alias';
  document.getElementById('alias-from').value = '';
  document.getElementById('alias-to').value   = '';
  document.getElementById('alias-from-sug').style.display = 'none';
  document.getElementById('alias-to-sug').style.display   = 'none';
  document.getElementById('alias-form').style.display = 'block';
  document.getElementById('alias-from').focus();
}

function closeAliasForm() {
  document.getElementById('alias-form').style.display = 'none';
  document.getElementById('alias-from-sug').style.display = 'none';
  document.getElementById('alias-to-sug').style.display   = 'none';
}

function saveAlias() {
  var fromVal = document.getElementById('alias-from').value.trim();
  var toVal   = document.getElementById('alias-to').value.trim();
  var oldKey  = document.getElementById('alias-edit-key').value.trim();
  if (!fromVal) { alert('Entrez le nom de la variante.'); return; }
  if (!toVal)   { alert('Entrez le nom canonique de référence.'); return; }
  if (fromVal === toVal) { alert('La variante et le nom canonique doivent être différents.'); return; }
  if (oldKey && oldKey !== fromVal) delete STOP_ALIASES[oldKey];
  STOP_ALIASES[fromVal] = toVal;
  closeAliasForm();
  renderAliasList();
  showAliasToast('Alias enregistré');
}

function showAliasToast(msg) {
  var t = document.createElement('div');
  t.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#1E293B;color:#fff;padding:10px 18px;border-radius:10px;font-size:12px;font-weight:700;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.2);white-space:nowrap';
  t.textContent = '✅ ' + msg;
  document.body.appendChild(t);
  setTimeout(function() { t.remove(); }, 2500);
}

function aliasFromSearch(val) {
  var stops = getAllNetworkStops().filter(function(n) { return n.toLowerCase().includes(val.toLowerCase()); }).slice(0, 8);
  renderAliasSugList('alias-from-sug', stops, 'alias-from');
}

function aliasToSearch(val) {
  var canonicals = Array.from(new Set(Object.values(STOP_ALIASES))).filter(function(n) { return n.toLowerCase().includes(val.toLowerCase()); });
  var stops = getAllNetworkStops().filter(function(n) { return n.toLowerCase().includes(val.toLowerCase()) && canonicals.indexOf(n) < 0; });
  renderAliasSugList('alias-to-sug', canonicals.concat(stops).slice(0, 8), 'alias-to');
}

function setAliasSugValue(inputId, val, sugEl) {
  var inp = document.getElementById(inputId);
  if (inp) inp.value = val;
  if (sugEl) sugEl.style.display = 'none';
}

function renderAliasSugList(sugId, items, inputId) {
  var sug = document.getElementById(sugId); if (!sug) return;
  if (!items.length) { sug.style.display = 'none'; return; }
  sug.innerHTML = items.map(function(m) {
    var safe = m.replace(/&/g,'&amp;').replace(/'/g,'&#39;');
    return '<div style="padding:8px 10px;cursor:pointer;font-size:12px;font-weight:700;border-bottom:1px solid #F3F4F6" data-target="' + inputId + '" data-val="' + safe + '" onmousedown="event.preventDefault()" onclick="setAliasSugValue(this.dataset.target,this.dataset.val,this.closest(\'[id]\'))">📍 ' + m + '</div>';
  }).join('');
  sug.style.display = 'block';
}

async function publishAliases() {
  var btn = event.target; if (!btn) return;
  btn.disabled = true; btn.textContent = '⏳...';
  try {
    await saveStopAliases();
    btn.textContent = '✅ Sauvegardé !';
    setTimeout(function() { btn.disabled = false; btn.textContent = '💾 Sauvegarder'; }, 2000);
  } catch(e) {
    alert('Erreur : ' + e.message);
    btn.disabled = false; btn.textContent = '💾 Sauvegarder';
  }
}

function applyAliasesToLineDetails() {
  var count = 0;
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      (sec.rotations||[]).forEach(function(rot) {
        (rot.stops||[]).forEach(function(stop) {
          var canon = STOP_ALIASES[stop.name];
          if (canon && canon !== stop.name) { stop.name = canon; count++; }
        });
      });
    });
  });
  return count;
}

async function unifyStopNames() {
  if (!Object.keys(STOP_ALIASES).length) await loadStopAliases();
  if (!Object.keys(STOP_ALIASES).length) { alert("Définissez des alias d'abord."); return; }
  var changes = []; var lidsSet = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      (sec.rotations||[]).forEach(function(rot) {
        (rot.stops||[]).forEach(function(stop) {
          var canon = STOP_ALIASES[stop.name];
          if (canon && canon !== stop.name) { changes.push(lid+': "'+stop.name+'" → "'+canon+'"'); lidsSet[lid] = true; }
        });
      });
    });
  });
  if (!changes.length) { alert('Tous les noms sont déjà uniformisés !'); return; }
  var preview = changes.slice(0,8).join(', ');
  if (!confirm(changes.length + ' noms à uniformiser. Ex: ' + preview + '. Continuer ?')) return;
  var count = applyAliasesToLineDetails();
  var lids = Object.keys(lidsSet);
  var btn = document.getElementById('btn-unify-stops');
  if (btn) { btn.disabled = true; btn.textContent = 'En cours...'; }
  var errors = [];
  for (var i = 0; i < lids.length; i++) {
    try { await SB.setConfig('app_line_' + lids[i], LINE_DETAILS[lids[i]]); }
    catch(e) { errors.push(lids[i]); }
  }
  if (btn) { btn.disabled = false; btn.textContent = 'Uniformiser les noms'; }
  if (errors.length) { alert('Erreur sur : ' + errors.join(', ')); }
  else { alert(count + ' noms uniformisés sur ' + lids.length + ' ligne(s) !'); renderHorairesDir(); }
}
