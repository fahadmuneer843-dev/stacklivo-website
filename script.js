document.addEventListener('DOMContentLoaded', () => {
  /* =========================================================
     1. STATS COUNTER ANIMATION (from 0 to the target)
  ========================================================= */
  const counters = document.querySelectorAll('.counter');

  const animateCounters = () => {
    const duration = 2800; // 1.8 seconds

    counters.forEach((counter) => {
      const target = parseFloat(counter.dataset.target);
      const suffix = counter.dataset.suffix || '';
      const decimals = parseInt(counter.dataset.decimals || '0', 20);
      const startTime = performance.now();

      const updateCount = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Smooth ease-out curve
        const easedProgress = 1 - Math.pow(1 - progress, 3);
        const currentValue = target * easedProgress;

        if (decimals > 0) {
          counter.textContent = currentValue.toFixed(decimals) + suffix;
        } else {
          counter.textContent = Math.floor(currentValue) + suffix;
        }

        if (progress < 1) {
          requestAnimationFrame(updateCount);
        } else {
          counter.textContent =
            (decimals > 0 ? target.toFixed(decimals) : target) + suffix;
        }
      };

      requestAnimationFrame(updateCount);
    });
  };

  // Start the counter shortly after the text animation
  setTimeout(animateCounters, 650);

  /* =========================================================
     2. MOBILE MENU TOGGLE & SUB-SERVICES ACCORDION
  ========================================================= */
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

  /* =========================================================
     3. SEARCH MODAL
  ========================================================= */
  const searchToggle = document.getElementById('searchToggle');
  const searchModal = document.getElementById('searchModal');
  const closeSearch = document.getElementById('closeSearch');
  const searchInput = document.getElementById('searchInput');

  const openSearchModal = () => {
    searchModal.classList.add('active');
    setTimeout(() => searchInput.focus(), 100);
  };

  const closeSearchModal = () => {
    searchModal.classList.remove('active');
  };

  if (searchToggle) searchToggle.addEventListener('click', openSearchModal);
  if (closeSearch) closeSearch.addEventListener('click', closeSearchModal);
  if (searchModal) {
    searchModal.addEventListener('click', (e) => {
      if (e.target === searchModal) closeSearchModal();
    });
  }

  /* =========================================================
     4. VIDEO PLAYER MODAL
  ========================================================= */
  const videoModal = document.getElementById('videoModal');
  const closeVideo = document.getElementById('closeVideo');
  const modalVideoPlayer = document.getElementById('modalVideoPlayer');
  const openVideoBtn1 = document.getElementById('openVideoBtn1');

  const openVideoModal = () => {
    videoModal.classList.add('active');
    modalVideoPlayer.currentTime = 0;
    modalVideoPlayer.play().catch(() => {});
  };

  const closeVideoModal = () => {
    videoModal.classList.remove('active');
    modalVideoPlayer.pause();
  };

  if (openVideoBtn1) openVideoBtn1.addEventListener('click', openVideoModal);
  if (closeVideo) closeVideo.addEventListener('click', closeVideoModal);
  if (videoModal) {
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) closeVideoModal();
    });
  }

  /* =========================================================
     5. SLIDER ARROWS & PAGINATION DOTS
  ========================================================= */
  const bgVideos = [
    'hero-bg-video.mp4',
    'hero-bg-video.mp4',
    'hero-bg-video.mp4',
    'hero-bg-video.mp4',
  ];

  const dots = document.querySelectorAll('.slider-dots .dot');
  const prevBtn = document.getElementById('prevSlide');
  const nextBtn = document.getElementById('nextSlide');
  const bgVideo = document.getElementById('bgVideo');

  let currentSlide = 0;

  const updateSlide = (index) => {
    currentSlide = (index + dots.length) % dots.length;

    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentSlide);
    });

    if (bgVideo && bgVideos[currentSlide]) {
      const source = bgVideo.querySelector('source');
      if (source && source.getAttribute('src') !== bgVideos[currentSlide]) {
        source.setAttribute('src', bgVideos[currentSlide]);
        bgVideo.load();
        bgVideo.play().catch(() => {});
      }
    }
  };

  if (prevBtn) prevBtn.addEventListener('click', () => updateSlide(currentSlide - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => updateSlide(currentSlide + 1));

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      updateSlide(Number(dot.dataset.index));
    });
  });

  /* =========================================================
     6. ESC KEY TO CLOSE MODALS
  ========================================================= */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSearchModal();
      closeVideoModal();
    }
  });
});

/* =========================================================
     6. BRAND ROW 2 — SMOOTH IN-PLACE POSITION SWAP (FLIP)
  ========================================================= */
  const shuffleRow = document.getElementById('brandShuffleRow');
  const shuffleTriggerBtn = document.getElementById('shuffleTriggerBtn');

  if (shuffleRow) {
    let isHoveringShuffle = false;

    shuffleRow.addEventListener('mouseenter', () => (isHoveringShuffle = true));
    shuffleRow.addEventListener('mouseleave', () => (isHoveringShuffle = false));

    const swapTwoBrands = () => {
      const items = Array.from(shuffleRow.children);
      if (items.length < 2) return;

      // Select 2 different random brands
      const i = Math.floor(Math.random() * items.length);
      let j = Math.floor(Math.random() * items.length);
      while (j === i) {
        j = Math.floor(Math.random() * items.length);
      }

      const elA = items[i];
      const elB = items[j];

      // 1. Record the previous positions
      const firstRects = new Map();
      items.forEach((el) => firstRects.set(el, el.getBoundingClientRect()));

      // 2. Swap the two items in the DOM
      const placeholder = document.createElement('span');
      shuffleRow.insertBefore(placeholder, elA);
      shuffleRow.insertBefore(elA, elB);
      shuffleRow.insertBefore(elB, placeholder);
      shuffleRow.removeChild(placeholder);

      // 3. Smooth glide animation (FLIP)
      elA.classList.add('is-swapping');
      elB.classList.add('is-swapping');

      items.forEach((el) => {
        const first = firstRects.get(el);
        const last = el.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;

        if (dx !== 0 || dy !== 0) {
          el.style.transition = 'none';
          el.style.transform = `translate(${dx}px, ${dy}px)`;

          requestAnimationFrame(() => {
            el.offsetHeight; // Reflow
            el.style.transition = 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
            el.style.transform = 'translate(0, 0)';
          });
        }
      });

      setTimeout(() => {
        elA.classList.remove('is-swapping');
        elB.classList.remove('is-swapping');
      }, 650);
    };

    // Every 2 seconds, brands in the middle line change places
    setInterval(() => {
      if (!isHoveringShuffle) {
        swapTwoBrands();
      }
    }, 2000);

    // Clicking the right arrow button swaps immediately
    if (shuffleTriggerBtn) {
      shuffleTriggerBtn.addEventListener('click', swapTwoBrands);
    }
  }

  /* =========================================================
     7. ABOUT SECTION — ONLY ON SCROLL + SLOW COUNTER
  ========================================================= */
  const aboutSection = document.getElementById('about');
  const aboutCounters = document.querySelectorAll('.about-counter');
  let aboutTriggered = false;

  const runAboutCounters = () => {
    const duration = 2000; // 2 seconds so the numbers are seen counting comfortably

    aboutCounters.forEach((counter) => {
      const target = parseFloat(counter.dataset.target);
      const suffix = counter.dataset.suffix || '';
      const decimals = parseInt(counter.dataset.decimals || '0', 10);
      const startTime = performance.now();

      const tick = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = target * eased;

        counter.textContent =
          (decimals > 0 ? value.toFixed(decimals) : Math.floor(value)) + suffix;

        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          counter.textContent =
            (decimals > 0 ? target.toFixed(decimals) : target) + suffix;
        }
      };

      requestAnimationFrame(tick);
    });
  };

  const checkAboutOnScroll = () => {
    if (!aboutSection || aboutTriggered) return;

    const rect = aboutSection.getBoundingClientRect();
    // Trigger when the About section is properly scrolled into view
    if (rect.top <= window.innerHeight * 0.75 && rect.bottom > 100) {
      aboutTriggered = true;
      aboutSection.classList.add('about-visible');

      // Start counting 0.45s after the cards begin flying in
      setTimeout(runAboutCounters, 450);

      window.removeEventListener('scroll', checkAboutOnScroll);
    }
  };

  // Does not run immediately on reload — only when scrolling
  if (aboutSection) {
    window.addEventListener('scroll', checkAboutOnScroll, { passive: true });
  }


  /* =========================================================
     8. TECH STACK SECTION — SCROLL REVEAL
  ========================================================= */
  const stackSection = document.getElementById('tech-stack');
  let stackTriggered = false;

  const checkStackOnScroll = () => {
    if (!stackSection || stackTriggered) return;

    const rect = stackSection.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.82 && rect.bottom > 80) {
      stackTriggered = true;
      stackSection.classList.add('stack-visible');
      window.removeEventListener('scroll', checkStackOnScroll);
    }
  };

  if (stackSection) {
    window.addEventListener('scroll', checkStackOnScroll, { passive: true });
  }

  /* =========================================================
     9. SERVICES SECTION — SCROLL REVEAL
  ========================================================= */
  const servicesSection = document.getElementById('services');
  let servicesTriggered = false;

  const checkServicesOnScroll = () => {
    if (!servicesSection || servicesTriggered) return;

    const rect = servicesSection.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.8 && rect.bottom > 80) {
      servicesTriggered = true;
      servicesSection.classList.add('services-visible');
      window.removeEventListener('scroll', checkServicesOnScroll);
    }
  };

  if (servicesSection) {
    window.addEventListener('scroll', checkServicesOnScroll, { passive: true });
  }

  /* =========================================================
     11. FOUNDER & CEO SECTION — SCROLL REVEAL
  ========================================================= */
  const ceoSection = document.getElementById('founder-message');
  let ceoTriggered = false;

  const checkCeoOnScroll = () => {
    if (!ceoSection || ceoTriggered) return;

    const rect = ceoSection.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.8 && rect.bottom > 80) {
      ceoTriggered = true;
      ceoSection.classList.add('ceo-visible');
      window.removeEventListener('scroll', checkCeoOnScroll);
    }
  };

  if (ceoSection) {
    window.addEventListener('scroll', checkCeoOnScroll, { passive: true });
  }

  /* =========================================================
     12. MEET OUR TEAM SECTION — SCROLL REVEAL
  ========================================================= */
  const teamSection = document.getElementById('team');
  let teamTriggered = false;

  const checkTeamOnScroll = () => {
    if (!teamSection || teamTriggered) return;

    const rect = teamSection.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.8 && rect.bottom > 80) {
      teamTriggered = true;
      teamSection.classList.add('team-visible');
      window.removeEventListener('scroll', checkTeamOnScroll);
    }
  };

  if (teamSection) {
    window.addEventListener('scroll', checkTeamOnScroll, { passive: true });
  }
  

  /* =========================================================
     13. STACKLIVO 3D PATROLLING AI AGENT & REAL CHATBOT
  ========================================================= */
  const aiChatbot = document.getElementById('aiChatbot');
  const chatbotToggle = document.getElementById('chatbotToggle');
  const chatbotClose = document.getElementById('chatbotClose');
  const chatbotForm = document.getElementById('chatbotForm');
  const chatbotInput = document.getElementById('chatbotInput');
  const chatbotMessages = document.getElementById('chatbotMessages');
  const quickReplyBtns = document.querySelectorAll('#quickReplies button');
  const aiSpeechBubble = document.getElementById('aiSpeechBubble');
  const aiSpeechText = document.getElementById('aiSpeechText');

  const CHAT_API_URL =
    window.location.protocol === 'file:'
      ? 'http://localhost:5000/api/chat'
      : '/api/chat';

  const chatHistory = [];
  let isWaitingForReply = false;

  // Speech Bubble Update Function (with pop animation)
  let lastBubbleMsg = '';
  const updateSpeechBubble = (msg) => {
    if (!aiSpeechText || !aiSpeechBubble || msg === lastBubbleMsg) return;
    lastBubbleMsg = msg;
    aiSpeechText.textContent = msg;
    aiSpeechBubble.classList.remove('pop');
    void aiSpeechBubble.offsetWidth;
    aiSpeechBubble.classList.add('pop');
    setTimeout(() => aiSpeechBubble.classList.remove('pop'), 350);
  };

  // Smart Context Rules: the bot speaks according to the button/section under the mouse
  const contextRules = [
    { match: ['web development', 'website'], msg: 'I can help you in Web Development! Need a modern website?' },
    { match: ['mobile app', 'flutter', 'android'], msg: 'Need a mobile app? I can help with Flutter and Android apps!' },
    { match: ['ai solution', 'ai &', 'machine learning', 'automation'], msg: 'Need an AI chatbot or automation? I can help with that!' },
    { match: ['ui/ux', 'design'], msg: 'Ask me about modern UI/UX design!' },
    { match: ['saas', 'erp', 'software', 'product'], msg: 'Need custom SaaS or business software? Let’s discuss it!' },
    { match: ['quote', 'contact', 'learn more'], msg: 'Talk to me about a free consultation and a custom quote!' },
    { match: ['watch video'], msg: 'Watch our intro video — I’m right here if you have any questions!' },
    { match: ['explore our services', 'services'], msg: 'We build Web, Mobile, AI, and Custom Software. Click to ask!' },
    { match: ['team', 'see all members'], msg: 'Meet our expert team — or ask me anything!' },
    { match: ['portfolio', 'case studies'], msg: 'Would you like to learn about our projects and demos?' },
    { match: ['client', 'valued'], msg: 'We work with clients in Pakistan and internationally!' },
    { match: ['founder', 'ceo', 'about'], msg: 'Learn about Stacklivo Solution and Founder Fahad Muneer!' }
  ];

  // Idle Messages (change every 6s when the mouse is not over a specific button)
  const idleMessages = [
    'Hi! How can I help you today?',
    'Need a website or mobile app? Ask me!',
    'Would you like a free initial consultation? Click here!',
    'Have a question? Ask me anything!'
  ];

  let idleIndex = 0;
  let lastHoverTime = 0;

  // Detect hover across the whole website
  document.addEventListener('mouseover', (e) => {
    if (aiChatbot && aiChatbot.classList.contains('open')) return;

    const target = e.target.closest('a, button, .service-card, .team-card, .about-stat-card');
    if (!target || target.closest('#aiChatbot')) return;

    const text = (target.innerText || target.getAttribute('aria-label') || '').toLowerCase();

    for (const rule of contextRules) {
      if (rule.match.some((kw) => text.includes(kw))) {
        lastHoverTime = Date.now();
        updateSpeechBubble(rule.msg);
        return;
      }
    }
  });

  // Idle rotation
  setInterval(() => {
    if (aiChatbot && aiChatbot.classList.contains('open')) return;
    if (Date.now() - lastHoverTime < 6500) return;

    idleIndex = (idleIndex + 1) % idleMessages.length;
    updateSpeechBubble(idleMessages[idleIndex]);
  }, 6000);

  // Open / Close Chat
  const toggleChat = (forceState) => {
    const isOpen =
      typeof forceState === 'boolean'
        ? forceState
        : !aiChatbot.classList.contains('open');
    aiChatbot.classList.toggle('open', isOpen);
    if (isOpen) setTimeout(() => chatbotInput.focus(), 200);
  };

  if (chatbotToggle) chatbotToggle.addEventListener('click', () => toggleChat());
  if (chatbotClose) chatbotClose.addEventListener('click', () => toggleChat(false));

  const formatBotText = (text) => {
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  };

  const appendMessage = (text, sender = 'bot') => {
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-msg ${sender}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (sender === 'user') {
      bubble.textContent = text;
    } else {
      bubble.innerHTML = formatBotText(text);
    }

    msgDiv.appendChild(bubble);
    chatbotMessages.appendChild(msgDiv);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
  };

  const showTyping = () => {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'chat-msg bot';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
      <div class="msg-bubble">
        <div class="typing-dots"><span></span><span></span><span></span></div>
      </div>`;
    chatbotMessages.appendChild(typingDiv);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
  };

  const removeTyping = () => {
    const el = document.getElementById('typingIndicator');
    if (el) el.remove();
  };

  const handleUserMessage = async (text) => {
    const cleanText = text.trim();
    if (!cleanText || isWaitingForReply) return;

    isWaitingForReply = true;
    appendMessage(cleanText, 'user');
    chatbotInput.value = '';
    showTyping();

    try {
      const response = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: cleanText,
          history: chatHistory
        })
      });

      const data = await response.json();
      removeTyping();

      if (!response.ok) {
        appendMessage(data.error || 'Something went wrong. Please try again.', 'bot');
      } else {
        appendMessage(data.reply, 'bot');
        chatHistory.push({ role: 'user', text: cleanText });
        chatHistory.push({ role: 'model', text: data.reply });
      }
    } catch (error) {
      removeTyping();
      appendMessage(
        'Unable to connect to the server. Please contact us directly on WhatsApp (0327-7800839) or by email (fahadmuneer843@gmail.com).',
        'bot'
      );
    } finally {
      isWaitingForReply = false;
    }
  };

  if (chatbotForm) {
    chatbotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleUserMessage(chatbotInput.value);
    });
  }

  quickReplyBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      handleUserMessage(btn.dataset.msg);
    });
  });
  // 3D Robot Pupils — Mouse Tracking
  const roboPupils = document.querySelectorAll('.robo-pupil');
  if (roboPupils.length) {
    document.addEventListener('mousemove', (e) => {
      roboPupils.forEach((pupil) => {
        const rect = pupil.parentElement.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
        const mx = Math.cos(angle) * 2.8;
        const my = Math.sin(angle) * 2.8;
        pupil.style.transform = `translate(${mx}px, ${my}px)`;
      });
    });
  }
  

  /* =========================================================
     14. CUSTOMER REVIEWS SLIDER CONTROLS
  ========================================================= */
  const reviewsTrack = document.getElementById('reviewsTrack');
  const reviewPrev = document.getElementById('reviewPrev');
  const reviewNext = document.getElementById('reviewNext');

  if (reviewsTrack && reviewPrev && reviewNext) {
    const getScrollAmount = () => {
      const card = reviewsTrack.querySelector('.review-card');
      return card ? card.offsetWidth + 24 : 340;
    };

    reviewNext.addEventListener('click', () => {
      if (reviewsTrack.scrollLeft + reviewsTrack.clientWidth >= reviewsTrack.scrollWidth - 10) {
        reviewsTrack.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        reviewsTrack.scrollBy({ left: getScrollAmount(), behavior: 'smooth' });
      }
    });

    reviewPrev.addEventListener('click', () => {
      if (reviewsTrack.scrollLeft <= 10) {
        reviewsTrack.scrollTo({ left: reviewsTrack.scrollWidth, behavior: 'smooth' });
      } else {
        reviewsTrack.scrollBy({ left: -getScrollAmount(), behavior: 'smooth' });
      }
    });
  }
  /* =========================================================
     14. CUSTOMER REVIEWS — SEAMLESS INFINITE MARQUEE
  ========================================================= */
  
  if (reviewsTrack) {
    reviewsTrack.innerHTML += reviewsTrack.innerHTML;
  }
  




  /* =========================================================
   15. CONTACT FORM — BACKEND INTEGRATION
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const contactForm = document.getElementById('contactForm');
  const contactSubmitBtn = document.getElementById('contactSubmitBtn');
  const contactStatus = document.getElementById('contactStatus');

  if (!contactForm) return;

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

    if (contactSubmitBtn) {
      contactSubmitBtn.disabled = true;
      const btnText = contactSubmitBtn.querySelector('span');
      if (btnText) btnText.textContent = 'Sending...';
    }

    const payload = {
      name: document.getElementById('cName').value.trim(),
      phone: document.getElementById('cPhone').value.trim(),
      email: document.getElementById('cEmail').value.trim(),
      service: document.getElementById('cService').value,
      message: document.getElementById('cMessage').value.trim(),
      consent: document.getElementById('cConsent').checked,
      company_website: (document.querySelector('#contactForm .hp-company-website') || {}).value || ''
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
          contactStatus.textContent = data.error || 'Sorry, there is a technical issue. Our team will resolve it soon. Thank you.';
          contactStatus.classList.add('error');
        }
      } else {
        if (contactStatus) {
          contactStatus.textContent = data.message || 'Thank you! your meassage recived our team contack you soon.';
          contactStatus.classList.add('success');
        }
        contactForm.reset();
      }
    } catch (err) {
      console.error('Contact Form Error:', err);
      if (contactStatus) {
        contactStatus.textContent = 'Unable to connect to the server. Please contact us directly on WhatsApp (0327-7800839).';
        contactStatus.classList.add('error');
      }
    } finally {
      if (contactSubmitBtn) {
        contactSubmitBtn.disabled = false;
        const btnText = contactSubmitBtn.querySelector('span');
        if (btnText) btnText.textContent = 'Send Project Inquiry';
      }
    }
  });
});

/* =========================================================
   15. CONTACT FORM — BACKEND INTEGRATION
========================================================= */
function initContactForm() {
  const contactForm = document.getElementById('contactForm');
  const contactSubmitBtn = document.getElementById('contactSubmitBtn');
  const contactStatus = document.getElementById('contactStatus');

  // Stop if the contact form is not on the page
  if (!contactForm || contactForm.dataset.bound === 'true') return;
  contactForm.dataset.bound = 'true';

  const btnLabel = contactSubmitBtn ? contactSubmitBtn.querySelector('.btn-label') : null;

  // Set the API URL for both a local file and the localhost server
  const CONTACT_API_URL =
    window.location.protocol === 'file:'
      ? 'http://localhost:5000/api/contact'
      : '/api/contact';

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault(); // Prevents the page from reloading

    // Clear the previous status
    if (contactStatus) {
      contactStatus.textContent = '';
      contactStatus.className = 'form-status';
    }

    // Disable the button and show the loading state
    if (contactSubmitBtn) contactSubmitBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Sending...';

    const payload = {
      name: document.getElementById('cName').value.trim(),
      phone: document.getElementById('cPhone').value.trim(),
      email: document.getElementById('cEmail').value.trim(),
      service: document.getElementById('cService').value,
      message: document.getElementById('cMessage').value.trim(),
      consent: document.getElementById('cConsent').checked,
      company_website: (document.querySelector('#contactForm .hp-company-website') || {}).value || ''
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
              : 'Unable to submit your inquiry. Please check all fields and try again.';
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
          'Connection failed. Please reach out directly via WhatsApp (+92 327 7800839) or email.';
        contactStatus.classList.add('error');
      }
    } finally {
      // Return the button to its normal state
      if (contactSubmitBtn) contactSubmitBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Send Inquiry';
    }
  });
}

// Run safely according to the page load state
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContactForm);
} else {
  initContactForm();
}


// Footer newsletter subscribe lives in footer.js (one handler on every page).


/* =========================================================
   TEAM + CLIENT REVIEWS — ADMIN-MANAGED CONTENT
   Static cards in index.html are the fallback. When active
   admin team members / reviews exist, they replace them.
   Built with textContent only (no innerHTML from data).
========================================================= */
(function loadAdminTeamAndReviews() {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const safeImg = (src, alt) => {
    const img = el('img');
    img.src = src; img.alt = alt || ''; img.loading = 'lazy'; img.decoding = 'async';
    img.onerror = () => { img.remove(); };
    return img;
  };

  const teamGrid = document.getElementById('teamGrid');
  if (teamGrid) {
    fetch('/api/team').then((r) => r.json()).then((d) => {
      const team = (d && d.team) || [];
      if (!team.length) return; // keep static fallback cards
      const seenMembers = new Set(); const seenPhotos = new Set();
      const uniqueTeam = team.filter((m) => {
        const memberKey = `${String(m.name || '').trim().toLowerCase()}|${String(m.role || '').trim().toLowerCase()}`;
        const photoKey = String(m.photo || '').trim().toLowerCase();
        if (!memberKey.replace('|', '') || seenMembers.has(memberKey)) return false;
        if (photoKey && seenPhotos.has(photoKey)) m = { ...m, photo: '' };
        seenMembers.add(memberKey); if (photoKey) seenPhotos.add(photoKey);
        return true;
      });
      teamGrid.replaceChildren(...uniqueTeam.slice(0, 4).map((m) => {
        const card = el('div', 'team-card');
        const wrap = el('div', 'team-photo-wrap');
        const initials = String(m.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
        const avatar = el('div', 'team-initials', initials);
        avatar.setAttribute('aria-label', m.name || 'Team member');
        if (m.photo && (!/(?:founder\.jpg|member[1-4]\.jpg)(?:\?.*)?$/i.test(m.photo) || /^fahad muneer$/i.test(String(m.name || '').trim()))) {
          const img = safeImg(m.photo, m.name);
          img.onerror = () => img.replaceWith(avatar);
          wrap.appendChild(img);
        } else wrap.appendChild(avatar);
        const info = el('div', 'team-info');
        info.appendChild(el('h3', 'team-name', m.name));
        if (m.role) info.appendChild(el('span', 'team-dept', m.role));
        if (m.bio) info.appendChild(el('p', 'team-bio', m.bio));
        if (m.link) {
          const a = el('a', 'team-link', 'View profile');
          a.href = m.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
          info.appendChild(a);
        }
        card.append(wrap, info);
        return card;
      }));
    }).catch(() => { /* static fallback stays */ });
  }

  const reviewsTrack = document.getElementById('reviewsTrack');
  if (reviewsTrack) {
    fetch('/api/reviews').then((r) => r.json()).then((d) => {
      const reviews = (d && d.reviews) || [];
      if (!reviews.length) return; // keep static fallback cards
      const cardOf = (r) => {
        const rating = Math.min(5, Math.max(1, Number(r.rating) || 5));
        const full = Math.round(rating);
        const card = el('article', 'review-card');
        const top = el('div', 'review-top');
        top.append(el('span', 'review-stars', '★'.repeat(full) + '☆'.repeat(5 - full)),
                   el('span', 'review-rating', rating.toFixed(1)));
        const author = el('div', 'review-author');
        if (r.photo) {
          const av = el('div', 'author-avatar author-photo');
          av.appendChild(safeImg(r.photo, r.name));
          author.appendChild(av);
        } else {
          const initials = r.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
          author.appendChild(el('div', 'author-avatar', initials));
        }
        const who = el('div');
        who.appendChild(el('h4', '', r.name));
        const sub = [r.company, r.city].filter(Boolean).join(', ');
        if (sub) who.appendChild(el('span', '', sub));
        if (r.project_link) {
          const a = el('a', 'review-project-link', 'View project');
          a.href = r.project_link; a.target = '_blank'; a.rel = 'noopener noreferrer';
          who.appendChild(a);
        }
        author.appendChild(who);
        card.append(top, el('p', 'review-text', '"' + r.text + '"'), author);
        return card;
      };
      const cards = reviews.slice(0, 6).map(cardOf);
      // Duplicate once for the seamless marquee loop.
      const copies = reviews.slice(0, 6).map((r) => { const c = cardOf(r); c.setAttribute('aria-hidden', 'true'); return c; });
      reviewsTrack.replaceChildren(...cards, ...copies);
    }).catch(() => { /* static fallback stays */ });
  }
})();
