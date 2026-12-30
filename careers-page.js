/* =========================================================
   CAREERS PAGE JS — DEPARTMENT FILTER & JOB APPLICATION MODAL
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  // Jobs come from the backend — created and deleted from the admin panel
  const deptFilter = document.getElementById('departmentFilter');
  const jobsGrid = document.getElementById('jobsGrid');
  let allJobs = [];

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const jobIcon = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-10-2h4v2h-4V4z"/></svg>`;

  const renderJobs = () => {
    if (!jobsGrid) return;
    const selected = deptFilter ? deptFilter.value : 'all';
    const list = allJobs.filter((j) => selected === 'all' || j.department === selected);
    if (!list.length) {
      jobsGrid.innerHTML = '<p class="cr-no-jobs">There are no open positions in this department right now. Please send a general CV.</p>';
      return;
    }
    jobsGrid.innerHTML = list.map((job) => `
      <article class="cr-job-card" data-dept="${escapeHtml(job.department)}">
        <div class="job-top">
          <div class="job-icon">${jobIcon}</div>
          <div class="job-info">
            <h3>${escapeHtml(job.title)}</h3>
            <p class="job-loc">${escapeHtml(job.location)}</p>
            <span class="job-type">${escapeHtml(job.type)}</span>
            ${job.description ? `<p class="job-desc">${escapeHtml(job.description)}</p>` : ''}
          </div>
        </div>
        <button type="button" class="cr-apply-btn" data-role="${escapeHtml(job.title)}">Apply Now →</button>
      </article>`).join('');
    jobsGrid.querySelectorAll('.cr-apply-btn').forEach((btn) => {
      btn.addEventListener('click', () => openModal(btn.dataset.role || 'Open Position'));
    });
  };

  const loadJobs = async () => {
    try {
      const base = window.location.protocol === 'file:' ? 'http://localhost:5000' : '';
      const res = await fetch(base + '/api/jobs');
      const data = await res.json();
      allJobs = data.jobs || [];
      if (deptFilter) {
        const depts = [...new Set(allJobs.map((j) => j.department))];
        deptFilter.innerHTML = '<option value="all">All Departments</option>' +
          depts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
      }
      renderJobs();
    } catch (err) {
      console.error('Jobs load error:', err);
      if (jobsGrid) jobsGrid.innerHTML = '<p class="cr-no-jobs">Jobs could not be loaded. Please send a general CV.</p>';
    }
  };

  if (deptFilter) deptFilter.addEventListener('change', renderJobs);
  loadJobs();

  // Application Modal elements
  const modal = document.getElementById('applyModal');
  const closeModalBtn = document.getElementById('closeApplyModal');
  const modalTitle = document.getElementById('applyModalTitle');
  const roleInput = document.getElementById('applyRoleInput');
  const applyBtns = document.querySelectorAll('.cr-apply-btn');
  const generalCvBtn = document.getElementById('openGeneralCvBtn');
  const applyForm = document.getElementById('careerApplyForm');
  const submitBtn = document.getElementById('careerSubmitBtn');
  const statusEl = document.getElementById('careerFormStatus');

  const openModal = (roleName) => {
    if (!modal) return;
    modalTitle.textContent = roleName === 'General CV' ? 'Submit Your CV' : `Apply for ${roleName}`;
    roleInput.value = roleName;
    if (statusEl) {
      statusEl.textContent = '';
      statusEl.className = 'cr-form-status';
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  if (generalCvBtn) {
    generalCvBtn.addEventListener('click', () => openModal('General CV'));
  }

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  // Form submit — goes to the backend /api/careers/apply with the CV file,
  // and appears in the Admin Panel "Career Applications" tab
  if (applyForm) {
    const API_URL =
      window.location.protocol === 'file:'
        ? 'http://localhost:5000/api/careers/apply'
        : '/api/careers/apply';

    applyForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const btnLabel = submitBtn ? submitBtn.querySelector('.btn-label') : null;
      const cvInput = document.getElementById('appCv');
      const cvFile = cvInput && cvInput.files ? cvInput.files[0] : null;

      if (!cvFile) {
        statusEl.textContent = 'Please upload your CV (PDF, DOC, or DOCX).';
        statusEl.className = 'cr-form-status error';
        return;
      }
      if (cvFile.size > 5 * 1024 * 1024) {
        statusEl.textContent = 'The CV file is larger than 5MB. Please upload a smaller file.';
        statusEl.className = 'cr-form-status error';
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (btnLabel) btnLabel.textContent = 'Submitting...';

      const formData = new FormData();
      formData.append('name', document.getElementById('appName').value.trim());
      formData.append('email', document.getElementById('appEmail').value.trim());
      formData.append('phone', document.getElementById('appPhone').value.trim());
      formData.append('role', roleInput.value);
      formData.append('portfolio', document.getElementById('appPortfolio').value.trim());
      formData.append('note', document.getElementById('appNote').value.trim());
      formData.append('company_website', (document.querySelector('#careerApplyForm .hp-company-website') || {}).value || '');
      formData.append('cv', cvFile);

      try {
        const res = await fetch(API_URL, { method: 'POST', body: formData });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          statusEl.textContent = data.error || 'Unable to submit application. Please check all fields.';
          statusEl.className = 'cr-form-status error';
        } else {
          statusEl.textContent = data.message || 'Application received! Our team will review your CV shortly.';
          statusEl.className = 'cr-form-status success';
          applyForm.reset();
        }
      } catch (err) {
        console.error('Career Form Error:', err);
        statusEl.textContent = 'Connection failed. Please email your CV to fahadmuneer843@gmail.com.';
        statusEl.className = 'cr-form-status error';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (btnLabel) btnLabel.textContent = 'Submit Application';
      }
    });
  }
});