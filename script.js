const DEFAULT_STORAGE_KEY = 'chat_global';
let currentStorageKey = DEFAULT_STORAGE_KEY;

// --- N8N API CONFIGURATION (LIVE) ---
const N8N_URLS = {
  judge: "https://kevin0167.app.n8n.cloud/webhook/contribution-analysis",
  tracking: "https://kevin0167.app.n8n.cloud/webhook/task-tracking",
  assign: "https://kevin0167.app.n8n.cloud/webhook-test/task-assignment" // Note: Uses webhook-test per your example
};

// --- REAL FETCH FUNCTION ---
async function callN8N(url, payload) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("N8N Webhook Error:", error);
    return null;
  }
}

// --- DOM ELEMENTS ---
const messagesEl = document.getElementById('messages');
const inputEl = document.getElementById('chatInput');

// --- CHAT UI LOGIC ---
const formatTime = (date) => {
  const h = date.getHours();
  const m = date.getMinutes();
  const pad = (v) => String(v).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${pad(m)} ${ampm}`;
};

const createMessageElement = ({ sender, text, ts, type }) => {
  const message = document.createElement('div');
  message.className = `message message--${type}`;

  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.innerHTML = `<span>${sender}</span><span>${formatTime(new Date(ts))}</span>`;

  const content = document.createElement('div');
  content.className = 'content';
  content.textContent = text;

  message.appendChild(meta);
  message.appendChild(content);

  return message;
};

const renderMessages = (messages) => {
  messagesEl.innerHTML = '';
  messages.forEach((msg) => messagesEl.appendChild(createMessageElement(msg)));
  messagesEl.scrollTop = messagesEl.scrollHeight;
};

const loadMessages = () => {
  const raw = localStorage.getItem(currentStorageKey);
  return raw ? JSON.parse(raw) : [];
};

const saveMessages = (messages) => {
  localStorage.setItem(currentStorageKey, JSON.stringify(messages));
};

const setChatKey = (key) => {
  currentStorageKey = key || DEFAULT_STORAGE_KEY;
  renderMessages(loadMessages());
};

window.setChatKey = setChatKey;

const addMessage = (text, sender = 'You', type = 'me') => {
  const messages = loadMessages();
  messages.push({ sender, text, ts: Date.now(), type });
  saveMessages(messages);
  renderMessages(messages);
};

// const addBotReply = (text) => {
//   const messages = loadMessages();
//   messages.push({ sender: 'AI Assistant', text, ts: Date.now(), type: 'bot' });
//   saveMessages(messages);
//   renderMessages(messages);
// };

// --- DATA HARVESTING ---
function getActiveTeamName() {
  const activeIcon = document.querySelector('.team-icon.active');
  return activeIcon ? activeIcon.dataset.team : 'alpha';
}

function harvestTeamData() {
  const teamKey = getActiveTeamName();
  const team = window.teams?.[teamKey] || {};

  const chatData = {
    global: JSON.parse(localStorage.getItem(`${teamKey}_global`) || '[]'),
  };

  (team.members || []).forEach((m) => {
    const key = `${teamKey}_${m.id}`;
    chatData[m.id] = JSON.parse(localStorage.getItem(key) || '[]');
  });

  return {
    projectName: team.name || teamKey,
    teamStructure: team.members || [],
    existingTasks: team.tasks || [],
    allMessages: chatData,
  };
}

// --- MESSAGE SENDING & TRACKING WEBHOOK ---
const handleSend = async () => {
  const text = inputEl.value.trim();
  if (!text) return;

  // 1. Show user message instantly
  addMessage(text, 'You', 'me');
  inputEl.value = '';

  // 2. Send to N8N Task Tracking webhook
  const trackingResponse = await callN8N(N8N_URLS.tracking, { message: text });
  
  // if (trackingResponse) {
  //     // If n8n returns a specific string response, print it. Otherwise print the JSON.
  //     const replyText = trackingResponse.reply || trackingResponse.message || JSON.stringify(trackingResponse, null, 2);
  //     addBotReply();
  // }
};

inputEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleSend();
  }
});

// Initialize Chat
setChatKey(DEFAULT_STORAGE_KEY);
if (loadMessages().length === 0) {
  addBotReply('Welcome! Type a message to update task tracking, or use the AI buttons on the left.');
}

// --- AI PLANNER (ASSIGNMENTS) WEBHOOK ---
document.getElementById('btn-planner')?.addEventListener('click', async () => {
  addBotReply("🤖 Generating smart assignments based on team skills and tasks...");
  
  const teamData = harvestTeamData();
  
  const payload = {
    members: JSON.stringify(teamData.teamStructure),
    tasks: JSON.stringify(teamData.existingTasks)
  };

  const result = await callN8N(N8N_URLS.assign, payload);

  if (result) {
    // Attempt to format gracefully based on n8n return data
    const formattedResult = result.assignments || result.text || JSON.stringify(result, null, 2);
    addBotReply(`**Smart Assignments Generated:**\n\n${formattedResult}`);
  } else {
    addBotReply("⚠️ AI Assigner failed. Is the n8n 'webhook-test' active?");
  }
});

// --- AI JUDGE (CONTRIBUTION) WEBHOOK ---
document.getElementById('btn-judge')?.addEventListener('click', async () => {
  addBotReply("📊 Analyzing team contributions from chat history...");

  const teamData = harvestTeamData();
  
  // Condensing chat history into a string log so the LLM can read it easily
  const allChatLog = Object.entries(teamData.allMessages).map(([channel, msgs]) => {
      return msgs.map(m => `${m.sender}: ${m.text}`).join('\n');
  }).join('\n---\n');

  const payload = {
    message: allChatLog || "No chat data yet."
  };

  const result = await callN8N(N8N_URLS.judge, payload);

  if (result) {
    const formattedResult = result.analysis || result.text || JSON.stringify(result, null, 2);
    addBotReply(`**Contribution Analysis:**\n\n${formattedResult}`);
  } else {
    addBotReply("⚠️ AI Judge failed to connect. Ensure your webhook is active.");
  }
});

