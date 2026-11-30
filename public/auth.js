/**
 * auth.js — client-side auth controller (localStorage-based)
 *
 * Accounts and sessions live entirely in localStorage so they survive
 * server restarts (Render free tier has an ephemeral filesystem).
 *
 * localStorage keys:
 *   ah_users   → { username: { pwHash, salt, createdAt } }
 *   ah_session → { username, expiresAt }
 */
(function (global) {
  'use strict';

  var currentUsername = null;
  var loginSuccessCallbacks = [];

  function $(id) { return document.getElementById(id); }

  /* ---- crypto helpers ---- */
  async function hashPw(password, salt) {
    var enc = new TextEncoder();
    var keyMat = await crypto.subtle.importKey(
      'raw', enc.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']
    );
    var bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: enc.encode(salt), iterations: 10000, hash: 'SHA-256' },
      keyMat, 256
    );
    return Array.from(new Uint8Array(bits))
      .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function makeSalt() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  /* ---- user store ---- */
  function getUsers() {
    try { return JSON.parse(localStorage.getItem('ah_users') || '{}'); } catch (_) { return {}; }
  }
  function saveUsers(u) { localStorage.setItem('ah_users', JSON.stringify(u)); }

  /* ---- session store (30-day TTL) ---- */
  var SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

  function saveSession(username) {
    localStorage.setItem('ah_session', JSON.stringify({
      username: username,
      expiresAt: Date.now() + SESSION_TTL
    }));
  }
  function clearSession() { localStorage.removeItem('ah_session'); }
  function getStoredSession() {
    try {
      var s = JSON.parse(localStorage.getItem('ah_session') || 'null');
      if (!s || !s.username || Date.now() > s.expiresAt) { clearSession(); return null; }
      return s;
    } catch (_) { return null; }
  }

  /* ---- UI helpers ---- */
  function showAuthOverlay() { $('auth-overlay').classList.remove('hidden'); }
  function hideAuthOverlay() { $('auth-overlay').classList.add('hidden'); }

  function showError(formType, msg) {
    var el = $(formType + '-error');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }
  function clearError(formType) {
    var el = $(formType + '-error');
    if (el) el.classList.add('hidden');
  }
  function setLoading(formType, loading) {
    var label = $(formType + '-btn-label');
    var spinner = $(formType + '-spinner');
    var btn = $(formType + '-form').querySelector('button[type=submit]');
    if (loading) {
      if (label) label.textContent = formType === 'login' ? 'Logging in...' : 'Creating...';
      if (spinner) spinner.classList.remove('hidden');
      if (btn) btn.disabled = true;
    } else {
      if (label) label.textContent = formType === 'login' ? 'Login' : 'Create Account';
      if (spinner) spinner.classList.add('hidden');
      if (btn) btn.disabled = false;
    }
  }

  /* ---- core auth ---- */
  function onLoggedIn(username) {
    currentUsername = username;
    if (global.AHStore && typeof global.AHStore.setUser === 'function') {
      global.AHStore.setUser(username);
    }
    hideAuthOverlay();
    loginSuccessCallbacks.forEach(function (cb) { cb(username); });
  }

  function tryRestoreSession() {
    var s = getStoredSession();
    if (s) { onLoggedIn(s.username); return true; }
    return false;
  }

  async function handleRegister(ev) {
    ev.preventDefault();
    clearError('register');
    var username = ($('reg-username').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    var password = ($('reg-password').value || '').trim();
    var confirm  = ($('reg-confirm').value  || '').trim();

    if (!username || username.length < 3) {
      showError('register', 'Username must be at least 3 characters (letters, numbers, _ -).'); return;
    }
    if (!password || password.length < 4) {
      showError('register', 'Password must be at least 4 characters.'); return;
    }
    if (password !== confirm) {
      showError('register', 'Passwords do not match.'); return;
    }
    var users = getUsers();
    if (users[username]) {
      showError('register', 'Username already taken. Try a different one.'); return;
    }

    setLoading('register', true);
    try {
      var salt   = makeSalt();
      var pwHash = await hashPw(password, salt);
      users[username] = { pwHash: pwHash, salt: salt, createdAt: Date.now() };
      saveUsers(users);
      saveSession(username);
      onLoggedIn(username);
    } catch (_) {
      showError('register', 'Registration failed. Please try again.');
    } finally {
      setLoading('register', false);
    }
  }

  async function handleLogin(ev) {
    ev.preventDefault();
    clearError('login');
    var username = ($('login-username').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    var password = ($('login-password').value || '').trim();

    if (!username || !password) {
      showError('login', 'Please enter username and password.'); return;
    }
    var users = getUsers();
    var user  = users[username];
    if (!user) {
      showError('login', 'Username not found. Please register first.'); return;
    }

    setLoading('login', true);
    try {
      var pwHash = await hashPw(password, user.salt);
      if (pwHash !== user.pwHash) {
        showError('login', 'Wrong password. Please try again.'); return;
      }
      saveSession(username);
      onLoggedIn(username);
    } catch (_) {
      showError('login', 'Login error. Please try again.');
    } finally {
      setLoading('login', false);
    }
  }

  function logout() {
    clearSession();
    currentUsername = null;
    if (global.AHStore && typeof global.AHStore.setUser === 'function') {
      global.AHStore.setUser(null);
    }
    showAuthOverlay();
    var lf = $('login-form'); var rf = $('register-form');
    if (lf) lf.reset(); if (rf) rf.reset();
    clearError('login'); clearError('register');
  }

  function switchTab(active) {
    var loginForm    = $('login-form');
    var registerForm = $('register-form');
    var loginTab     = $('tab-login-btn');
    var registerTab  = $('tab-register-btn');
    if (active === 'login') {
      loginForm.classList.remove('hidden');    registerForm.classList.add('hidden');
      loginTab.classList.add('active');        registerTab.classList.remove('active');
      clearError('login');
    } else {
      registerForm.classList.remove('hidden'); loginForm.classList.add('hidden');
      registerTab.classList.add('active');     loginTab.classList.remove('active');
      clearError('register');
    }
  }

  function init(onSuccess) {
    if (typeof onSuccess === 'function') loginSuccessCallbacks.push(onSuccess);
    $('tab-login-btn').addEventListener('click', function () { switchTab('login'); });
    $('tab-register-btn').addEventListener('click', function () { switchTab('register'); });
    $('login-form').addEventListener('submit', handleLogin);
    $('register-form').addEventListener('submit', handleRegister);
    // Restore session instantly from localStorage — no server round-trip
    if (!tryRestoreSession()) showAuthOverlay();
  }

  global.AHAuth = {
    init: init,
    logout: logout,
    getUsername: function () { return currentUsername; }
  };
})(window);
