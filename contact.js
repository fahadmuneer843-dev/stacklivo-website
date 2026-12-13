/* =========================================================
   CONTACT PAGE JS — MOBILE MENU & BACKEND FORM SUBMIT
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  // Mobile navbar toggle — the same home page code (from chatbot.js)
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  const dropdownToggles = document.querySelectorAll('.dropdown-toggle');
  const allNavLinks = document.querySelectorAll('.nav-link');

  if (mobileMenuBtn && navLinks) {
    mobileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle('show');
      mobileMenuBtn.classList.toggle('active', isOpen);
      mobileMenuBtn.setAttribute('aria-expanded', isOpen);
    });

    document.addEventListener('click', (e) => {
      if (!navLinks.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
        navLinks.classList.remove('show');
        mobileMenuBtn.classList.remove('active');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  dropdownToggles.forEach((toggle) => {
    toggle.addEventListener('click', (e) => {
      if (window.innerWidth <= 1120) {
        e.preventDefault();
        const parentLi = toggle.closest('.has-dropdown');
        const isAlreadyOpen = parentLi.classList.contains('open');

        document.querySelectorAll('.has-dropdown.open').forEach((item) => {
          item.classList.remove('open');
        });

        if (!isAlreadyOpen) {
          parentLi.classList.add('open');
        }
      }
    });
  });

  allNavLinks.forEach((link) => {
    link.addEventListener('click', () => {
      allNavLinks.forEach((item) => item.classList.remove('active'));
      link.classList.add('active');
    });
  });

  // Contact form submit handler (connected directly to the /api/contact backend)
  const form = document.getElementById('contactPageForm');
  const submitBtn = document.getElementById('cpSubmitBtn');
  const statusEl = document.getElementById('cpFormStatus');

  if (!form) return;

  const btnLabel = submitBtn ? submitBtn.querySelector('.btn-label') : null;

  const API_URL =
    window.location.protocol === 'file:'
      ? 'http://localhost:5000/api/contact'
      : '/api/contact';

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); // Prevents the page from reloading

    if (statusEl) {
      statusEl.textContent = '';
      statusEl.className = 'cp-form-status';
    }

    if (submitBtn) submitBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Sending...';

    // Payload in the existing backend (/api/contact) format
    const payload = {
      name: document.getElementById('cpName').value.trim(),
      email: document.getElementById('cpEmail').value.trim(),
      phone: '',
      service: document.getElementById('cpSubject').value.trim(),
      message: document.getElementById('cpMessage').value.trim(),
      consent: true
    };

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (statusEl) {
          statusEl.textContent =
            data.error ||
            (res.status === 429
              ? 'Too many requests. Please wait a few minutes and try again.'
              : 'Unable to send your message. Please check all fields.');
          statusEl.classList.add('error');
        }
      } else {
        if (statusEl) {
          statusEl.textContent =
            data.message ||
            'Thank you! Your message has been sent and our team will reply shortly.';
          statusEl.classList.add('success');
        }
        form.reset();
      }
    } catch (err) {
      console.error('Contact Page Error:', err);
      if (statusEl) {
        statusEl.textContent =
          'Connection failed. Please reach out via WhatsApp (+92 327 7800839).';
        statusEl.classList.add('error');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Send Message';
    }
  });
});