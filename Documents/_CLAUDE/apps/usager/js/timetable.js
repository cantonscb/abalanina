// ── apps/usager/js/timetable.js ───────────────────────────────────
// Affichage des horaires par ligne et section
// Dépend de : shared/constants.js (LINE_DETAILS, COLORS, LABELS, REG, TAD_IDS)
// ─────────────────────────────────────────────────────────────────

var CURRENT_LINE    = null;
var FAVS            = JSON.parse(localStorage.getItem('ab_usager_favs') || '[]');
var _sectionObserver = null;

function renderHorList() {
  var regEl = document.getElementById('reg-list');
  var tadEl = document.getElementById('tad-list');
  regEl.innerHTML = REG.map(function(lid) {
    var col = COLORS[lid] || '#009641';
    var d   = LINE_DETAILS[lid];
    var jours = [];
    if (d) {
      d.sections.forEach(function(sec) {
        (sec.jours || []).forEach(function(j) { if (jours.indexOf(j) < 0) jours.push(j); });
      });
    }
    return '<div class="line-list-item" onclick="openDetail(\'' + lid + '\')">'
      + '<div class="line-badge" style="background:' + col + '">' + lid + '</div>'
      + '<div style="flex:1"><div class="line-name">' + (LABELS[lid] || lid) + '</div>'
      + '<div class="line-desc">' + lid + (jours.length ? ' · ' + jours.join(', ') : '') + '</div></div>'
      + '<span class="chevron">›</span></div>';
  }).join('');

  tadEl.innerHTML = TAD_IDS.map(function(lid) {
    var col = COLORS[lid] || '#E8622A';
    var d   = LINE_DETAILS[lid];
    var jour = d && d.sections && d.sections[0] ? (d.sections[0].jours || [])[0] : '';
    return '<div class="line-list-item" onclick="openDetail(\'' + lid + '\')">'
      + '<div class="line-badge" style="background:' + col + '">' + lid + '</div>'
      + '<div style="flex:1"><div class="line-name">' + (LABELS[lid] || lid) + '</div>'
      + '<div class="line-desc">' + lid + (jour ? ' · ' + jour : '') + '</div></div>'
      + '<span class="chevron">›</span></div>';
  }).join('');
}

function openDetail(lid) {
  CURRENT_LINE = lid;
  var d = LINE_DETAILS[lid];
  if (!d) { showToast('Horaires bientôt disponibles'); return; }
  var col = COLORS[lid] || '#009641';

  document.getElementById('det-name').textContent = lid + ' – ' + (LABELS[lid] || lid);
  document.getElementById('det-name').style.color = col;

  var allJours = [];
  d.sections.forEach(function(sec) {
    (sec.jours || []).forEach(function(j) { if (allJours.indexOf(j) < 0) allJours.push(j); });
  });
  document.getElementById('det-desc').textContent = allJours.join(', ');

  var isFav = FAVS.some(function(f) { return f.type === 'ligne' && f.id === lid; });
  document.getElementById('fav-btn').textContent = isFav ? '❤️' : '🤍';

  var displaySecs = lid === 'SAM'
    ? d.sections
    : d.sections.filter(function(s) {
        return !s.sens || (!s.sens.includes('samedi') && (!s.jours || s.jours.indexOf('Samedi') < 0));
      });

  document.getElementById('sec-tabs').innerHTML = displaySecs.map(function(sec, i) {
    var srcCol = sec._srcLine ? (COLORS[sec._srcLine] || COLORS[lid]) : COLORS[lid];
    var lbl = sec._srcLabel
      ? '<span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;background:' + srcCol + ';color:#fff;font-size:9px;font-weight:900;margin-right:4px">' + sec._srcLine + '</span>' + (sec.sens === 'samedi_fogata' ? '→' : '←')
      : sec.sens === 'aller'            ? '→ Aller'
      : sec.sens === 'retour'           ? '← Retour'
      : sec.sens === 'samedi_fogata'    ? 'Sam. →'
      : sec.sens === 'samedi_guardiola' ? 'Sam. ←'
      : sec.sens === 'tad'              ? 'TAD'
      : (sec.titre || sec.sens || '').split('–').pop().split('·').pop().trim().slice(0, 15);
    return '<div class="sec-tab' + (i === 0 ? ' active' : '') + '" onclick="switchSec(' + i + ',this)">' + lbl + '</div>';
  }).join('');

  renderTT(d.sections[0], lid);
  document.getElementById('hor-list').style.display   = 'none';
  document.getElementById('hor-detail').style.display  = 'block';
  document.getElementById('detail-bar').style.display  = 'block';
  document.getElementById('screen-wrap').scrollTo(0, 0);
  navTo('sc-horaires', document.getElementById('nav-horaires'));
}

function switchSec(idx, el) {
  document.querySelectorAll('.sec-tab').forEach(function(t) { t.classList.remove('active'); });
  el.classList.add('active');
  var block = document.getElementById('sec-block-' + idx);
  var sw    = document.getElementById('screen-wrap');
  if (block && sw) {
    var swRect    = sw.getBoundingClientRect();
    var blockRect = block.getBoundingClientRect();
    var scrollTarget = sw.scrollTop + (blockRect.top - swRect.top) - 8;
    sw.scrollTo({top: scrollTarget, behavior: 'smooth'});
  }
}

function buildTT(sec, col) {
  var rots = sec.rotations || [];
  if (!rots.length) return '<div style="padding:14px;text-align:center;color:var(--text3);font-size:12px">Aucune rotation disponible</div>';
  var stops = rots[0].stops.map(function(s) { return s.name; });
  var BOLD_STOPS = [
    'Fogata / Leclerc','Fogata','Monticellu centre','Santa Reparata Centre',
    'Corbara Centre','Pigna','Gare Routière','Gare routière',
    'Gare routière / Les allées','ZA Corbara',"Zone Commerciale L'Osari",
    'Ile-Rousse/ Gare Routière','Ile-Rousse/Gare Routière','Ile-Rousse/Gare routière'
  ];

  var sensLabel = '', sensStyle = '', s = sec.sens || '';
  if (sec._srcLabel) {
    var srcCol = COLORS[sec._srcLine] || col;
    sensLabel = sec._srcLabel;
    sensStyle = 'color:' + srcCol;
    col = srcCol;
  } else if (s === 'aller')            { sensLabel = '→ Aller';                         sensStyle = 'color:' + col; }
  else if (s === 'retour')             { sensLabel = '← Retour';                        sensStyle = 'color:' + col; }
  else if (s === 'samedi_fogata')      { sensLabel = 'L1 – Sens Fogata → Guardiola';    sensStyle = 'color:' + col; }
  else if (s === 'samedi_guardiola')   { sensLabel = 'L1 – Sens Guardiola → Fogata';    sensStyle = 'color:' + col; }
  else if (s === 'samedi')             { sensLabel = 'Samedi';                           sensStyle = 'color:' + col; }
  else if (s === 'tad')                { sensLabel = 'TAD – Réservation obligatoire';   sensStyle = 'color:#C05621'; }

  var header = sensLabel
    ? '<div style="padding:8px 14px;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:1px;background:' + col + '0D;border-bottom:1px solid ' + col + '22;' + sensStyle + '">' + sensLabel + '</div>'
    : '';

  var thead = '<thead><tr>'
    + '<th style="background:' + col + '18;color:' + col + ';position:sticky;left:0;z-index:2;text-align:left">Arrêt</th>'
    + rots.map(function(r) { return '<th style="background:' + col + '18;color:' + col + '">' + r.dep + '</th>'; }).join('')
    + '</tr></thead>';

  var tbody = '<tbody>' + stops.map(function(sn, si) {
    var isTad  = sn.toLowerCase().indexOf('demande') >= 0 || sn.toLowerCase().indexOf('tad') >= 0;
    var isBold = BOLD_STOPS.some(function(b) { return sn.toLowerCase().indexOf(b.toLowerCase()) >= 0; });
    var bg = si % 2 === 0 ? '#fff' : '#FAFBFC';
    var fw = (isBold || si === 0 || si === stops.length - 1) ? '900' : '600';
    var tc = (isBold || si === 0 || si === stops.length - 1) ? col : 'var(--text)';
    var stopCell = '<td style="position:sticky;left:0;background:' + bg + ';z-index:1;font-weight:' + fw + ';font-size:12px;color:' + tc + '">'
      + sn + (isTad ? ' <span style="background:#FED7AA;color:#C05621;border-radius:3px;padding:0 4px;font-size:9px;font-weight:800">TAD</span>' : '')
      + '</td>';
    var timeCells = rots.map(function(r) {
      var stop = r.stops[si];
      var t    = stop ? stop.t : null;
      var nd   = !t;
      return '<td class="' + (nd ? 'nd' : '') + '" style="background:' + bg + '">' + (nd ? '·' : t) + '</td>';
    }).join('');
    return '<tr style="border-bottom:1px solid #F3F4F6">' + stopCell + timeCells + '</tr>';
  }).join('') + '</tbody>';

  var footer = '';
  if (sec.is_tad || (sec.sens && sec.sens === 'tad')) {
    var firstRot  = rots[0] || {};
    var firstStop = firstRot.stops && firstRot.stops[0] ? firstRot.stops[0].name : '';
    footer = '<div style="padding:10px 14px;background:' + col + '0D;border-top:1px solid ' + col + '22;display:flex;align-items:center;justify-content:space-between">'
      + '<div style="font-size:11px;color:' + col + ';font-weight:700">📞 Réservation obligatoire</div>'
      + '<button data-lid="' + (sec._lid || '') + '" data-dep="' + (firstRot.dep || '') + '" data-stop="' + firstStop + '"'
      + ' onclick="preResaTAD(this.dataset.lid,this.dataset.dep,this.dataset.stop)"'
      + ' style="background:' + col + ';color:#fff;border:none;border-radius:8px;padding:7px 14px;font-size:12px;font-weight:800;cursor:pointer">Réserver</button>'
      + '</div>';
  }

  return header + '<div class="timetable-wrap"><table class="timetable">' + thead + tbody + '</table></div>' + footer;
}

function renderTT(sec, lid) {
  var col = COLORS[lid] || '#009641';
  var d   = LINE_DETAILS[lid];
  if (!d) {
    document.getElementById('timetable-box').innerHTML = '<div style="padding:24px;text-align:center;color:var(--text3)">Données non disponibles</div>';
    return;
  }

  var secs = lid === 'SAM'
    ? d.sections
    : d.sections.filter(function(s) {
        return !s.sens || (!s.sens.includes('samedi') && (!s.jours || s.jours.indexOf('Samedi') < 0));
      });

  var html = '';
  secs.forEach(function(s, i) {
    s._lid = lid;
    html += '<div id="sec-block-' + i + '" class="sec-block" data-idx="' + i + '">'
           + buildTT(s, col)
           + '</div>';
  });

  document.getElementById('timetable-box').innerHTML = html;
  setupSectionObserver(secs.length);
}

function setupSectionObserver(count) {
  if (_sectionObserver) { _sectionObserver.disconnect(); _sectionObserver = null; }
  var sw   = document.getElementById('screen-wrap');
  var tabs = document.querySelectorAll('.sec-tab');
  if (!sw || !tabs.length) return;

  _sectionObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        var idx = parseInt(entry.target.getAttribute('data-idx'), 10);
        tabs.forEach(function(t) { t.classList.remove('active'); });
        if (tabs[idx]) tabs[idx].classList.add('active');
      }
    });
  }, {root: sw, rootMargin: '-10% 0px -50% 0px', threshold: 0});

  for (var i = 0; i < count; i++) {
    var block = document.getElementById('sec-block-' + i);
    if (block) _sectionObserver.observe(block);
  }
}

function toggleSamedi(id) {
  var el  = document.getElementById(id);
  var arr = document.getElementById('arr-' + id);
  if (!el) return;
  var open = el.style.display !== 'none';
  el.style.display = open ? 'none' : 'block';
  if (arr) arr.innerHTML = open ? '&#9662;' : '&#9652;';
}

document.addEventListener('click', function(e) {
  var hdr = e.target.closest ? e.target.closest('.sam-hdr') : null;
  if (hdr) {
    var target = hdr.getAttribute('data-target');
    if (target) toggleSamedi(target);
  }
});

function backToList() {
  document.getElementById('hor-list').style.display   = 'block';
  document.getElementById('hor-detail').style.display  = 'none';
  document.getElementById('detail-bar').style.display  = 'none';
}

function toggleFavLigne() {
  var lid = CURRENT_LINE; if (!lid) return;
  var idx = -1;
  FAVS.forEach(function(f, i) { if (f.type === 'ligne' && f.id === lid) idx = i; });
  if (idx >= 0) {
    FAVS.splice(idx, 1);
    document.getElementById('fav-btn').textContent = '🤍';
    showToast('Retiré des favoris');
  } else {
    FAVS.push({type: 'ligne', id: lid});
    document.getElementById('fav-btn').textContent = '❤️';
    showToast('Ajouté aux favoris');
  }
  localStorage.setItem('ab_usager_favs', JSON.stringify(FAVS));
}

function preResaTAD(lid, depTime, stopName) {
  navTo('sc-reservation', document.getElementById('nav-reservation'));
  setTimeout(function() {
    var typeEl = document.getElementById('resa-type');
    if (typeEl) { typeEl.value = 'tad'; onResaType(); }
    setTimeout(function() {
      var ligEl = document.getElementById('resa-ligne');
      if (ligEl) { ligEl.value = lid; onResaLigne('tad'); }
      setTimeout(function() {
        var depEl = document.getElementById('resa-dep');
        if (depEl) {
          for (var i = 0; i < depEl.options.length; i++) {
            if (depEl.options[i].value && depEl.options[i].value.indexOf(depTime) === 0) {
              depEl.selectedIndex = i; break;
            }
          }
        }
        var monEl = document.getElementById('resa-montee');
        if (monEl) {
          for (var j = 0; j < monEl.options.length; j++) {
            if (monEl.options[j].value === stopName || monEl.options[j].text === stopName) {
              monEl.selectedIndex = j; break;
            }
          }
        }
        showToast('Ligne ' + lid + ' pré-sélectionnée — vérifiez et confirmez');
      }, 200);
    }, 200);
  }, 100);
}

function preResaStop(lid, stopName, color) {
  navTo('sc-reservation', document.getElementById('nav-reservation'));
  setTimeout(function() {
    var typeEl = document.getElementById('resa-type');
    if (typeEl) { typeEl.value = 'demand'; onResaType(); }
    setTimeout(function() {
      var ligEl = document.getElementById('resa-ligne');
      if (ligEl) { ligEl.value = lid; onResaLigne('demand'); }
      setTimeout(function() {
        var monEl = document.getElementById('resa-montee');
        if (monEl) {
          for (var j = 0; j < monEl.options.length; j++) {
            if (monEl.options[j].value === stopName || monEl.options[j].text === stopName) {
              monEl.selectedIndex = j; break;
            }
          }
        }
        showToast('Arrêt "' + stopName + '" pré-sélectionné');
      }, 200);
    }, 200);
  }, 100);
}
