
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

let conversation = [];
let busy = false;

const TYPING_SPEED = 18;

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

function setBusy(value) {
  busy = value;
  sendButton.disabled = value;
  sendButton.textContent = value ? "…" : "↑";
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function typeMessage(content) {
  const row = document.createElement("div");
  row.className = "message assistant";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "N";

  const text = document.createElement("div");
  text.className = "message-content";

  const cursor = document.createElement("span");
  cursor.className = "typing-cursor";
  cursor.textContent = "▋";

  row.append(avatar, text);
  text.appendChild(cursor);
  messagesContainer.appendChild(row);

  let displayed = "";
  let index = 0;

  while (index < content.length) {
    const chunk = content.slice(index, index + 2);
    displayed += chunk;
    index += 2;

    text.textContent = displayed;
    text.appendChild(cursor);

    scrollToBottom();

    const delay = /[.!?]/.test(chunk)
      ? TYPING_SPEED * 9
      : /[,;:]/.test(chunk)
        ? TYPING_SPEED * 5
        : TYPING_SPEED;

    await sleep(delay);
  }

  cursor.remove();
  scrollToBottom();

  return row;
}

async function sendMessage(message) {
  if (busy || !message.trim()) return;

  if (!NEXA_API_URL.startsWith("https://")) {
    addMessage("assistant", "NEXA's backend URL is not configured.");
    return;
  }

  welcome.style.display = "none";

  addMessage("user", message);

  conversation.push({
    role: "user",
    content: message
  });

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

    conversation = conversation.slice(-20);

    typing.remove();

    await typeMessage(data.reply);

  } catch (error) {
    conversation.pop();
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

  conversation = [];
  messagesContainer.innerHTML = "";
  welcome.style.display = "block";
  input.value = "";
  input.focus();

  closeMenu();
});
