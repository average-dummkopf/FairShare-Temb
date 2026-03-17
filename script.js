const DEFAULT_STORAGE_KEY = 'chat_global';
let currentStorageKey = DEFAULT_STORAGE_KEY;

const messagesEl = document.getElementById('messages');
const inputEl = document.getElementById('chatInput');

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
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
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
  const message = {
    sender,
    text,
    ts: Date.now(),
    type,
  };
  messages.push(message);
  saveMessages(messages);
  renderMessages(messages);
};

const addBotReply = (text) => {
  const messages = loadMessages();
  const message = {
    sender: 'Bot',
    text,
    ts: Date.now(),
    type: 'bot',
  };
  messages.push(message);
  saveMessages(messages);
  renderMessages(messages);
};

const handleSend = () => {
  const text = inputEl.value.trim();
  if (!text) return;
  addMessage(text, 'You', 'me');
  inputEl.value = '';

  setTimeout(() => {
    addBotReply('Hey! This is a bot response to show the chat is working.');
  }, 450);
};

inputEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleSend();
  }
});

// Initialize
setChatKey(DEFAULT_STORAGE_KEY);

// If no messages exist, add a dummy bot message.
if (loadMessages().length === 0) {
  addBotReply('Welcome! Type a message and press Enter to chat.');
}
