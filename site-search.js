/* Stacklivo site search — the navbar search button works on every page.
   Typing shows page/section results; Enter opens the first result. */
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('searchToggle');
  const modal = document.getElementById('searchModal');
  const closeBtn = document.getElementById('closeSearch');
  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  if (!toggle || !modal || !input || !results) return;

  const pages = [
    { title: 'Home', url: 'index.html', keys: 'home stacklivo solution' },
    { title: 'Web Development', url: 'web-development.html', keys: 'web development website site corporate saas ecommerce e-commerce dashboard portal' },
    { title: 'Web Development Process', url: 'web-development.html#devProcess', keys: 'process discuss design develop launch' },
    { title: 'Web Development FAQs', url: 'web-development.html#webFaq', keys: 'faq questions price time support' },
    { title: 'Mobile App Development', url: 'mobile-app-development.html', keys: 'mobile app apps flutter android ios application' },
    { title: 'Mobile App Process', url: 'mobile-app-development.html#appProcess', keys: 'app process plan design build launch flutter' },
    { title: 'Mobile App FAQs', url: 'mobile-app-development.html#mobileFaq', keys: 'app faq questions android ios admin' },
    { title: 'AI Solutions', url: 'ai-solutions.html', keys: 'ai artificial intelligence chatbot automation machine learning assistant' },
    { title: 'AI Solutions Process', url: 'ai-solutions.html#aiProcess', keys: 'ai process data test launch automation' },
    { title: 'AI Solutions FAQs', url: 'ai-solutions.html#aiFaq', keys: 'ai faq chatbot documents integration' },
    { title: 'UI/UX Design', url: 'ui-ux-design.html', keys: 'ui ux design interface screens redesign dashboard app design' },
    { title: 'UI/UX Design Process', url: 'ui-ux-design.html#designProcess', keys: 'design process flow screens handoff' },
    { title: 'UI/UX Design FAQs', url: 'ui-ux-design.html#designFaq', keys: 'design faq redesign website app screens' },
    { title: 'Services', url: 'index.html#services', keys: 'services mobile apps ai solutions cloud ui ux products saas erp automation' },
    { title: 'About Us', url: 'about.html', keys: 'about story company team mission vision' },
    { title: 'Our Team', url: 'index.html#team', keys: 'team members founder developers' },
    { title: 'Our Projects', url: 'projects.html', keys: 'portfolio projects work rydo roadguard pdfmaster apps ai tools' },
    { title: 'Upcoming Projects', url: 'projects.html#upcoming', keys: 'upcoming coming soon invoice pos estimator share' },
    { title: 'Client Work', url: 'index.html#clients', keys: 'portfolio clients case' },
    { title: 'Reviews', url: 'index.html#reviews', keys: 'reviews testimonials rating case studies' },
    { title: 'Blog', url: 'blog.html', keys: 'blog articles news tips' },
    { title: 'Careers', url: 'careers.html', keys: 'career careers jobs hiring cv apply' },
    { title: 'Contact / Get a Quote', url: 'contact.html', keys: 'contact quote email whatsapp phone message' },
  ];

  function render(query) {
    results.textContent = '';
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches = pages.filter((p) =>
      (p.title + ' ' + p.keys).toLowerCase().includes(q)
    );
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = 'No results found.';
      results.appendChild(empty);
      return matches;
    }
    matches.forEach((p) => {
      const a = document.createElement('a');
      a.className = 'search-result';
      a.href = p.url;
      a.textContent = p.title;
      results.appendChild(a);
    });
    return matches;
  }

  function openSearch() {
    modal.classList.add('active');
    setTimeout(() => input.focus(), 100);
  }
  function closeSearch() {
    modal.classList.remove('active');
  }

  toggle.addEventListener('click', openSearch);
  if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeSearch();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearch();
  });
  input.addEventListener('input', () => render(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const matches = render(input.value);
    if (matches.length) window.location.href = matches[0].url;
  });
});
