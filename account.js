'use strict';
// Navbar account link: shows "Login" for visitors and the user's first
// name + Logout after login. Works on every public page; the account
// itself lives on account.html. No password or token is ever handled
// here — the session is an HttpOnly cookie set by the server.
(function () {
  var nav = document.querySelector('.nav-links');
  if (!nav) return;

  var li = document.createElement('li');
  li.className = 'nav-account-item';
  var link = document.createElement('a');
  link.href = 'account.html';
  link.className = 'nav-link nav-account-link';
  link.textContent = 'Login';
  li.appendChild(link);
  nav.appendChild(li);

  var logoutLi = document.createElement('li');
  logoutLi.className = 'nav-account-item';
  logoutLi.style.display = 'none';
  var logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.className = 'nav-link nav-account-logout';
  logoutBtn.textContent = 'Logout';
  logoutBtn.style.cssText =
    'background:none;border:none;cursor:pointer;font:inherit;padding:inherit;';
  logoutLi.appendChild(logoutBtn);
  nav.appendChild(logoutLi);

  logoutBtn.addEventListener('click', function () {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'x-stacklivo-user': '1' },
      credentials: 'same-origin'
    }).catch(function () {}).then(function () {
      window.location.href = 'index.html';
    });
  });

  fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.user) return;
      var first = String(data.user.name || 'Account').trim().split(/\s+/)[0];
      link.textContent = first || 'Account';
      link.title = 'My account';
      logoutLi.style.display = '';
    })
    .catch(function () { /* stay as Login */ });
})();
