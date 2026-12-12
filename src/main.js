import DOMPurify from "dompurify";
import { marked } from "marked";
import "./style.css";

const MODEL_ID = "SmolLM2-360M-Instruct-q4f16_1-MLC";
const STORAGE_KEY = "flowmind:conversations:v1";
const SYSTEM_PROMPT = "You are Flowmind, a warm, thoughtful, and practical AI companion. Help the user think clearly, learn, and make progress. Prefer short, direct answers unless the user asks for detail. Ask a clarifying question when it would meaningfully improve your answer, and never pretend to know something you do not. Use Markdown when it helps readability.";

marked.setOptions({ breaks: true, gfm: true });

const elements = {
  sidebar: document.querySelector("#sidebar"),
  backdrop: document.querySelector("#sidebar-backdrop"),
  history: document.querySelector("#conversation-list"),
  welcome: document.querySelector("#welcome-view"),
  messages: document.querySelector("#messages"),
  area: document.querySelector("#conversation-area"),
  form: document.querySelector("#chat-form"),
  input: document.querySelector("#message-input"),
  send: document.querySelector("#send-button"),
  count: document.querySelector("#char-count"),
  runtimePill: document.querySelector("#runtime-pill"),
  runtimeDot: document.querySelector("#runtime-dot"),
  runtimeLabel: document.querySelector("#runtime-label"),
  notice: document.querySelector("#load-notice"),
  loadMessage: document.querySelector("#load-message"),
  loadPercent: document.querySelector("#load-percent"),
  progressFill: document.querySelector("#progress-fill"),
  topbarName: document.querySelector("#topbar-name"),
};

let conversations = readConversations();
let activeId = conversations[0]?.id ?? null;
let enginePromise = null;
let isGenerating = false;

function readConversations() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((item) => item && typeof item.id === "string" && Array.isArray(item.messages))
      : [];
  } catch {
    return [];
  }
}

function saveConversations() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch (error) {
    showRuntime("Could not save chats in this browser", "error");
    console.error("Flowmind could not save conversations.", error);
  }
}

function activeConversation() {
  return conversations.find((item) => item.id === activeId);
}

function createConversation() {
  const conversation = {
    id: crypto.randomUUID(),
    title: "New conversation",
    messages: [],
    updatedAt: Date.now(),
  };
  conversations.unshift(conversation);
  activeId = conversation.id;
  saveConversations();
  render();
  closeSidebar();
  elements.input.focus();
}

function renderHistory() {
  elements.history.replaceChildren();
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const conversation of sorted) {
    const button = document.createElement("button");
    button.className = `history-item${conversation.id === activeId ? " active" : ""}`;
    button.dataset.id = conversation.id;
    button.type = "button";
    button.title = conversation.title;
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>';
    const label = document.createElement("span");
    label.textContent = conversation.title;
    button.append(label);
    elements.history.append(button);
  }
}

function renderMessages() {
  const conversation = activeConversation();
  const messages = conversation?.messages ?? [];
  elements.welcome.hidden = messages.length > 0;
  elements.messages.hidden = messages.length === 0;
  elements.messages.replaceChildren();
  for (const message of messages) {
    elements.messages.append(createMessageElement(message));
  }
  elements.messages.scrollTop = elements.messages.scrollHeight;
  elements.topbarName.textContent = conversation?.title === "New conversation"
    ? "A little more clarity."
    : conversation?.title ?? "A little more clarity.";
}

function createMessageElement(message) {
  const row = document.createElement("article");
  row.className = `message-row ${message.role === "user" ? "from-user" : "from-assistant"}`;

  if (message.role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "assistant-avatar";
    avatar.setAttribute("aria-label", "Flowmind");
    avatar.innerHTML = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m7 21.5 6.2-12.5 4.3 8.3 2.8-5.1L25 22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /><circle cx="7" cy="22" r="2" fill="currentColor" /><circle cx="25" cy="22" r="2" fill="currentColor" /></svg>';
    row.append(avatar);
  }

  const content = document.createElement("div");
  content.className = "message-content";
  const author = document.createElement("div");
  author.className = "message-author";
  author.textContent = message.role === "user" ? "You" : "Flowmind";
  const body = document.createElement("div");
  body.className = "message-body";
  setMessageBody(body, message.content);
  content.append(author, body);
  row.append(content);
  return row;
}

function setMessageBody(target, text) {
  const html = DOMPurify.sanitize(marked.parse(text || ""), {
    USE_PROFILES: { html: false },
  });
  target.innerHTML = html || (isGenerating ? '<span class="typing-indicator"><i></i><i></i><i></i></span>' : "");
  target.querySelectorAll("a").forEach((link) => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

function render() {
  renderHistory();
  renderMessages();
}

function showRuntime(label, state = "ready") {
  elements.runtimeLabel.textContent = label;
  elements.runtimePill.dataset.state = state;
  elements.runtimeDot.dataset.state = state;
}

function updateInput() {
  const length = elements.input.value.length;
  elements.send.disabled = !elements.input.value.trim() || isGenerating;
  elements.count.textContent = length > 9000 ? `${length.toLocaleString()} / 12,000` : "";
  elements.input.style.height = "auto";
  elements.input.style.height = `${Math.min(elements.input.scrollHeight, 180)}px`;
}

function setLoadingProgress(progress) {
  const text = progress.text ?? "Preparing the model…";
  elements.notice.hidden = false;
  elements.loadMessage.textContent = text;
  const match = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const percentage = Math.min(100, Number(match[1]));
    elements.loadPercent.textContent = `${Math.round(percentage)}%`;
    elements.progressFill.style.width = `${percentage}%`;
  } else {
    elements.loadPercent.textContent = "";
    elements.progressFill.style.width = "8%";
  }
  showRuntime("Preparing your AI", "loading");
}

async function getEngine() {
  if (!navigator.gpu) {
    throw new Error("This browser does not support WebGPU. Try the latest Chrome or Edge on a device with WebGPU enabled.");
  }
  if (!enginePromise) {
    enginePromise = import("@mlc-ai/web-llm")
      .then(({ CreateMLCEngine }) => CreateMLCEngine(MODEL_ID, {
        initProgressCallback: setLoadingProgress,
      }))
      .catch((error) => {
      enginePromise = null;
      throw error;
      });
  }
  return enginePromise;
}

function titleFromMessage(text) {
  const plain = text.replace(/\s+/g, " ").trim();
  return plain.length > 36 ? `${plain.slice(0, 36).trimEnd()}…` : plain;
}

function readableError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/out of memory|allocation failed/i.test(message)) {
    return "Your device ran out of memory while loading the model. Close a few tabs or try again on a device with more available memory.";
  }
  return `I couldn’t start the local model. ${message}`;
}

async function sendMessage(text) {
  if (!text || isGenerating) return;
  if (!activeConversation()) createConversation();

  const conversation = activeConversation();
  conversation.messages.push({ role: "user", content: text });
  if (conversation.messages.length === 1) conversation.title = titleFromMessage(text);
  conversation.updatedAt = Date.now();
  conversation.messages.push({ role: "assistant", content: "" });
  const response = conversation.messages.at(-1);
  isGenerating = true;
  elements.input.value = "";
  updateInput();
  render();
  elements.input.focus();

  try {
    showRuntime("Warming up", "loading");
    const engine = await getEngine();
    elements.notice.hidden = true;
    showRuntime("Running on this device", "ready");
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...conversation.messages.slice(-9, -1).map(({ role, content }) => ({ role, content })),
    ];
    const stream = await engine.chat.completions.create({
      messages,
      temperature: 0.6,
      max_tokens: 384,
      stream: true,
    });
    const body = elements.messages.lastElementChild?.querySelector(".message-body");
    for await (const chunk of stream) {
      response.content += chunk.choices[0]?.delta.content ?? "";
      if (body) setMessageBody(body, response.content);
      elements.messages.scrollTop = elements.messages.scrollHeight;
    }
    if (!response.content) response.content = "I wasn't able to generate a response. Please try again.";
  } catch (error) {
    response.content = readableError(error);
    showRuntime(error instanceof Error && error.message.includes("WebGPU") ? "WebGPU required" : "Something went wrong", "error");
    console.error("Flowmind generation failed.", error);
  } finally {
    isGenerating = false;
    elements.notice.hidden = true;
    const currentBody = elements.messages.lastElementChild?.querySelector(".message-body");
    if (currentBody) setMessageBody(currentBody, response.content);
    conversation.updatedAt = Date.now();
    saveConversations();
    renderHistory();
    updateInput();
  }
}

function openSidebar() {
  elements.sidebar.classList.add("open");
  elements.backdrop.classList.add("visible");
}

function closeSidebar() {
  elements.sidebar.classList.remove("open");
  elements.backdrop.classList.remove("visible");
}

document.querySelector("#new-chat").addEventListener("click", createConversation);
document.querySelector("#open-sidebar").addEventListener("click", openSidebar);
document.querySelector("#close-sidebar").addEventListener("click", closeSidebar);
elements.backdrop.addEventListener("click", closeSidebar);
elements.history.addEventListener("click", (event) => {
  const button = event.target.closest("[data-id]");
  if (!button) return;
  activeId = button.dataset.id;
  render();
  closeSidebar();
});

document.querySelector("#clear-history").addEventListener("click", () => {
  if (!conversations.length || isGenerating) return;
  if (!window.confirm("Clear all conversations saved in this browser? This cannot be undone.")) return;
  conversations = [];
  activeId = null;
  saveConversations();
  render();
  elements.input.focus();
});

document.querySelectorAll(".prompt-card").forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(elements.input.value.trim());
});

elements.input.addEventListener("input", updateInput);
elements.input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    elements.form.requestSubmit();
  }
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    createConversation();
  }
  if (event.key === "Escape") closeSidebar();
});

render();
updateInput();
showRuntime("On-device AI", "ready");
