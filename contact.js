/* =========================================================
   CONTACT FORM — STANDALONE BACKEND INTEGRATION
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const contactForm = document.getElementById('contactForm');
  const contactSubmitBtn = document.getElementById('contactSubmitBtn');
  const contactStatus = document.getElementById('contactStatus');

  // Show a console warning if the form is not found
  if (!contactForm) {
    console.warn('Contact form (#contactForm) not found on this page.');
    return;
  }

  const btnLabel = contactSubmitBtn ? contactSubmitBtn.querySelector('.btn-label') : null;

  const CONTACT_API_URL =
    window.location.protocol === 'file:'
      ? 'http://localhost:5000/api/contact'
      : '/api/contact';

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault(); // Prevents the page from reloading

    if (contactStatus) {
      contactStatus.textContent = '';
      contactStatus.className = 'form-status';
    }

    if (contactSubmitBtn) contactSubmitBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Sending...';

    const payload = {
      name: document.getElementById('cName')?.value.trim() || '',
      phone: document.getElementById('cPhone')?.value.trim() || '',
      email: document.getElementById('cEmail')?.value.trim() || '',
      service: document.getElementById('cService')?.value || '',
      message: document.getElementById('cMessage')?.value.trim() || '',
      consent: document.getElementById('cConsent')?.checked || false
    };

    try {
      const res = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        if (contactStatus) {
          contactStatus.textContent =
            res.status === 429
              ? 'Too many requests. Please wait a few minutes and try again.'
              : data.error || 'Unable to submit your inquiry. Please check all fields.';
          contactStatus.classList.add('error');
        }
      } else {
        if (contactStatus) {
          contactStatus.textContent =
            'Thank you. Your inquiry has been received and our team will respond shortly.';
          contactStatus.classList.add('success');
        }
        contactForm.reset();
      }
    } catch (err) {
      console.error('Contact Form Error:', err);
      if (contactStatus) {
        contactStatus.textContent =
          'Connection failed. Please reach out via WhatsApp (+92 327 7800839) or email.';
        contactStatus.classList.add('error');
      }
    } finally {
      if (contactSubmitBtn) contactSubmitBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Send Inquiry';
    }
  });
});