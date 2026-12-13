/* =========================================================
   FOOTER NEWSLETTER HANDLER (without a page reload)
========================================================= */
document.addEventListener('submit', (e) => {
  const newsForm = e.target.closest('#newsletterForm');
  if (!newsForm) return;

  e.preventDefault(); // To prevent a page reload

  const emailInput = newsForm.querySelector('#newsletterEmail');
  const statusEl = document.getElementById('newsletterStatus');
  const email = emailInput ? emailInput.value.trim() : '';

  if (!email || !email.includes('@')) {
    if (statusEl) {
      statusEl.textContent = 'Please enter a valid email address.';
      statusEl.className = 'newsletter-status error';
    }
    return;
  }

  if (statusEl) {
    statusEl.textContent = 'Subscribed successfully. Thank you for joining!';
    statusEl.className = 'newsletter-status success';
  }

  newsForm.reset();
});