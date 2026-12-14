
const chatArea = document.getElementById("chatArea");
const messagesContainer = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const form = document.getElementById("chatForm");
const input = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");

const newChatButton = document.getElementById("newChat");
const menuButton = document.getElementById("menuButton");
const closeSidebar = document.getElementById("closeSidebar");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");

let conversation = [];
let busy = false;

function addMessage(role, content) {
  const row = document.createElement("div");
  row.className = `message ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "N";

    const text = document.createElement("div");
    text.className = "message-content";
    text.textContent = content;

    row.append(avatar, text);
  } else {
    const text = document.createElement("div");
    text.className = "message-content";
    text.textContent = content;

    row.append(text);
  }

  messagesContainer.appendChild(row);
  chatArea.scrollTop = chatArea.scrollHeight;

  return row;
}

function setBusy(value) {
  busy = value;
  sendButton.disabled = value;
  sendButton.textContent = value ? "…" : "↑";
}

async function sendMessage(message) {
  if (busy || !message.trim()) return;

  if (
    !NEXA_API_URL ||
    NEXA_API_URL.includes("PASTE_YOUR")
  ) {
    addMessage(
      "assistant",
      "NEXA is not connected yet! Please finish setting up the AI backend."
    );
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

  chatArea.scrollTop = chatArea.scrollHeight;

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
      throw new Error(data.error || "The AI service returned an error.");
    }

    const answer = data.reply || "I couldn't generate a response.";

    conversation.push({
      role: "assistant",
      content: answer
    });

    if (conversation.length > 20) {
      conversation = conversation.slice(-20);
    }

    typing.remove();
    addMessage("assistant", answer);

  } catch (error) {
    typing.remove();

    conversation.pop();

    addMessage(
      "assistant",
      "I couldn't connect to the AI service. Please try again in a moment.\n\nDetails: " +
      error.message
    );
  } finally {
    setBusy(false);
    input.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const message = input.value.trim();

  if (message) {
    sendMessage(message);
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 150) + "px";
});

input.addEventListener("keydown", (event) => {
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

newChatButton.addEventListener("click", () => {
  conversation = [];
  messagesContainer.innerHTML = "";
  welcome.style.display = "block";
  input.value = "";
  input.focus();
  closeMenu();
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
