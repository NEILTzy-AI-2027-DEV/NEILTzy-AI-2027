
const API_BASE = "";

const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const messages = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const providerSelect = document.getElementById("providerSelect");
const newChat = document.getElementById("newChat");
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

let isSending = false;

function addMessage(content, role) {
  const element = document.createElement("div");

  element.className = `message ${role}`;
  element.textContent = content;

  messages.appendChild(element);

  const chatArea = document.getElementById("chatArea");
  chatArea.scrollTop = chatArea.scrollHeight;

  return element;
}

async function sendMessage() {
  const message = messageInput.value.trim();

  if (!message || isSending) return;

  isSending = true;
  sendButton.disabled = true;
  sendButton.textContent = "Sending...";

  welcome.style.display = "none";

  addMessage(message, "user");

  messageInput.value = "";

  const loading = addMessage("NEILTzy sedang berpikir...", "assistant");

  try {
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        provider: providerSelect.value || undefined
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Permintaan gagal.");
    }

    loading.textContent = data.response;

  } catch (error) {
    loading.textContent =
      `Terjadi kesalahan: ${error.message}`;

    console.error("NEILTzy Chat Error:", error);

  } finally {
    isSending = false;
    sendButton.disabled = false;
    sendButton.textContent = "Send ↑";
    messageInput.focus();
  }
}

sendButton.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

newChat.addEventListener("click", () => {
  messages.replaceChildren();
  welcome.style.display = "block";
  messageInput.value = "";
  messageInput.focus();
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.prompt;
    messageInput.focus();
  });
});

menuToggle.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");
    sidebar.classList.remove("open");
  });
});

document.getElementById("loginButton").addEventListener("click", () => {
  alert("Modul login NEILTzy akan diaktifkan setelah integrasi autentikasi selesai.");
});
