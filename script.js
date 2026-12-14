
// ================================================
// NEXA AI - MAIN FRONTEND SCRIPT
// ================================================

// --------------------------------
// ELEMENTS
// --------------------------------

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

// --------------------------------
// SETTINGS
// --------------------------------

const STORAGE_KEY = "nexa_chat_history";
const CURRENT_CHAT_KEY = "nexa_current_chat";

const MAX_CHATS = 100;
const MAX_TITLE_LENGTH = 42;

// Faster typing animation
const TYPING_SPEED = 5;
const CHARACTERS_PER_STEP = 8;

// --------------------------------
// STATE
// --------------------------------

let conversation = [];
let chats = [];
let currentChatId = null;
let busy = false;

// --------------------------------
// STORAGE
// --------------------------------

function createId() {
    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return (
        Date.now().toString(36) +
        Math.random().toString(36).slice(2)
    );
}

function cleanStoredMessage(message) {
    if (
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string"
    ) {
        return null;
    }

    const clean = {
        role: message.role,
        content: message.content
    };

    if (
        message.role === "assistant" &&
        Array.isArray(message.sources)
    ) {
        clean.sources = message.sources
            .filter(source =>
                source &&
                typeof source.title === "string" &&
                typeof source.url === "string"
            )
            .map(source => ({
                title: source.title.slice(0, 200),
                url: source.url
            }))
            .filter(source => {
                try {
                    const url = new URL(source.url);
                    return ["http:", "https:"].includes(url.protocol);
                } catch {
                    return false;
                }
            });
    }

    return clean;
}

function loadChats() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : [];

        if (!Array.isArray(parsed)) {
            chats = [];
            return;
        }

        chats = parsed
            .filter(chat =>
                chat &&
                typeof chat.id === "string" &&
                typeof chat.title === "string" &&
                Array.isArray(chat.messages)
            )
            .map(chat => ({
                id: chat.id,
                title: chat.title.trim() || "New chat",
                messages: chat.messages
                    .map(cleanStoredMessage)
                    .filter(Boolean),
                updatedAt: Number(chat.updatedAt) || Date.now()
            }))
            .slice(0, MAX_CHATS);

    } catch (error) {
        console.error("Could not load chat history:", error);
        chats = [];
    }
}

function saveChats() {
    try {
        chats.sort(
            (a, b) => b.updatedAt - a.updatedAt
        );

        chats = chats.slice(0, MAX_CHATS);

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(chats)
        );

        if (currentChatId) {
            localStorage.setItem(
                CURRENT_CHAT_KEY,
                currentChatId
            );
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

function getCurrentChat() {
    return chats.find(chat => chat.id === currentChatId);
}

function updateCurrentChat() {
    const chat = getCurrentChat();

    if (!chat) return;

    chat.messages = conversation.map(message => ({
        ...message
    }));

    const firstUserMessage = conversation.find(
        message => message.role === "user"
    );

    if (firstUserMessage && chat.title === "New chat") {
        let title = firstUserMessage.content
            .replace(/\s+/g, " ")
            .trim();

        if (title.length > MAX_TITLE_LENGTH) {
            title = title.slice(0, MAX_TITLE_LENGTH).trim() + "...";
        }

        chat.title = title || "New chat";
    }

    chat.updatedAt = Date.now();

    saveChats();
}

// --------------------------------
// CHAT HISTORY
// --------------------------------

function renderHistory() {
    if (!chatHistory) return;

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

        openButton.type = "button";
        openButton.className = "history-open";
        openButton.textContent = chat.title || "New chat";
        openButton.title = chat.title || "New chat";
        openButton.dataset.action = "open";
        openButton.dataset.id = chat.id;

        const actions = document.createElement("div");

        actions.className = "history-actions";

        const renameButton = document.createElement("button");

        renameButton.type = "button";
        renameButton.className = "history-action";
        renameButton.textContent = "✎";
        renameButton.title = "Rename chat";
        renameButton.setAttribute("aria-label", "Rename chat");
        renameButton.dataset.action = "rename";
        renameButton.dataset.id = chat.id;

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "history-action delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete chat";
        deleteButton.setAttribute("aria-label", "Delete chat");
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

    conversation = chat.messages
        .map(cleanStoredMessage)
        .filter(Boolean);

    renderMessages();
    saveChats();
    closeMenu();

    if (input) input.focus();
}

function renameChat(id) {
    const chat = chats.find(item => item.id === id);

    if (!chat) return;

    const newTitle = prompt(
        "Enter a new chat name:",
        chat.title
    );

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

            conversation = nextChat.messages
                .map(cleanStoredMessage)
                .filter(Boolean);
        }

        renderMessages();
    }

    saveChats();
}

if (chatHistory) {
    chatHistory.addEventListener("click", event => {
        const button = event.target.closest(
            "button[data-action]"
        );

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
}

// --------------------------------
// MESSAGE DISPLAY
// --------------------------------

function scrollToBottom() {
    if (!chatArea) return;

    chatArea.scrollTop = chatArea.scrollHeight;
}

function createMessageRow(role) {
    const row = document.createElement("div");

    row.className = `message ${role}`;

    if (role === "assistant") {
        const avatar = document.createElement("div");

        avatar.className = "message-avatar";
        avatar.textContent = "N";

        row.appendChild(avatar);
    }

    return row;
}

function addSources(container, sources) {
    if (!Array.isArray(sources) || sources.length === 0) {
        return;
    }

    const validSources = sources.filter(source => {
        if (!source || typeof source.url !== "string") {
            return false;
        }

        try {
            const url = new URL(source.url);

            return ["http:", "https:"].includes(url.protocol);
        } catch {
            return false;
        }
    });

    if (validSources.length === 0) return;

    const wrapper = document.createElement("div");

    wrapper.className = "message-sources";

    const heading = document.createElement("div");

    heading.className = "sources-heading";
    heading.textContent = "Sources";

    wrapper.appendChild(heading);

    validSources.forEach(source => {
        const link = document.createElement("a");

        link.className = "source-link";
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || source.url;

        wrapper.appendChild(link);
    });

    container.appendChild(wrapper);
}

function addMessage(role, content, sources = []) {
    const row = createMessageRow(role);

    const text = document.createElement("div");

    text.className = "message-content";
    text.textContent = content;

    row.appendChild(text);

    if (role === "assistant") {
        addSources(row, sources);
    }

    messagesContainer.appendChild(row);

    scrollToBottom();

    return row;
}

function renderMessages() {
    if (!messagesContainer || !welcome) return;

    messagesContainer.innerHTML = "";

    if (conversation.length === 0) {
        welcome.style.display = "block";
        return;
    }

    welcome.style.display = "none";

    conversation.forEach(message => {
        addMessage(
            message.role,
            message.content,
            message.sources || []
        );
    });

    scrollToBottom();
}

// --------------------------------
// STATUS ANIMATION
// --------------------------------

function getStatusMessages(message) {
    const text = message.toLowerCase();

    const weatherIntent =
        /\b(weather|forecast|temperature|snowfall|snow|rain|precipitation|wind chill|wind speed)\b/i.test(text);

    const researchIntent =
        /\b(search|research|look up|find sources|latest|current news|today's news|recent news|what happened today|browse|websites|sources)\b/i.test(text);

    if (weatherIntent) {
        return [
            "Checking the forecast...",
            "Looking at weather data...",
            "Analyzing conditions...",
            "Checking upcoming weather...",
            "Putting the forecast together..."
        ];
    }

    if (researchIntent) {
        return [
            "Searching sites...",
            "Looking for useful sources...",
            "Researching...",
            "Checking information...",
            "Comparing sources...",
            "Putting research together..."
        ];
    }

    return [
        "Thinking...",
        "Working on it...",
        "Putting things together...",
        "Preparing an answer...",
        "Almost there..."
    ];
}

function startStatusAnimation(message) {
    const status = document.createElement("div");

    status.className = "typing";
    status.textContent = "NEXA is thinking...";

    messagesContainer.appendChild(status);

    const messages = getStatusMessages(message);

    let index = 0;

    status.textContent = messages[index];

    const timer = setInterval(() => {
        index = (index + 1) % messages.length;

        status.textContent = messages[index];

        scrollToBottom();
    }, 1250);

    scrollToBottom();

    return {
        element: status,

        stop() {
            clearInterval(timer);
            status.remove();
        }
    };
}

// --------------------------------
// FAST TYPING ANIMATION
// --------------------------------

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function typeMessage(content, sources = []) {
    const row = createMessageRow("assistant");

    const text = document.createElement("div");

    text.className = "message-content";

    const output = document.createElement("span");
    const cursor = document.createElement("span");

    cursor.className = "typing-cursor";
    cursor.textContent = "▋";

    text.append(output, cursor);
    row.appendChild(text);

    messagesContainer.appendChild(row);

    for (
        let i = 0;
        i < content.length;
        i += CHARACTERS_PER_STEP
    ) {
        const chunk = content.slice(
            i,
            i + CHARACTERS_PER_STEP
        );

        output.textContent += chunk;

        scrollToBottom();

        let delay = TYPING_SPEED;

        if (/[.!?]/.test(chunk)) {
            delay = 35;
        } else if (/[,;:]/.test(chunk)) {
            delay = 20;
        } else if (chunk.includes("\n")) {
            delay = 15;
        }

        await sleep(delay);
    }

    cursor.remove();

    addSources(row, sources);

    scrollToBottom();

    return row;
}

// --------------------------------
// API CONNECTION
// --------------------------------

function getApiUrl() {
    if (
        typeof NEXA_API_URL !== "string" ||
        !NEXA_API_URL.startsWith("https://")
    ) {
        return null;
    }

    return NEXA_API_URL;
}

async function sendMessage(message) {
    if (busy || !message.trim()) return;

    const apiUrl = getApiUrl();

    if (!apiUrl) {
        addMessage(
            "assistant",
            "NEXA's backend URL is not configured. Please check config.js."
        );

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

    const statusAnimation = startStatusAnimation(message);

    try {
        const response = await fetch(apiUrl, {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                messages: conversation.map(item => ({
                    role: item.role,
                    content: item.content
                }))
            })
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                "The server returned an invalid response."
            );
        }

        if (!response.ok) {
            throw new Error(
                data.details ||
                data.error ||
                `Server error: ${response.status}`
            );
        }

        if (
            typeof data.reply !== "string" ||
            !data.reply.trim()
        ) {
            throw new Error(
                "The AI returned an empty response."
            );
        }

        const sources = Array.isArray(data.sources)
            ? data.sources
            : [];

        conversation.push({
            role: "assistant",
            content: data.reply,
            sources
        });

        updateCurrentChat();

        statusAnimation.stop();

        await typeMessage(data.reply, sources);

    } catch (error) {
        console.error("NEXA request error:", error);

        statusAnimation.stop();

        addMessage(
            "assistant",
            "I couldn't complete that request.\n\n" +
            (error.message || "Please try again.")
        );

    } finally {
        setBusy(false);

        if (input) input.focus();
    }
}

// --------------------------------
// BUSY STATE
// --------------------------------

function setBusy(value) {
    busy = value;

    if (!sendButton) return;

    sendButton.disabled = value;
    sendButton.textContent = value ? "…" : "↑";
}

// --------------------------------
// INPUT
// --------------------------------

if (form) {
    form.addEventListener("submit", event => {
        event.preventDefault();

        const message = input.value.trim();

        if (message) {
            sendMessage(message);
        }
    });
}

if (input) {
    input.addEventListener("input", () => {
        input.style.height = "auto";

        input.style.height =
            Math.min(input.scrollHeight, 150) + "px";
    });

    input.addEventListener("keydown", event => {
        if (
            event.key === "Enter" &&
            !event.shiftKey
        ) {
            event.preventDefault();

            form.requestSubmit();
        }
    });
}

// --------------------------------
// SUGGESTIONS
// --------------------------------

document.querySelectorAll(".suggestion").forEach(button => {
    button.addEventListener("click", () => {
        const prompt = button.dataset.prompt;

        if (prompt) {
            sendMessage(prompt);
        }
    });
});

// --------------------------------
// SIDEBAR
// --------------------------------

function closeMenu() {
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("show");
}

if (menuButton) {
    menuButton.addEventListener("click", () => {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    });
}

if (closeSidebar) {
    closeSidebar.addEventListener("click", closeMenu);
}

if (overlay) {
    overlay.addEventListener("click", closeMenu);
}

// --------------------------------
// NEW CHAT
// --------------------------------

if (newChatButton) {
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
}

// --------------------------------
// STARTUP
// --------------------------------

function initialize() {
    loadChats();

    renderHistory();

    let savedCurrentId = null;

    try {
        savedCurrentId = localStorage.getItem(
            CURRENT_CHAT_KEY
        );
    } catch (error) {
        console.error(
            "Could not read current chat:",
            error
        );
    }

    const savedChat = chats.find(
        chat => chat.id === savedCurrentId
    );

    if (savedChat) {
        currentChatId = savedChat.id;

        conversation = savedChat.messages
            .map(cleanStoredMessage)
            .filter(Boolean);

        renderMessages();
        renderHistory();

    } else {
        currentChatId = null;
        conversation = [];

        renderMessages();
    }
}

initialize();
