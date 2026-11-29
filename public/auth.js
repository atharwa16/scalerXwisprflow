/**
 * auth.js — client-side auth controller
 *
 * Responsibilities:
 *  1. On page load: call /api/me; if logged in skip the overlay, if not show it.
 *  2. Handle login / register form submissions.
 *  3. After successful auth: notify AHStore to namespace keys by username,
 *     then fire the onLoginSuccess callback so app.js can continue booting.
 *  4. Expose AHAuth.logout() so the logout button in app.js works.
 *  5. Sync trips/pending/lang/setupDone to the server on every mutation.
 */
(function (global) {
  'use strict';

  var currentUsername = null;
  var loginSuccessCallbacks = [];

  function $(id) { return document.getElementById(id); }

  function showAuthOverlay() {
    $('auth-overlay').classList.remove('hidden');
  }

  function hideAuthOverlay() {
    $('auth-overlay').classList.add('hidden');
  }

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

  async function fetchJson(url, options) {
    var resp = await fetch(url, options);
    var data = await resp.json();
    return { ok: resp.ok, status: resp.status, data: data };
  }

  function onLoggedIn(username) {
    currentUsername = username;
    // Namespace the store keys by username
    if (global.AHStore && typeof global.AHStore.setUser === 'function') {
      global.AHStore.setUser(username);
    }
    hideAuthOverlay();
    loginSuccessCallbacks.forEach(function (cb) { cb(username); });
  }

  async function tryRestoreSession() {
    try {
      var res = await fetchJson('/api/me');
      if (res.ok && res.data && res.data.username) {
        onLoggedIn(res.data.username);
        return true;
      }
    } catch (_err) {}
    return false;
  }

  async function handleLogin(ev) {
    ev.preventDefault();
    clearError('login');
    var username = ($('login-username').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    var password = ($('login-password').value || '').trim();

    if (!username || !password) {
      showError('login', 'Please enter username and password.');
      return;
    }

    setLoading('login', true);
    try {
      var res = await fetchJson('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password })
      });
      if (res.ok && res.data.username) {
        onLoggedIn(res.data.username);
      } else {
        showError('login', res.data.error || 'Login failed. Check your credentials.');
      }
    } catch (_err) {
      showError('login', 'Network error. Please try again.');
    } finally {
      setLoading('login', false);
    }
  }

  async function handleRegister(ev) {
    ev.preventDefault();
    clearError('register');
    var username = ($('reg-username').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    var password = ($('reg-password').value || '').trim();
    var confirm = ($('reg-confirm').value || '').trim();

    if (!username || username.length < 3) {
      showError('register', 'Username must be at least 3 characters (letters, numbers, _ -).');
      return;
    }
    if (!password || password.length < 4) {
      showError('register', 'Password must be at least 4 characters.');
      return;
    }
    if (password !== confirm) {
      showError('register', 'Passwords do not match.');
      return;
    }

    setLoading('register', true);
    try {
      var res = await fetchJson('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password })
      });
      if (res.ok && res.data.username) {
        onLoggedIn(res.data.username);
      } else {
        showError('register', res.data.error || 'Registration failed. Try a different username.');
      }
    } catch (_err) {
      showError('register', 'Network error. Please try again.');
    } finally {
      setLoading('register', false);
    }
  }

  async function logout() {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } catch (_err) {}
    currentUsername = null;
    if (global.AHStore && typeof global.AHStore.setUser === 'function') {
      global.AHStore.setUser(null);
    }
    showAuthOverlay();
    // Clear forms
    var lf = $('login-form');
    var rf = $('register-form');
    if (lf) lf.reset();
    if (rf) rf.reset();
    clearError('login');
    clearError('register');
  }

  function switchTab(active) {
    var loginForm = $('login-form');
    var registerForm = $('register-form');
    var loginTab = $('tab-login-btn');
    var registerTab = $('tab-register-btn');

    if (active === 'login') {
      loginForm.classList.remove('hidden');
      registerForm.classList.add('hidden');
      loginTab.classList.add('active');
      registerTab.classList.remove('active');
      clearError('login');
    } else {
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      registerTab.classList.add('active');
      loginTab.classList.remove('active');
      clearError('register');
    }
  }

  function init(onSuccess) {
    if (typeof onSuccess === 'function') {
      loginSuccessCallbacks.push(onSuccess);
    }

    $('tab-login-btn').addEventListener('click', function () { switchTab('login'); });
    $('tab-register-btn').addEventListener('click', function () { switchTab('register'); });
    $('login-form').addEventListener('submit', handleLogin);
    $('register-form').addEventListener('submit', handleRegister);

    // Try restoring session first; show overlay if not logged in
    tryRestoreSession().then(function (restored) {
      if (!restored) {
        showAuthOverlay();
      }
    });
  }

  global.AHAuth = {
    init: init,
    logout: logout,
    getUsername: function () { return currentUsername; }
  };
})(window);
