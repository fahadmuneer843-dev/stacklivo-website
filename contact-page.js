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
      phone: 'Not Provided',
      service: document.getElementById('cpSubject').value.trim(),
      message: document.getElementById('cpMessage').value.trim(),
      consent: true,
      company_website: (document.querySelector('#contactPageForm .hp-company-website') || {}).value || ''
    };

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        if (statusEl) {
          statusEl.textContent =
            res.status === 429
              ? 'Too many requests. Please wait a few minutes and try again.'
              : 'Unable to send your message. Please check all fields.';
          statusEl.classList.add('error');
        }
      } else {
        if (statusEl) {
          statusEl.textContent =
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



/* =========================================================
   STACKLIVO 3D PATROLLING AI AGENT & REAL CHATBOT (FIXED)
========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const aiChatbot = document.getElementById('aiChatbot');
  const chatbotToggle = document.getElementById('chatbotToggle');
  const chatbotClose = document.getElementById('chatbotClose');
  const chatbotForm = document.getElementById('chatbotForm');
  const chatbotInput = document.getElementById('chatbotInput');
  const chatbotMessages = document.getElementById('chatbotMessages');
  const quickReplyBtns = document.querySelectorAll('#quickReplies button');
  const aiSpeechBubble = document.getElementById('aiSpeechBubble');
  const aiSpeechText = document.getElementById('aiSpeechText');

  if (!aiChatbot) return;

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
    { match: ['web development', 'website'], msg: 'Need a modern website? I can help with Web Development!' },
    { match: ['mobile app', 'flutter', 'android'], msg: 'Looking for a Mobile App? Ask me about Flutter & Android!' },
    { match: ['ai solution', 'ai &', 'machine learning', 'automation'], msg: 'Interested in AI Chatbots or Automation? Let’s talk!' },
    { match: ['ui/ux', 'design'], msg: 'Need clean UI/UX design? Ask me for details!' },
    { match: ['saas', 'erp', 'software', 'product'], msg: 'Building custom SaaS or business software? I can help!' },
    { match: ['quote', 'contact', 'let’s talk', 'send message'], msg: 'Want a free consultation & custom quote? Click to chat!' },
    { match: ['services'], msg: 'We build Web, Mobile, AI & Custom Software. Ask me more!' },
    { match: ['portfolio', 'projects'], msg: 'Want to explore our recent projects and case studies?' },
    { match: ['about', 'founder', 'ceo'], msg: 'Learn more about Stacklivo Solution & our team!' }
  ];

  // Idle Messages (change every 6 seconds)
  const idleMessages = [
    'Hi! How can I help you today?',
    'Need a Website or Mobile App? Ask me!',
    'Looking for a free project consultation? Click here!',
    'Have a question about pricing or timelines? Let’s chat!'
  ];

  let idleIndex = 0;
  let lastHoverTime = 0;

  document.addEventListener('mouseover', (e) => {
    if (aiChatbot.classList.contains('open')) return;

    const target = e.target.closest('a, button, .service-card, .team-card, .cp-mini-card');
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

  setInterval(() => {
    if (aiChatbot.classList.contains('open')) return;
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
    if (isOpen && chatbotInput) setTimeout(() => chatbotInput.focus(), 200);
  };

  if (chatbotToggle) chatbotToggle.addEventListener('click', () => toggleChat());
  if (chatbotClose) chatbotClose.addEventListener('click', () => toggleChat(false));

  const formatBotText = (text) => {
    const escaped = String(text || '')
      .replace(/&/g, '&')
      .replace(/</g, '<')
      .replace(/>/g, '>');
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
    if (chatbotInput) chatbotInput.value = '';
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
        'Unable to connect to the server. Please reach out via WhatsApp (+92 327 7800839) or email (fahadmuneer843@gmail.com).',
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

  // 3D SVG Robot Pupils — Mouse Tracking (Fixed selector: .svg-pupil)
  const svgPupils = document.querySelectorAll('.svg-pupil');
  if (svgPupils.length) {
    document.addEventListener('mousemove', (e) => {
      svgPupils.forEach((pupil) => {
        const rect = pupil.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
        const mx = Math.cos(angle) * 2.5;
        const my = Math.sin(angle) * 2.5;
        pupil.style.transform = `translate(${mx}px, ${my}px)`;
      });
    });
  }
});