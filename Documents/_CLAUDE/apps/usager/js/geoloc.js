// ── apps/usager/js/geoloc.js ─────────────────────────────────────
// Géolocalisation et arrêt le plus proche
// ─────────────────────────────────────────────────────────────────

var STOP_COORDS = {
  'Gare Routière':              {lat:42.6308, lng:8.9370},
  'Gare routière':              {lat:42.6308, lng:8.9370},
  'Ile-Rousse/Gare Routière':  {lat:42.6308, lng:8.9370},
  'Fogata / Leclerc':          {lat:42.6285, lng:8.9350},
  'Fogata':                    {lat:42.6285, lng:8.9350},
  'Collège/Lycée':             {lat:42.6295, lng:8.9360},
  'Centre imagerie':           {lat:42.6290, lng:8.9355},
  'Monticellu centre':         {lat:42.6350, lng:8.9200},
  'Santa Reparata Centre':     {lat:42.6120, lng:8.9150},
  'Corbara Centre':            {lat:42.5890, lng:8.9050},
  'Pigna':                     {lat:42.5800, lng:8.9000},
  'Guardiola':                 {lat:42.6380, lng:8.9600},
  "Zone Commerciale L'Osari":  {lat:42.6430, lng:8.9750},
  'Belgodère Village':         {lat:42.5700, lng:8.8900},
  'Losari Zone Commerciale':   {lat:42.6220, lng:8.8400}
};

function triggerGPS() {
  if (!navigator.geolocation) { showToast('Géolocalisation non supportée'); return; }
  var inp = document.getElementById('hero-from-input');
  if (inp) inp.value = 'Localisation...';
  var sug = document.getElementById('hero-from-suggestions');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }
  navigator.geolocation.getCurrentPosition(function(pos) {
    findNearestStop(pos.coords.latitude, pos.coords.longitude, function(stop) {
      if (stop) {
        heroFromSelect(stop.name);
        var gb = document.getElementById('geoloc-banner');
        if (gb) gb.style.display = 'none';
      }
    });
  }, function() {
    showToast('Autorisation GPS refusée');
    var inp2 = document.getElementById('hero-from-input');
    if (inp2) inp2.value = '';
  });
}

function findNearestStop(lat, lng, callback) {
  var nearest = null, minDist = Infinity;
  Object.keys(STOP_COORDS).forEach(function(name) {
    var c = STOP_COORDS[name];
    var d = haversine(lat, lng, c.lat, c.lng);
    if (d < minDist) { minDist = d; nearest = {name: name, dist: Math.round(d)}; }
  });

  var lbl = document.getElementById('hero-depart-label');
  if (lbl) lbl.textContent = nearest ? nearest.name : '';
  var fromInp = document.getElementById('hero-from-input');
  if (fromInp && nearest) {
    fromInp.value = nearest.name + ' (~' + nearest.dist + 'm)';
    _heroFromStop = nearest.name;
  }
  if (callback) callback(nearest);
  if (nearest) showToast('Arrêt le plus proche : ' + nearest.name + ' (' + nearest.dist + 'm)');
}

function haversine(lat1, lng1, lat2, lng2) {
  var R = 6371000;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLng = (lng2 - lng1) * Math.PI / 180;
  var a = Math.sin(dLat/2) * Math.sin(dLat/2)
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
    * Math.sin(dLng/2) * Math.sin(dLng/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
