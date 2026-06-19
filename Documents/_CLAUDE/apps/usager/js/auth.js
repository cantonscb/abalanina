// ── apps/usager/js/auth.js ────────────────────────────────────────
// Authentification usager : login / register / auto-login / logout
// Dépend de : shared/supabase.js (SUPABASE_URL, SUPABASE_KEY, SUPABASE_ANON)
// ─────────────────────────────────────────────────────────────────

var CURRENT_USER = null;

function setLoginTab(tab) {
  ['connexion', 'inscription'].forEach(function(t) {
    document.getElementById('lt-' + t).classList.toggle('active', t === tab);
    document.getElementById('lf-' + t).style.display = t === tab ? 'block' : 'none';
  });
}

async function doLogin() {
  var email    = document.getElementById('l-email').value.trim();
  var pwd      = document.getElementById('l-pwd').value;
  var remember = document.getElementById('l-remember') && document.getElementById('l-remember').checked;
  if (!email || !pwd) { showToast('Remplissez les champs'); return; }
  try {
    var r = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {'apikey': SUPABASE_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({email: email, password: pwd})
    });
    var d = await r.json();
    if (r.ok && d.user) {
      setCurrentUser(d.user, d.access_token, d.refresh_token, remember);
      closeOverlay('overlay-login');
      showToast('Connecté — bienvenue ' + ((d.user.user_metadata ? d.user.user_metadata.prenom : '') || '') + ' !');
    } else {
      showToast(d.error_description || 'Email ou mot de passe incorrect');
    }
  } catch(e) { showToast('Erreur réseau'); }
}

function setCurrentUser(user, token, refreshToken, remember) {
  CURRENT_USER = user;
  var store = remember ? localStorage : sessionStorage;
  store.setItem('ab_session', JSON.stringify({
    token:   token,
    refresh: refreshToken,
    user:    {id: user.id, email: user.email, user_metadata: user.user_metadata}
  }));
  document.getElementById('vue-non-connecte').style.display = 'none';
  document.getElementById('vue-connecte').style.display     = 'block';
  document.getElementById('user-name').textContent  = (user.user_metadata ? user.user_metadata.prenom : null) || 'Utilisateur';
  document.getElementById('user-email').textContent = user.email;
  prefillResaFromUser();
  loadResaHistory();
}

function prefillResaFromUser() {
  if (!CURRENT_USER) return;
  var meta   = CURRENT_USER.user_metadata || {};
  var nomEl  = document.getElementById('resa-nom');
  var telEl  = document.getElementById('resa-tel');
  var mailEl = document.getElementById('resa-email');
  if (nomEl  && !nomEl.value)  nomEl.value  = meta.prenom || '';
  if (telEl  && !telEl.value)  telEl.value  = meta.tel    || '';
  if (mailEl && !mailEl.value) mailEl.value = CURRENT_USER.email || '';
}

async function tryAutoLogin() {
  var raw = localStorage.getItem('ab_session') || sessionStorage.getItem('ab_session');
  if (!raw) return;
  try {
    var sess = JSON.parse(raw);
    var r = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: {'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sess.token}
    });
    if (r.ok) {
      var user = await r.json();
      setCurrentUser(user, sess.token, sess.refresh, !!localStorage.getItem('ab_session'));
    } else {
      if (sess.refresh) {
        var r2 = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: {'apikey': SUPABASE_KEY, 'Content-Type': 'application/json'},
          body: JSON.stringify({refresh_token: sess.refresh})
        });
        if (r2.ok) {
          var d2 = await r2.json();
          setCurrentUser(d2.user, d2.access_token, d2.refresh_token, !!localStorage.getItem('ab_session'));
        } else {
          localStorage.removeItem('ab_session');
          sessionStorage.removeItem('ab_session');
        }
      }
    }
  } catch(e) { console.warn('[AutoLogin]', e.message); }
}

function doForgotPassword() {
  var email = document.getElementById('l-email').value.trim();
  if (!email) { showToast("Entrez votre email d'abord"); return; }
  fetch(SUPABASE_URL + '/auth/v1/recover', {
    method: 'POST',
    headers: {'apikey': SUPABASE_KEY, 'Content-Type': 'application/json'},
    body: JSON.stringify({email: email})
  });
  showToast('Email de réinitialisation envoyé à ' + email);
}

async function doRegister() {
  var prenom = document.getElementById('r-prenom').value.trim();
  var tel    = document.getElementById('r-tel') ? document.getElementById('r-tel').value.trim() : '';
  var email  = document.getElementById('r-email').value.trim();
  var pwd    = document.getElementById('r-pwd').value;
  if (!prenom || !email || !pwd) { showToast('Remplissez tous les champs'); return; }
  if (pwd.length < 8) { showToast('Mot de passe trop court (8 caractères minimum)'); return; }
  try {
    var r = await fetch(SUPABASE_URL + '/auth/v1/signup', {
      method: 'POST',
      headers: {'apikey': SUPABASE_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({email: email, password: pwd, data: {prenom: prenom, tel: tel}})
    });
    var d = await r.json();
    if (r.ok && !d.error) {
      closeOverlay('overlay-login');
      showConfirmPopup(email);
    } else {
      showToast(d.error_description || d.msg || 'Erreur lors de la création du compte');
    }
  } catch(e) { showToast('Erreur réseau'); }
}

function showConfirmPopup(email) {
  var popup = document.getElementById('popup-confirm');
  if (!popup) {
    popup = document.createElement('div');
    popup.id = 'popup-confirm';
    popup.style.cssText = 'position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:24px;backdrop-filter:blur(4px)';
    popup.innerHTML = '<div style="background:#fff;border-radius:20px;padding:28px 24px;max-width:340px;width:100%;text-align:center;box-shadow:0 8px 40px rgba(0,0,0,.15)">'
      + '<div style="font-size:48px;margin-bottom:12px">📧</div>'
      + '<div style="font-size:18px;font-weight:900;color:var(--text);margin-bottom:8px">Compte créé !</div>'
      + '<div style="font-size:14px;color:var(--text2);line-height:1.6;margin-bottom:20px">'
      + 'Un email de confirmation a été envoyé à <strong>' + email + '</strong>.<br><br>'
      + 'Cliquez sur le lien dans cet email pour activer votre compte, puis connectez-vous.'
      + '</div>'
      + '<button onclick="closeConfirmPopup()" '
      + 'style="background:var(--green);color:#fff;border:none;border-radius:12px;padding:13px 24px;font-size:14px;font-weight:800;cursor:pointer;width:100%">Compris !</button>'
      + '</div>';
    document.body.appendChild(popup);
  }
  popup.style.display = 'flex';
}

function closeConfirmPopup() {
  var p = document.getElementById('popup-confirm');
  if (p) p.remove();
}

function doLogout() {
  CURRENT_USER = null;
  localStorage.removeItem('ab_usager_token');
  localStorage.removeItem('ab_session');
  sessionStorage.removeItem('ab_session');
  document.getElementById('vue-connecte').style.display     = 'none';
  document.getElementById('vue-non-connecte').style.display = 'block';
  showToast('Déconnecté');
}
