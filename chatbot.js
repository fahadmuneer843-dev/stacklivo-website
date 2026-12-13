/* Stacklivo Navbar + AI Chatbot — the same home page code (taken from script.js) */
document.addEventListener('DOMContentLoaded', () => {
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