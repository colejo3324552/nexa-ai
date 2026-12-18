
// ============================================================
// NEXA AI - LOCAL MEMORY SYSTEM V1
// File: memory.js
// ============================================================

(() => {
    "use strict";

    const MEMORY_KEY = "nexa_local_memories";
    const MAX_MEMORIES = 50;
    const MAX_MEMORY_LENGTH = 500;

    const API_HOST = "nexa-ai.coleyfenny.workers.dev";

    let memories = [];
    let modal = null;
    let memoryList = null;
    let memoryInput = null;
    let categoryInput = null;
    let editingId = null;

    // --------------------------------------------------------
    // STORAGE
    // --------------------------------------------------------

    function createMemoryId() {
        if (crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return Date.now().toString(36) +
            Math.random().toString(36).slice(2);
    }

    function loadMemories() {
        try {
            const saved = localStorage.getItem(MEMORY_KEY);
            const parsed = saved ? JSON.parse(saved) : [];

            if (!Array.isArray(parsed)) {
                memories = [];
                return;
            }

            memories = parsed
                .filter(item =>
                    item &&
                    typeof item.id === "string" &&
                    typeof item.text === "string"
                )
                .map(item => ({
                    id: item.id,
                    text: item.text.slice(0, MAX_MEMORY_LENGTH),
                    category:
                        typeof item.category === "string"
                            ? item.category.slice(0, 40)
                            : "General",
                    createdAt:
                        Number(item.createdAt) || Date.now(),
                    updatedAt:
                        Number(item.updatedAt) || Date.now()
                }))
                .slice(0, MAX_MEMORIES);

        } catch (error) {
            console.error("NEXA memory loading error:", error);
            memories = [];
        }
    }

    function saveMemories() {
        try {
            localStorage.setItem(
                MEMORY_KEY,
                JSON.stringify(memories)
            );

            renderMemoryList();
            updateMemoryCount();

            return true;

        } catch (error) {
            console.error("NEXA memory saving error:", error);
            alert(
                "NEXA couldn't save that memory. " +
                "Your browser storage may be full."
            );

            return false;
        }
    }

    // --------------------------------------------------------
    // STYLES
    // --------------------------------------------------------

    function injectStyles() {
        if (document.getElementById("nexaMemoryStyles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "nexaMemoryStyles";

        style.textContent = `
            .nexa-memory-button {
                display: flex;
                align-items: center;
                justify-content: flex-start;
                gap: 10px;
                width: 100%;
                padding: 11px 13px;
                margin: 8px 0;
                border: 1px solid var(--border-color, #333);
                border-radius: 10px;
                background: transparent;
                color: inherit;
                font: inherit;
                cursor: pointer;
                transition: background .18s, border-color .18s;
            }

            .nexa-memory-button:hover {
                background: rgba(128,128,128,.12);
                border-color: #888;
            }

            .nexa-memory-count {
                margin-left: auto;
                opacity: .65;
                font-size: 12px;
            }

            .nexa-memory-overlay {
                position: fixed;
                inset: 0;
                z-index: 10000;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 18px;
                background: rgba(0,0,0,.58);
                backdrop-filter: blur(5px);
            }

            .nexa-memory-overlay.open {
                display: flex;
            }

            .nexa-memory-modal {
                width: min(560px, 100%);
                max-height: 85vh;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border: 1px solid rgba(255,255,255,.12);
                border-radius: 17px;
                background: var(--panel-bg, #171717);
                color: var(--text-color, #f5f5f5);
                box-shadow: 0 20px 70px rgba(0,0,0,.4);
            }

            .nexa-memory-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 19px 21px;
                border-bottom: 1px solid rgba(128,128,128,.2);
            }

            .nexa-memory-heading {
                font-size: 19px;
                font-weight: 650;
            }

            .nexa-memory-close {
                width: 34px;
                height: 34px;
                border: 0;
                border-radius: 8px;
                background: transparent;
                color: inherit;
                font-size: 23px;
                cursor: pointer;
            }

            .nexa-memory-close:hover {
                background: rgba(128,128,128,.18);
            }

            .nexa-memory-description {
                padding: 13px 21px 5px;
                font-size: 13px;
                line-height: 1.5;
                opacity: .7;
            }

            .nexa-memory-form {
                display: grid;
                gap: 9px;
                padding: 15px 21px;
            }

            .nexa-memory-input,
            .nexa-memory-select {
                width: 100%;
                box-sizing: border-box;
                padding: 11px 12px;
                border: 1px solid rgba(128,128,128,.35);
                border-radius: 9px;
                outline: none;
                background: rgba(128,128,128,.08);
                color: inherit;
                font: inherit;
            }

            .nexa-memory-input:focus,
            .nexa-memory-select:focus {
                border-color: #888;
            }

            .nexa-memory-form-actions {
                display: flex;
                gap: 8px;
            }

            .nexa-memory-action {
                padding: 9px 13px;
                border: 1px solid rgba(128,128,128,.3);
                border-radius: 8px;
                background: rgba(128,128,128,.1);
                color: inherit;
                font: inherit;
                cursor: pointer;
            }

            .nexa-memory-action:hover {
                background: rgba(128,128,128,.22);
            }

            .nexa-memory-primary {
                background: var(--button-bg, #eee);
                color: var(--button-text, #111);
                border-color: transparent;
            }

            .nexa-memory-items {
                min-height: 100px;
                overflow-y: auto;
                padding: 8px 21px 20px;
            }

            .nexa-memory-item {
                padding: 13px;
                margin-bottom: 9px;
                border: 1px solid rgba(128,128,128,.2);
                border-radius: 11px;
                background: rgba(128,128,128,.055);
            }

            .nexa-memory-item-text {
                white-space: pre-wrap;
                overflow-wrap: anywhere;
                line-height: 1.5;
                font-size: 14px;
            }

            .nexa-memory-item-meta {
                margin-top: 8px;
                font-size: 11px;
                opacity: .6;
            }

            .nexa-memory-item-actions {
                display: flex;
                gap: 7px;
                margin-top: 10px;
            }

            .nexa-memory-delete {
                color: #ef7777;
            }

            .nexa-memory-empty {
                padding: 25px 8px;
                text-align: center;
                opacity: .6;
                font-size: 14px;
            }

            .nexa-memory-footer {
                padding: 12px 21px;
                border-top: 1px solid rgba(128,128,128,.2);
                font-size: 11px;
                line-height: 1.5;
                opacity: .6;
            }

            @media (max-width: 480px) {
                .nexa-memory-overlay {
                    padding: 9px;
                }

                .nexa-memory-modal {
                    max-height: 90vh;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // --------------------------------------------------------
    // MEMORY BUTTON
    // --------------------------------------------------------

    function createMemoryButton() {
        const sidebar = document.getElementById("sidebar");

        if (!sidebar) {
            console.warn("NEXA memory: sidebar not found.");
            return;
        }

        if (document.getElementById("nexaMemoryButton")) {
            return;
        }

        const button = document.createElement("button");

        button.id = "nexaMemoryButton";
        button.type = "button";
        button.className = "nexa-memory-button";

        const icon = document.createElement("span");
        icon.textContent = "✧";

        const label = document.createElement("span");
        label.textContent = "Memories";

        const count = document.createElement("span");
        count.id = "nexaMemoryCount";
        count.className = "nexa-memory-count";

        button.append(icon, label, count);

        button.addEventListener("click", openMemoryModal);

        // Place the button near the top of the sidebar.
        const history = document.getElementById("chatHistory");

        if (history && history.parentElement === sidebar) {
            sidebar.insertBefore(button, history);
        } else {
            sidebar.appendChild(button);
        }

        updateMemoryCount();
    }

    function updateMemoryCount() {
        const count = document.getElementById("nexaMemoryCount");

        if (count) {
            count.textContent = memories.length + "/" + MAX_MEMORIES;
        }
    }

    // --------------------------------------------------------
    // MODAL
    // --------------------------------------------------------

    function createModal() {
        if (modal) return;

        modal = document.createElement("div");
        modal.className = "nexa-memory-overlay";
        modal.id = "nexaMemoryOverlay";

        const panel = document.createElement("section");
        panel.className = "nexa-memory-modal";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
        panel.setAttribute("aria-label", "NEXA memories");

        const header = document.createElement("header");
        header.className = "nexa-memory-header";

        const heading = document.createElement("div");
        heading.className = "nexa-memory-heading";
        heading.textContent = "NEXA Memories";

        const close = document.createElement("button");
        close.type = "button";
        close.className = "nexa-memory-close";
        close.textContent = "×";
        close.setAttribute("aria-label", "Close memories");
        close.addEventListener("click", closeMemoryModal);

        header.append(heading, close);

        const description = document.createElement("div");
        description.className = "nexa-memory-description";
        description.textContent =
            "Save useful facts or preferences you'd like NEXA " +
            "to remember in future conversations.";

        const form = document.createElement("form");
        form.className = "nexa-memory-form";

        memoryInput = document.createElement("input");
        memoryInput.className = "nexa-memory-input";
        memoryInput.type = "text";
        memoryInput.maxLength = MAX_MEMORY_LENGTH;
        memoryInput.placeholder = "Write a memory...";
        memoryInput.required = true;

        categoryInput = document.createElement("select");
        categoryInput.className = "nexa-memory-select";

        [
            "General",
            "Preferences",
            "Projects",
            "Interests",
            "Goals",
            "Other"
        ].forEach(category => {
            const option = document.createElement("option");
            option.value = category;
            option.textContent = category;
            categoryInput.appendChild(option);
        });

        const actions = document.createElement("div");
        actions.className = "nexa-memory-form-actions";

        const saveButton = document.createElement("button");
        saveButton.type = "submit";
        saveButton.className =
            "nexa-memory-action nexa-memory-primary";
        saveButton.textContent = "Save memory";

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = "nexa-memory-action";
        cancelButton.textContent = "Cancel";
        cancelButton.style.display = "none";

        cancelButton.addEventListener("click", resetMemoryForm);

        actions.append(saveButton, cancelButton);
        form.append(memoryInput, categoryInput, actions);

        form.addEventListener("submit", event => {
            event.preventDefault();
            saveMemoryFromForm();
        });

        memoryList = document.createElement("div");
        memoryList.className = "nexa-memory-items";

        const footer = document.createElement("footer");
        footer.className = "nexa-memory-footer";
        footer.textContent =
            "Memories are stored locally in this browser. " +
            "They are included with your requests to NEXA so " +
            "it can use them when responding. Anyone with access " +
            "to this browser profile may be able to view them.";

        panel.append(
            header,
            description,
            form,
            memoryList,
            footer
        );

        modal.appendChild(panel);
        document.body.appendChild(modal);

        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeMemoryModal();
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && modal.classList.contains("open")) {
                closeMemoryModal();
            }
        });

        renderMemoryList();
    }

    function openMemoryModal() {
        createModal();
        renderMemoryList();

        modal.classList.add("open");

        setTimeout(() => {
            if (memoryInput) memoryInput.focus();
        }, 50);
    }

    function closeMemoryModal() {
        if (modal) {
            modal.classList.remove("open");
        }

        resetMemoryForm();
    }

    // --------------------------------------------------------
    // ADD / EDIT
    // --------------------------------------------------------

    function saveMemoryFromForm() {
        const text = memoryInput.value.trim();
        const category = categoryInput.value;

        if (!text) return;

        if (text.length > MAX_MEMORY_LENGTH) {
            alert("That memory is too long.");
            return;
        }

        if (editingId) {
            const memory = memories.find(
                item => item.id === editingId
            );

            if (!memory) return;

            memory.text = text;
            memory.category = category;
            memory.updatedAt = Date.now();

        } else {
            if (memories.length >= MAX_MEMORIES) {
                alert(
                    "You've reached the memory limit. " +
                    "Delete an old memory before adding another."
                );
                return;
            }

            memories.unshift({
                id: createMemoryId(),
                text,
                category,
                createdAt: Date.now(),
                updatedAt: Date.now()
            });
        }

        if (saveMemories()) {
            resetMemoryForm();
        }
    }

    function editMemory(id) {
        const memory = memories.find(item => item.id === id);

        if (!memory) return;

        editingId = id;
        memoryInput.value = memory.text;
        categoryInput.value = memory.category;

        const saveButton = modal.querySelector(
            ".nexa-memory-primary"
        );

        const cancelButton = modal.querySelector(
            ".nexa-memory-form-actions button[type='button']"
        );

        saveButton.textContent = "Update memory";
        cancelButton.style.display = "inline-block";

        memoryInput.focus();
    }

    function resetMemoryForm() {
        editingId = null;

        if (memoryInput) memoryInput.value = "";
        if (categoryInput) categoryInput.value = "General";

        if (modal) {
            const saveButton = modal.querySelector(
                ".nexa-memory-primary"
            );

            const cancelButton = modal.querySelector(
                ".nexa-memory-form-actions button[type='button']"
            );

            if (saveButton) saveButton.textContent = "Save memory";
            if (cancelButton) cancelButton.style.display = "none";
        }
    }

    // --------------------------------------------------------
    // DELETE
    // --------------------------------------------------------

    function deleteMemory(id) {
        const memory = memories.find(item => item.id === id);

        if (!memory) return;

        if (!confirm("Delete this memory?")) return;

        memories = memories.filter(item => item.id !== id);

        if (editingId === id) {
            resetMemoryForm();
        }

        saveMemories();
    }

    function clearAllMemories() {
        if (memories.length === 0) return;

        const confirmed = confirm(
            "Delete ALL saved NEXA memories? This cannot be undone."
        );

        if (!confirmed) return;

        memories = [];
        resetMemoryForm();
        saveMemories();
    }

    // --------------------------------------------------------
    // DISPLAY
    // --------------------------------------------------------

    function renderMemoryList() {
        if (!memoryList) return;

        memoryList.replaceChildren();

        if (memories.length === 0) {
            const empty = document.createElement("div");
            empty.className = "nexa-memory-empty";
            empty.textContent =
                "No memories saved yet. Add one above!";
            memoryList.appendChild(empty);
            return;
        }

        memories.forEach(memory => {
            const item = document.createElement("article");
            item.className = "nexa-memory-item";

            const text = document.createElement("div");
            text.className = "nexa-memory-item-text";
            text.textContent = memory.text;

            const meta = document.createElement("div");
            meta.className = "nexa-memory-item-meta";

            const date = new Date(memory.updatedAt);
            meta.textContent =
                memory.category + " · Updated " +
                date.toLocaleDateString();

            const actions = document.createElement("div");
            actions.className = "nexa-memory-item-actions";

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "nexa-memory-action";
            edit.textContent = "Edit";
            edit.addEventListener("click", () => {
                editMemory(memory.id);
            });

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className =
                "nexa-memory-action nexa-memory-delete";
            remove.textContent = "Delete";
            remove.addEventListener("click", () => {
                deleteMemory(memory.id);
            });

            actions.append(edit, remove);
            item.append(text, meta, actions);
            memoryList.appendChild(item);
        });

        const clearButton = document.createElement("button");
        clearButton.type = "button";
        clearButton.className =
            "nexa-memory-action nexa-memory-delete";
        clearButton.textContent = "Clear all memories";
        clearButton.style.marginTop = "8px";
        clearButton.addEventListener("click", clearAllMemories);

        memoryList.appendChild(clearButton);
    }

    // --------------------------------------------------------
    // SEND MEMORIES TO NEXA
    // --------------------------------------------------------

    function attachMemoryToRequests() {
        const originalFetch = window.fetch.bind(window);

        window.fetch = async function(input, init = {}) {
            let requestUrl = "";

            try {
                requestUrl = typeof input === "string"
                    ? input
                    : input.url;
            } catch {}

            if (
                requestUrl.includes(API_HOST) &&
                init.body &&
                typeof init.body === "string"
            ) {
                try {
                    const body = JSON.parse(init.body);

                    if (Array.isArray(body.messages)) {
                        body.memories = memories.map(memory => ({
                            text: memory.text,
                            category: memory.category
                        }));

                        init = {
                            ...init,
                            body: JSON.stringify(body)
                        };
                    }
                } catch (error) {
                    console.warn(
                        "NEXA could not attach memories:",
                        error
                    );
                }
            }

            return originalFetch(input, init);
        };
    }

    // --------------------------------------------------------
    // STARTUP
    // --------------------------------------------------------

    function initializeMemory() {
        loadMemories();
        injectStyles();
        createMemoryButton();
        attachMemoryToRequests();
        updateMemoryCount();

        console.log(
            "NEXA local memory initialized:",
            memories.length,
            "memories loaded."
        );
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initializeMemory,
            { once: true }
        );
    } else {
        initializeMemory();
    }

})();
