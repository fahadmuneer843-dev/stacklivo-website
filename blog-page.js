/* =========================================================
   BLOG PAGE JS — SEARCH, CATEGORY FILTER, PAGINATION & MODAL
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  // Blog articles data (you can easily add new articles here)
  const articles = [
    {
      id: 21, slug: 'ai-chatbot-for-business-pakistan', category: 'AI Solutions',
      title: 'AI Chatbot for Business in Pakistan: Where It Actually Helps',
      excerpt: 'How Pakistani businesses can use an AI chatbot on a website or WhatsApp to answer customers and collect better leads.',
      date: 'Dec 23, 2026', readTime: '6 min read', image: 'cap-ai.jpg',
      content: [
        'An AI chatbot helps most when customers ask the same questions every day: price, location, timings, delivery, booking and product details. A good chatbot answers instantly, in simple language, and passes serious buyers to your team on WhatsApp with their requirement already written.',
        'For a business in Multan, Lahore, Karachi or Islamabad, the chatbot should know your real services, areas served and contact details. It should not invent prices or promises. Stacklivo Solution connects AI chatbots to your website and business workflow, with clear handover to a human when the question needs judgement.',
        'Start small: list your top 20 customer questions, connect the chatbot to your contact page, and measure how many chats become WhatsApp enquiries. If you want AI services in Multan or anywhere in Pakistan, message Stacklivo Solution and we will suggest the simplest useful setup first.'
      ]
    },
    {
      id: 20, slug: 'website-cost-in-pakistan', category: 'Web Development',
      title: 'Website Cost in Pakistan: What Decides the Price?',
      excerpt: 'A clear guide to website cost in Pakistan, from a small business site to e-commerce and custom dashboards.',
      date: 'Dec 23, 2026', readTime: '6 min read', image: 'cap-web.jpg',
      content: [
        'Website cost in Pakistan depends less on the number of pages and more on what the website must do. A simple business website with services, photos, Google Maps and WhatsApp contact is one level. Online payments, product stock, customer accounts, booking, admin dashboards and custom software each add design, development and testing time.',
        'Before comparing quotes, ask what is included: mobile design, domain and hosting setup, contact forms, basic SEO, speed, security, training and support after launch. A very cheap website can become expensive if it is slow, hard to update or invisible on Google.',
        'Stacklivo Solution, a web development company in Multan, gives a clear quote after understanding your features. Share your business type and the pages or functions you need on WhatsApp, and we will separate must-have features from optional ones so the budget stays sensible.'
      ]
    },
    {
      id: 19, slug: 'best-software-house-in-multan-guide', category: 'Software Solutions',
      title: 'How to Choose a Software House in Multan: A Practical Guide',
      excerpt: 'What Multan businesses should check before hiring a software house for a website, mobile app, AI chatbot or business software.',
      date: 'Dec 23, 2026', readTime: '7 min read', image: 'about-office.jpg',
      content: [
        'When you search for a software house in Multan, do not choose only by the lowest price or the biggest promises. Check real projects, ask who will actually build your work, and see whether the team explains the process in simple words: requirement, design, development, testing, launch and support.',
        'A good local software company should ask about your customers before suggesting technology. A shop may need a fast website and WhatsApp ordering, a clinic may need appointments, and a growing business may need POS, installment records or a mobile app. The right scope saves money.',
        'Stacklivo Solution is based on Bosan Road, Basti Nihal, Multan and is founded by Fahad Muneer. We build websites, Flutter mobile apps, AI chatbots, UI/UX design and business software for Multan, Bahawalpur, Dera Ghazi Khan, Lahore, Karachi, Islamabad and remote clients across Pakistan. Message us on WhatsApp to discuss your project before you decide.'
      ]
    },
    {
      id: 1,
      category: 'Web Development',
      title: '10 Essential Web Development Trends in 2026',
      excerpt: 'Stay ahead with the latest web development trends that are shaping modern business websites...',
      date: 'Apr 24, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
      content: [
        'Modern web development is shifting rapidly toward faster performance, edge rendering, and AI-assisted user experiences. Businesses that invest in clean architecture see stronger conversion rates and lower bounce rates.',
        'At Stacklivo Solution, we focus on modular codebases, responsive layouts, and SEO-ready structures so your website scales effortlessly as your traffic grows.'
      ]
    },
    {
      id: 2,
      category: 'Digital Marketing',
      title: 'Proven Digital Marketing Strategies for Business Growth',
      excerpt: 'Discover effective digital marketing strategies to boost your brand visibility and lead generation...',
      date: 'Apr 20, 2026',
      readTime: '7 min read',
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
      content: [
        'Sustainable digital growth combines technical SEO, high-converting landing pages, and data-driven content marketing.',
        'By aligning your website speed, clear calls-to-action, and analytics tracking, you can turn everyday visitors into qualified long-term clients.'
      ]
    },
    {
      id: 3,
      category: 'UI/UX Design',
      title: 'UI/UX Design Best Practices for Modern Websites',
      excerpt: 'Create seamless and engaging user experiences with these modern interface design principles...',
      date: 'Apr 16, 2026',
      readTime: '6 min read',
      image: 'https://images.unsplash.com/photo-1581291518633-83b4ebd1d83e?auto=format&fit=crop&w=800&q=80',
      content: [
        'Great UI/UX design reduces friction. Clear typography, consistent spacing, and intuitive navigation guide users naturally toward their goal.',
        'Always design mobile-first, test contrast ratios for readability, and keep forms short and effortless to complete.'
      ]
    },
    {
      id: 4,
      category: 'Software Solutions',
      title: 'How Custom Software Solutions Drive Business Success',
      excerpt: 'Learn how custom software can streamline your daily operations and eliminate manual bottlenecks...',
      date: 'Apr 12, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
      content: [
        'Off-the-shelf tools often force businesses to change their workflow. Custom SaaS, POS, and ERP systems are built around your exact operations.',
        'From automated invoicing to real-time inventory dashboards, tailored software saves hours every week and scales with your team.'
      ]
    },
    {
      id: 5,
      category: 'Tech Tips',
      title: 'Top 7 Productivity Tools for Developers in 2026',
      excerpt: 'Boost your engineering workflow and code quality with these must-have developer tools...',
      date: 'Apr 08, 2026',
      readTime: '6 min read',
      image: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80',
      content: [
        'The right development setup can cut delivery times in half. Modern code editors, automated testing pipelines, and API debugging tools keep teams shipping reliably.',
        'Standardizing linting, Git workflows, and local environment scripts ensures every developer stays productive from day one.'
      ]
    },
    {
      id: 6,
      category: 'Company News',
      title: 'Stacklivo Solution: A New Chapter of Innovation',
      excerpt: 'We are excited to share our journey, vision, and upcoming AI & SaaS products with you...',
      date: 'Apr 05, 2026',
      readTime: '4 min read',
      image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
      content: [
        'Stacklivo Solution continues to expand its engineering capabilities across Web Development, Cross-Platform Mobile Apps, and Custom AI Agents.',
        'Our mission remains simple: deliver clean, reliable, and high-impact digital products for ambitious businesses in Pakistan and worldwide.'
      ]
    },
    {
      id: 7,
      category: 'Web Development',
      title: 'Why Every Small Business Needs a Website in 2026',
      excerpt: 'Customers search online first. Here is how a fast, professional website turns searches into sales...',
      date: 'Apr 02, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?auto=format&fit=crop&w=800&q=80',
      content: [
        'Most customers check a business online before they call or visit. Without a website, you are invisible at the exact moment they are ready to buy.',
        'A clean website with your services, prices, location, and a WhatsApp button builds instant trust and brings enquiries while you sleep.'
      ]
    },
    {
      id: 8,
      category: 'Software Solutions',
      title: 'POS Software: Stop Losing Money on Manual Billing',
      excerpt: 'Manual billing causes errors, stock mismatch, and slow queues. A smart POS fixes all three...',
      date: 'Mar 29, 2026',
      readTime: '6 min read',
      image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80',
      content: [
        'Handwritten bills and register-based stock tracking quietly leak money every single day through mistakes and missed entries.',
        'A modern POS system automates billing, updates inventory in real time, and gives you daily sales reports on your phone.'
      ]
    },
    {
      id: 9,
      category: 'Digital Marketing',
      title: 'WhatsApp Marketing That Actually Brings Customers',
      excerpt: 'Broadcasts, catalogs, and quick replies — simple WhatsApp habits that convert chats into orders...',
      date: 'Mar 25, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1611746872915-64382b5c76da?auto=format&fit=crop&w=800&q=80',
      content: [
        'WhatsApp is where Pakistani customers already are. A complete business profile, product catalog, and fast replies can double your enquiry rate.',
        'Send useful updates to opted-in customers, never spam. One helpful message a week beats ten promotional blasts.'
      ]
    },
    {
      id: 10,
      category: 'UI/UX Design',
      title: '5 Design Mistakes That Kill Your Website Conversions',
      excerpt: 'Slow pages, tiny buttons, cluttered layouts — fix these five issues and watch enquiries grow...',
      date: 'Mar 21, 2026',
      readTime: '4 min read',
      image: 'https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=800&q=80',
      content: [
        'Visitors decide in seconds whether to stay. If your main message, phone number, or order button is hard to find, they leave.',
        'Use one clear call-to-action per section, large tap targets on mobile, and real photos of your work instead of generic stock images.'
      ]
    },
    {
      id: 11,
      category: 'Tech Tips',
      title: 'How to Protect Your Business Data from Loss',
      excerpt: 'Backups, strong passwords, and access control — a simple security checklist for small teams...',
      date: 'Mar 17, 2026',
      readTime: '6 min read',
      image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=80',
      content: [
        'One failed hard drive or one stolen phone can wipe out years of customer records. Automatic cloud backups prevent that disaster.',
        'Use unique passwords with two-factor authentication, and give every team member only the access their role actually needs.'
      ]
    },
    {
      id: 12,
      category: 'Software Solutions',
      title: 'Installment Management Software for Mobile Shops',
      excerpt: 'Track customers, devices, and monthly installments without registers, confusion, or missed payments...',
      date: 'Mar 13, 2026',
      readTime: '7 min read',
      image: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=800&q=80',
      content: [
        'Shops selling phones on installments juggle customer records, guarantors, IMEI numbers, and due dates. Registers cannot keep up.',
        'Dedicated installment software shows who owes what, sends payment reminders, and prints receipts — all from one dashboard.'
      ]
    },
    {
      id: 13,
      category: 'Web Development',
      title: 'Speed Matters: Make Your Website Load in Under 2 Seconds',
      excerpt: 'Every extra second of loading time costs you customers. Here is how we optimize for speed...',
      date: 'Mar 09, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
      content: [
        'Compressed images, clean code, and smart caching are the difference between a site that loads instantly and one visitors abandon.',
        'We measure every project with real performance tools and optimize until pages feel instant, even on slow mobile networks.'
      ]
    },
    {
      id: 14,
      category: 'Company News',
      title: 'Meet the Team Behind Stacklivo Solution',
      excerpt: 'Designers, developers, and problem-solvers from Multan building software for businesses everywhere...',
      date: 'Mar 05, 2026',
      readTime: '4 min read',
      image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80',
      content: [
        'Stacklivo Solution is a small, focused team. Every project gets direct communication with the people actually building it.',
        'That means faster decisions, honest timelines, and support from developers who know your system inside out.'
      ]
    },
    {
      id: 15,
      category: 'Digital Marketing',
      title: 'Google Business Profile: Free Customers from Search',
      excerpt: 'Your shop can appear on Google Maps and search for free. Set it up properly in 15 minutes...',
      date: 'Mar 01, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1571171637578-41bc2dd41cd2?auto=format&fit=crop&w=800&q=80',
      content: [
        'When someone searches for a service near them, Google shows map results first. A complete profile puts your business in that list.',
        'Add real photos, correct hours, your WhatsApp number, and reply to every review. It is the highest-return free marketing available.'
      ]
    },
    {
      id: 16,
      category: 'UI/UX Design',
      title: 'Mobile-First Design: Where Your Customers Actually Are',
      excerpt: 'Over 80% of visitors come from phones. Designing for mobile first is no longer optional...',
      date: 'Feb 25, 2026',
      readTime: '5 min read',
      image: 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
      content: [
        'A website that looks great on desktop but breaks on phones loses most of its audience before the first scroll.',
        'We design the mobile experience first, then scale up — so every visitor gets a fast, thumb-friendly interface.'
      ]
    },
    {
      id: 17,
      category: 'Tech Tips',
      title: 'AI Chatbots for Small Businesses: Worth It?',
      excerpt: 'Answer customer questions 24/7, capture leads at midnight, and reduce repetitive WhatsApp replies...',
      date: 'Feb 20, 2026',
      readTime: '6 min read',
      image: 'https://images.unsplash.com/photo-1531746790731-6c087fecd65a?auto=format&fit=crop&w=800&q=80',
      content: [
        'Most customer questions are the same five: price, location, timing, delivery, and availability. An AI chatbot answers them instantly, day or night.',
        'Trained on your own business information, it captures leads while you sleep and hands over to you when a human is needed.'
      ]
    },
    {
      id: 18,
      category: 'Software Solutions',
      title: 'From Register to Dashboard: Digitizing a Restaurant',
      excerpt: 'Orders, kitchen display, inventory, and daily reports — how restaurants go fully digital...',
      date: 'Feb 16, 2026',
      readTime: '7 min read',
      image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
      content: [
        'Paper order slips get lost, stock counts drift, and end-of-day totals never match. A restaurant management system connects it all.',
        'Orders flow from table to kitchen instantly, inventory deducts automatically, and owners see live sales from anywhere.'
      ]
    }

  ];

  const grid = document.getElementById('blogCardsGrid');
  const recentList = document.getElementById('recentPostsList');
  const searchInput = document.getElementById('blogSearchInput');
  const navSearchFocus = document.getElementById('navSearchFocus');
  const catButtons = document.querySelectorAll('#blogCategoryList button');
  const filterBar = document.getElementById('bpFilterBar');
  const filterText = document.getElementById('bpFilterText');
  const clearFilterBtn = document.getElementById('bpClearFilter');
  const emptyState = document.getElementById('bpEmptyState');

  // Modal elements
  const modal = document.getElementById('articleModal');
  const closeModalBtn = document.getElementById('closeArticleModal');
  const modalImg = document.getElementById('modalImg');
  const modalCat = document.getElementById('modalCat');
  const modalTitle = document.getElementById('modalTitle');
  const modalMeta = document.getElementById('modalMeta');
  const modalContent = document.getElementById('modalContent');

  let activeCategory = '';
  let searchQuery = '';
  let currentPage = 1;
  const POSTS_PER_PAGE = 6;
  const paginationEl = document.getElementById('bpPagination');

  // Sidebar category counts — counted from the actual articles
  catButtons.forEach((btn) => {
    const count = articles.filter((a) => a.category === btn.dataset.category).length;
    const badge = btn.querySelector('.cat-count');
    if (badge) badge.textContent = count;
  });

  // Open the Article Reader Modal
  const openArticle = (id) => {
    const post = articles.find((a) => a.id === id);
    if (!post || !modal) return;

    modalImg.src = post.image;
    modalImg.alt = post.title;
    modalCat.textContent = post.category;
    modalTitle.textContent = post.title;
    modalMeta.textContent = `${post.date} • ${post.readTime} • By Stacklivo Solution`;
    modalContent.innerHTML = post.content.map((p) => `<p>${p}</p>`).join('');

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeArticle = () => {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeArticle);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeArticle();
    });
  }

  // Cards render function
  const renderCards = () => {
    const filtered = articles.filter((post) => {
      const matchesCat = !activeCategory || post.category === activeCategory;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (activeCategory || searchQuery) {
      filterBar.hidden = false;
      filterText.textContent = `Showing ${filtered.length} result(s)${activeCategory ? ` in "${activeCategory}"` : ''}${searchQuery ? ` for "${searchQuery}"` : ''}`;
    } else {
      filterBar.hidden = true;
    }

    if (!filtered.length) {
      grid.innerHTML = '';
      emptyState.hidden = false;
      if (paginationEl) paginationEl.innerHTML = '';
      return;
    }

    emptyState.hidden = true;

    // Pagination: 6 posts per page; buttons 1, 2, and 3 are generated automatically
    const totalPages = Math.max(1, Math.ceil(filtered.length / POSTS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;
    const pagePosts = filtered.slice(
      (currentPage - 1) * POSTS_PER_PAGE,
      currentPage * POSTS_PER_PAGE
    );
    if (paginationEl) {
      paginationEl.innerHTML =
        Array.from({ length: totalPages }, (_, i) =>
          `<button type="button" class="page-btn${i + 1 === currentPage ? ' active' : ''}" data-page="${i + 1}">${i + 1}</button>`
        ).join('') +
        `<button type="button" class="page-btn page-next" id="bpNextPage" aria-label="Next Page" ${currentPage >= totalPages ? 'disabled' : ''}>›</button>`;
      paginationEl.querySelectorAll('.page-btn[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentPage = Number(btn.dataset.page);
          renderCards();
          document.getElementById('blogArticles')?.scrollIntoView({ behavior: 'smooth' });
        });
      });
      const nextBtn = document.getElementById('bpNextPage');
      if (nextBtn) nextBtn.addEventListener('click', () => {
        if (currentPage < totalPages) {
          currentPage += 1;
          renderCards();
          document.getElementById('blogArticles')?.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }

    grid.innerHTML = pagePosts
      .map(
        (post) => `
        <article class="bp-card">
          <div class="bp-card-thumb">
            <img src="${post.image}" alt="${post.title}" loading="lazy" />
            <span class="bp-cat-pill">${post.category}</span>
          </div>
          <div class="bp-card-body">
            <h2 class="bp-card-title">${post.title}</h2>
            <p class="bp-card-excerpt">${post.excerpt}</p>
            <div class="bp-card-meta">
              <span>${post.date} • ${post.readTime}</span>
              <button type="button" class="bp-read-more" data-id="${post.id}">Read More →</button>
            </div>
          </div>
        </article>`
      )
      .join('');

    grid.querySelectorAll('.bp-read-more').forEach((btn) => {
      btn.addEventListener('click', () => openArticle(Number(btn.dataset.id)));
    });
  };

  // Render the sidebar recent posts
  if (recentList) {
    recentList.innerHTML = articles
      .slice(0, 3)
      .map(
        (post) => `
        <div class="bp-recent-item" data-id="${post.id}">
          <img src="${post.image}" alt="${post.title}" loading="lazy" />
          <div>
            <h4>${post.title}</h4>
            <span>${post.date}</span>
          </div>
        </div>`
      )
      .join('');

    recentList.querySelectorAll('.bp-recent-item').forEach((item) => {
      item.addEventListener('click', () => openArticle(Number(item.dataset.id)));
    });
  }

  // Live Search
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      currentPage = 1;
      renderCards();
    });
  }

  if (navSearchFocus && searchInput) {
    navSearchFocus.addEventListener('click', () => {
      searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInput.focus();
    });
  }

  // Category Filter
  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.category;
      activeCategory = activeCategory === cat ? '' : cat;
      catButtons.forEach((b) => b.classList.toggle('active', b.dataset.category === activeCategory));
      currentPage = 1;
      renderCards();
    });
  });

  if (clearFilterBtn) {
    clearFilterBtn.addEventListener('click', () => {
      activeCategory = '';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      catButtons.forEach((b) => b.classList.remove('active'));
      currentPage = 1;
      renderCards();
    });
  }

  // Initial render
  renderCards();
});