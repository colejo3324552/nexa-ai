
const chatArea = document.getElementById("chatArea");
const messagesContainer = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const form = document.getElementById("chatForm");
const input = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");

const sidebar = document.getElementById("sidebar");
const newChatButton = document.getElementById("newChat");
const menuButton = document.getElementById("menuButton");
const closeSidebar = document.getElementById("closeSidebar");
const overlay = document.getElementById("overlay");
const chatHistory = document.getElementById("chatHistory");

const STORAGE_KEY = "nexa_chat_history";
const CURRENT_CHAT_KEY = "nexa_current_chat";

let conversation = [];
let chats = [];
let currentChatId = null;
let busy = false;

const TYPING_SPEED = 25;
const CHARACTERS_PER_STEP = 1;
const MAX_CHATS = 100;

// --------------------------------
// STORAGE
// --------------------------------

function loadChats() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    chats = Array.isArray(parsed)
      ? parsed.filter(chat =>
          chat &&
          typeof chat.id === "string" &&
          typeof chat.title === "string" &&
          Array.isArray(chat.messages)
        )
      : [];
  } catch (error) {
    console.error("Could not load chat history:", error);
    chats = [];
  }
}

function saveChats() {
  try {
    chats.sort((a, b) => b.updatedAt - a.updatedAt);
    chats = chats.slice(0, MAX_CHATS);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));

    if (currentChatId) {
      localStorage.setItem(CURRENT_CHAT_KEY, currentChatId);
    } else {
      localStorage.removeItem(CURRENT_CHAT_KEY);
    }

    renderHistory();
  } catch (error) {
    console.error("Could not save chat history:", error);
  }
}

function createChat() {
  const chat = {
    id: createId(),
    title: "New chat",
    messages: [],
    updatedAt: Date.now()
  };

  chats.unshift(chat);
  currentChatId = chat.id;
  conversation = [];

  saveChats();
  return chat;
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function updateCurrentChat() {
  const chat = getCurrentChat();

  if (!chat) return;

  chat.messages = conversation.map(message => ({
    role: message.role,
    content: message.content
  }));

  const firstUserMessage = conversation.find(
    message => message.role === "user"
  );

  if (firstUserMessage && chat.title === "New chat") {
    chat.title = firstUserMessage.content
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 36);

    if (firstUserMessage.content.length > 36) {
      chat.title += "...";
    }
  }

  chat.updatedAt = Date.now();
  saveChats();
}

// --------------------------------
// CHAT HISTORY DISPLAY
// --------------------------------

function renderHistory() {
  chatHistory.innerHTML = "";

  if (chats.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Your conversations will appear here.";
    chatHistory.appendChild(empty);
    return;
  }

  const sortedChats = [...chats].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );

  sortedChats.forEach(chat => {
    const item = document.createElement("div");
    item.className = "history-item";

    if (chat.id === currentChatId) {
      item.classList.add("active");
    }

    const openButton = document.createElement("button");
    openButton.className = "history-open";
    openButton.textContent = chat.title;
    openButton.title = chat.title;
    openButton.dataset.action = "open";
    openButton.dataset.id = chat.id;

    const actions = document.createElement("div");
    actions.className = "history-actions";

    const renameButton = document.createElement("button");
    renameButton.className = "history-action";
    renameButton.textContent = "✎";
    renameButton.title = "Rename chat";
    renameButton.dataset.action = "rename";
    renameButton.dataset.id = chat.id;

    const deleteButton = document.createElement("button");
    deleteButton.className = "history-action delete";
    deleteButton.textContent = "×";
    deleteButton.title = "Delete chat";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = chat.id;

    actions.append(renameButton, deleteButton);
    item.append(openButton, actions);
    chatHistory.appendChild(item);
  });
}

function openChat(id) {
  if (busy) return;

  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  currentChatId = chat.id;

  conversation = chat.messages.map(message => ({
    role: message.role,
    content: message.content
  }));

  renderMessages();
  saveChats();
  closeMenu();
  input.focus();
}

function renameChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  const newTitle = prompt("Enter a new chat name:", chat.title);

  if (newTitle === null) return;

  const trimmed = newTitle.trim();

  if (!trimmed) {
    alert("The chat name cannot be empty.");
    return;
  }

  chat.title = trimmed.slice(0, 60);
  chat.updatedAt = Date.now();

  saveChats();
}

function deleteChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  const confirmed = confirm(`Delete "${chat.title}"?`);

  if (!confirmed) return;

  chats = chats.filter(item => item.id !== id);

  if (currentChatId === id) {
    currentChatId = null;
    conversation = [];

    if (chats.length > 0) {
      const nextChat = [...chats].sort(
        (a, b) => b.updatedAt - a.updatedAt
      )[0];

      currentChatId = nextChat.id;
      conversation = nextChat.messages.map(message => ({
        role: message.role,
        content: message.content
      }));

      renderMessages();
    } else {
      renderMessages();
    }
  }

  saveChats();
}

chatHistory.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  if (action === "open") {
    openChat(id);
  } else if (action === "rename") {
    renameChat(id);
  } else if (action === "delete") {
    deleteChat(id);
  }
});

// --------------------------------
// DISPLAY MESSAGES
// --------------------------------

function scrollToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function addMessage(role, content) {
  const row = document.createElement("div");
  row.className = `message ${role}`;

  const text = document.createElement("div");
  text.className = "message-content";
  text.textContent = content;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "N";
    row.append(avatar, text);
  } else {
    row.append(text);
  }

  messagesContainer.appendChild(row);
  scrollToBottom();

  return row;
}

function renderMessages() {
  messagesContainer.innerHTML = "";

  if (conversation.length === 0) {
    welcome.style.display = "block";
    return;
  }

  welcome.style.display = "none";

  conversation.forEach(message => {
    addMessage(message.role, message.content);
  });

  scrollToBottom();
}

function setBusy(value) {
  busy = value;
  sendButton.disabled = value;
  sendButton.textContent = value ? "…" : "↑";
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// --------------------------------
// TYPING ANIMATION
// --------------------------------

async function typeMessage(content) {
  const row = document.createElement("div");
  row.className = "message assistant";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "N";

  const text = document.createElement("div");
  text.className = "message-content";

  const output = document.createElement("span");
  const cursor = document.createElement("span");

  cursor.className = "typing-cursor";
  cursor.textContent = "▋";

  text.append(output, cursor);
  row.append(avatar, text);
  messagesContainer.appendChild(row);

  let displayed = "";

  for (let i = 0; i < content.length; i += CHARACTERS_PER_STEP) {
    displayed += content.slice(i, i + CHARACTERS_PER_STEP);
    output.textContent = displayed;

    scrollToBottom();

    const character = content[i];

    let delay = TYPING_SPEED;

    if (/[.!?]/.test(character)) {
      delay = 250;
    } else if (/[,;:]/.test(character)) {
      delay = 140;
    } else if (character === "\n") {
      delay = 180;
    }

    await sleep(delay);
  }

  cursor.remove();
  scrollToBottom();

  return row;
}

// --------------------------------
// SEND MESSAGE
// --------------------------------

async function sendMessage(message) {
  if (busy || !message.trim()) return;

  if (
    typeof NEXA_API_URL !== "string" ||
    !NEXA_API_URL.startsWith("https://")
  ) {
    addMessage("assistant", "NEXA's backend URL is not configured.");
    return;
  }

  if (!currentChatId) {
    createChat();
  }

  welcome.style.display = "none";
  addMessage("user", message);

  conversation.push({
    role: "user",
    content: message
  });

  updateCurrentChat();

  input.value = "";
  input.style.height = "auto";

  setBusy(true);

  const typing = document.createElement("div");
  typing.className = "typing";
  typing.textContent = "NEXA is thinking...";
  messagesContainer.appendChild(typing);

  scrollToBottom();

  try {
    const response = await fetch(NEXA_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: conversation
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.details || data.error || `Server error: ${response.status}`
      );
    }

    if (typeof data.reply !== "string" || !data.reply.trim()) {
      throw new Error("The AI returned an empty response.");
    }

    conversation.push({
      role: "assistant",
      content: data.reply
    });

    updateCurrentChat();

    typing.remove();

    await typeMessage(data.reply);

  } catch (error) {
    typing.remove();

    addMessage(
      "assistant",
      "I couldn't connect to my AI service. Please try again.\n\n" +
      error.message
    );

  } finally {
    setBusy(false);
    input.focus();
  }
}

// --------------------------------
// INPUT CONTROLS
// --------------------------------

form.addEventListener("submit", event => {
  event.preventDefault();

  const message = input.value.trim();

  if (message) {
    sendMessage(message);
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height =
    Math.min(input.scrollHeight, 150) + "px";
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    sendMessage(button.dataset.prompt);
  });
});

// --------------------------------
// SIDEBAR CONTROLS
// --------------------------------

function closeMenu() {
  sidebar.classList.remove("open");
  overlay.classList.remove("show");
}

menuButton.addEventListener("click", () => {
  sidebar.classList.add("open");
  overlay.classList.add("show");
});

closeSidebar.addEventListener("click", closeMenu);
overlay.addEventListener("click", closeMenu);

newChatButton.addEventListener("click", () => {
  if (busy) return;

  currentChatId = null;
  conversation = [];

  renderMessages();
  saveChats();

  input.value = "";
  input.style.height = "auto";
  input.focus();

  closeMenu();
});

// --------------------------------
// STARTUP
// --------------------------------

function initialize() {
  loadChats();
  renderHistory();

  let savedCurrentId = null;

  try {
    savedCurrentId = localStorage.getItem(CURRENT_CHAT_KEY);
  } catch (error) {
    console.error("Could not read current chat:", error);
  }

  const savedChat = chats.find(chat => chat.id === savedCurrentId);

  if (savedChat) {
    currentChatId = savedChat.id;

    conversation = savedChat.messages.map(message => ({
      role: message.role,
      content: message.content
    }));

    renderMessages();
    renderHistory();
  } else {
    currentChatId = null;
    conversation = [];
    renderMessages();
  }
}

initialize();
