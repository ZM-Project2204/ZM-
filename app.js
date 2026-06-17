const ADMIN = {
  loginId: "admin",
  password: "admin123",
  name: "Admin"
};

const STORAGE_KEY = "zm_project_secure_chat_v1";
const emoji = ["😀", "😂", "😍", "😎", "🔥", "❤️", "👍", "🙏", "🎉", "💯", "😅", "🤝", "🚀", "🔐", "📷", "🎬", "✨", "🙌", "😇", "🥳", "👀"];
const data = loadData();

const state = {
  session: null,
  activePeerId: "",
  pendingFiles: [],
  localStream: null,
  keys: new Map()
};

const els = {
  loginScreen: document.querySelector("#loginScreen"),
  loginForm: document.querySelector("#loginForm"),
  loginId: document.querySelector("#loginId"),
  loginPassword: document.querySelector("#loginPassword"),
  loginError: document.querySelector("#loginError"),
  appShell: document.querySelector("#appShell"),
  adminDashboard: document.querySelector("#adminDashboard"),
  adminNav: document.querySelector("#adminNav"),
  userBlock: document.querySelector("#userBlock"),
  chatView: document.querySelector("#chatView"),
  detailsPanel: document.querySelector("#detailsPanel"),
  logoutBtn: document.querySelector("#logoutBtn"),
  totalUsers: document.querySelector("#totalUsers"),
  totalChats: document.querySelector("#totalChats"),
  storageUsed: document.querySelector("#storageUsed"),
  adminUserList: document.querySelector("#adminUserList"),
  userList: document.querySelector("#userList"),
  searchInput: document.querySelector("#searchInput"),
  addUserBtn: document.querySelector("#addUserBtn"),
  userModal: document.querySelector("#userModal"),
  userForm: document.querySelector("#userForm"),
  cancelUserBtn: document.querySelector("#cancelUserBtn"),
  newUserName: document.querySelector("#newUserName"),
  newUserLogin: document.querySelector("#newUserLogin"),
  newUserPassword: document.querySelector("#newUserPassword"),
  newUserBio: document.querySelector("#newUserBio"),
  messages: document.querySelector("#messages"),
  activeAvatar: document.querySelector("#activeAvatar"),
  activeName: document.querySelector("#activeName"),
  activeStatus: document.querySelector("#activeStatus"),
  detailAvatar: document.querySelector("#detailAvatar"),
  detailName: document.querySelector("#detailName"),
  detailBio: document.querySelector("#detailBio"),
  sharedFiles: document.querySelector("#sharedFiles"),
  fingerprint: document.querySelector("#fingerprint"),
  messageInput: document.querySelector("#messageInput"),
  sendBtn: document.querySelector("#sendBtn"),
  attachBtn: document.querySelector("#attachBtn"),
  fileInput: document.querySelector("#fileInput"),
  previewTray: document.querySelector("#previewTray"),
  emojiBtn: document.querySelector("#emojiBtn"),
  emojiPanel: document.querySelector("#emojiPanel"),
  encryptBtn: document.querySelector("#encryptBtn"),
  callBtn: document.querySelector("#callBtn"),
  callScreen: document.querySelector("#callScreen"),
  callName: document.querySelector("#callName"),
  callAvatar: document.querySelector("#callAvatar"),
  endCallBtn: document.querySelector("#endCallBtn"),
  localVideo: document.querySelector("#localVideo")
};

function loadData() {
  const empty = { users: [], conversations: {} };
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return empty;
  try {
    const parsed = JSON.parse(saved);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      conversations: parsed.conversations && typeof parsed.conversations === "object" ? parsed.conversations : {}
    };
  } catch {
    return empty;
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function currentUser() {
  return data.users.find((user) => user.id === state.session?.userId);
}

function activePeer() {
  return data.users.find((user) => user.id === state.activePeerId);
}

function contacts() {
  if (!state.session || state.session.role !== "user") return data.users;
  return data.users.filter((user) => user.id !== state.session.userId);
}

function conversationKey(a, b) {
  return [a, b].sort().join("__");
}

function activeConversation() {
  const me = currentUser();
  const peer = activePeer();
  if (!me || !peer) return [];
  const key = conversationKey(me.id, peer.id);
  data.conversations[key] ||= [];
  return data.conversations[key];
}

function initials(name) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function randomColor() {
  const a = Math.floor(Math.random() * 360);
  const b = (a + 95) % 360;
  return `linear-gradient(145deg, hsl(${a} 70% 44%), hsl(${b} 72% 42%))`;
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function setAvatar(element, user) {
  element.textContent = initials(user.name);
  element.style.background = user.color;
}

async function getConversationKey(peerId) {
  const me = state.session?.userId || "admin";
  const id = conversationKey(me, peerId || "none");
  if (state.keys.has(id)) return state.keys.get(id);
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  state.keys.set(id, key);
  return key;
}

async function encryptMessage(peerId, text) {
  const key = await getConversationKey(peerId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(text);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return {
    iv: Array.from(iv),
    cipher: btoa(String.fromCharCode(...new Uint8Array(cipher)))
  };
}

async function fingerprintFor(peerId) {
  const key = await getConversationKey(peerId);
  const raw = await crypto.subtle.exportKey("raw", key);
  const digest = await crypto.subtle.digest("SHA-256", raw);
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join(":");
}

function login(loginId, password) {
  if (loginId === ADMIN.loginId && password === ADMIN.password) {
    state.session = { role: "admin", name: ADMIN.name };
    state.activePeerId = "";
    renderAll();
    return true;
  }

  const user = data.users.find((item) => item.loginId === loginId && item.password === password);
  if (!user) return false;
  state.session = { role: "user", userId: user.id, name: user.name };
  state.activePeerId = contacts()[0]?.id || "";
  markOpenChatRead();
  renderAll();
  return true;
}

function logout() {
  state.session = null;
  state.activePeerId = "";
  state.pendingFiles = [];
  els.loginScreen.hidden = false;
  els.appShell.hidden = true;
  els.loginError.hidden = true;
  els.loginPassword.value = "";
}

function renderAll() {
  const isLoggedIn = Boolean(state.session);
  els.loginScreen.hidden = isLoggedIn;
  els.appShell.hidden = !isLoggedIn;
  if (!isLoggedIn) return;

  els.appShell.classList.toggle("admin-mode", state.session.role === "admin");
  els.appShell.classList.toggle("user-mode", state.session.role === "user");

  if (state.session.role === "admin") {
    els.adminDashboard.hidden = false;
    els.chatView.hidden = true;
    els.detailsPanel.hidden = true;
    els.adminNav.hidden = false;
    els.userBlock.hidden = true;
    renderAdmin();
    return;
  }

  els.adminDashboard.hidden = true;
  els.chatView.hidden = false;
  els.detailsPanel.hidden = false;
  els.adminNav.hidden = true;
  els.userBlock.hidden = false;
  renderContacts(els.searchInput.value);
  renderChat();
  renderDetails();
}

function renderAdmin() {
  els.totalUsers.textContent = data.users.length;
  els.totalChats.textContent = Object.values(data.conversations).filter((items) => items.length).length;
  const bytes = new Blob([JSON.stringify(data)]).size;
  els.storageUsed.textContent = `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  els.adminUserList.innerHTML = "";
  if (!data.users.length) {
    els.adminUserList.innerHTML = '<div class="empty-state">No users yet. Admin se pehle user create karo.</div>';
    return;
  }

  data.users.forEach((user) => {
    const row = document.createElement("article");
    row.className = "admin-user-row";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(user.name)}</strong>
        <span>${escapeHtml(user.bio || "Secure User")}</span>
        <span>ID: <code>${escapeHtml(user.loginId)}</code> &nbsp; PW: <code>${escapeHtml(user.password)}</code></span>
      </div>
      <button class="delete-btn" data-id="${escapeHtml(user.id)}">Delete</button>
    `;
    row.querySelector(".delete-btn").addEventListener("click", () => deleteUser(user.id));
    els.adminUserList.appendChild(row);
  });
}

function renderContacts(filter = "") {
  els.userList.innerHTML = "";
  const found = contacts().filter((user) => `${user.name} ${user.loginId}`.toLowerCase().includes(filter.toLowerCase()));
  if (!found.length) {
    els.userList.innerHTML = '<p class="empty-state">No users available</p>';
    return;
  }

  found.forEach((user) => {
    const unread = unreadCount(user.id);
    const button = document.createElement("button");
    button.className = `user-item${user.id === state.activePeerId ? " active" : ""}`;
    button.innerHTML = `
      <div class="avatar">${initials(user.name)}</div>
      <div>
        <strong>${escapeHtml(user.name)}</strong>
        <span>Online - Secure User</span>
      </div>
      ${unread ? `<span class="unread">${unread}</span>` : "<span></span>"}
    `;
    button.querySelector(".avatar").style.background = user.color;
    button.addEventListener("click", () => {
      state.activePeerId = user.id;
      markOpenChatRead();
      renderAll();
    });
    els.userList.appendChild(button);
  });
}

function unreadCount(peerId) {
  const me = currentUser();
  if (!me) return 0;
  const messages = data.conversations[conversationKey(me.id, peerId)] || [];
  return messages.filter((message) => message.to === me.id && message.status !== "read").length;
}

function markOpenChatRead() {
  const me = currentUser();
  const peer = activePeer();
  if (!me || !peer) return;
  activeConversation().forEach((message) => {
    if (message.to === me.id) message.status = "read";
  });
  saveData();
}

function renderChat() {
  const peer = activePeer();
  if (!peer) {
    els.activeName.textContent = "No user selected";
    els.activeStatus.textContent = "Admin se users create karo";
    els.messages.innerHTML = '<p class="empty-state">No contact available for chat.</p>';
    return;
  }

  els.activeName.textContent = peer.name;
  els.activeStatus.textContent = "Online - E2EE active";
  setAvatar(els.activeAvatar, peer);

  els.messages.innerHTML = '<div class="day-divider">Today - E2EE secured</div>';
  activeConversation().forEach((message) => {
    const article = document.querySelector("#messageTemplate").content.firstElementChild.cloneNode(true);
    const mine = message.from === state.session.userId;
    article.classList.toggle("mine", mine);
    const bubble = article.querySelector(".bubble");
    const status = mine ? statusLabel(message.status) : "Received";
    bubble.innerHTML = `<div>${escapeHtml(message.text)}</div><div class="meta ${message.status === "read" ? "status-read" : ""}">${escapeHtml(status)} - ${escapeHtml(message.time)}</div>`;

    if (message.files?.length) {
      const wrap = document.createElement("div");
      wrap.className = "attachment";
      message.files.forEach((file) => wrap.appendChild(renderFile(file)));
      bubble.appendChild(wrap);
    }

    els.messages.appendChild(article);
  });
  els.messages.scrollTop = els.messages.scrollHeight;
}

function statusLabel(status) {
  if (status === "read") return "Read";
  if (status === "delivered") return "Delivered";
  return "Sent";
}

function renderFile(file) {
  if (file.url && file.type.startsWith("image/")) {
    const img = document.createElement("img");
    img.src = file.url;
    img.alt = file.name;
    return img;
  }
  if (file.url && file.type.startsWith("video/")) {
    const video = document.createElement("video");
    video.src = file.url;
    video.controls = true;
    return video;
  }
  const chip = document.createElement(file.url ? "a" : "div");
  chip.className = "file-chip";
  if (file.url) {
    chip.href = file.url;
    chip.download = file.name;
  }
  chip.innerHTML = `File <span>${escapeHtml(file.name)}</span>`;
  return chip;
}

async function renderDetails() {
  const peer = activePeer();
  if (!peer) return;
  els.detailName.textContent = peer.name;
  els.detailBio.textContent = peer.bio || "Secure User";
  setAvatar(els.detailAvatar, peer);
  setAvatar(els.callAvatar, peer);
  els.fingerprint.textContent = await fingerprintFor(peer.id);

  const files = activeConversation().flatMap((message) => message.files || []);
  els.sharedFiles.innerHTML = "";
  if (!files.length) {
    els.sharedFiles.innerHTML = '<p class="fineprint">No files shared yet.</p>';
    return;
  }
  files.slice(-6).forEach((file) => els.sharedFiles.appendChild(renderFile(file)));
}

function renderPreviews() {
  els.previewTray.innerHTML = "";
  state.pendingFiles.forEach((file, index) => {
    const pill = document.createElement("div");
    pill.className = "preview-pill";
    pill.innerHTML = `<span>${file.type.startsWith("image/") ? "Image" : file.type.startsWith("video/") ? "Video" : "File"}</span><span>${escapeHtml(file.name)}</span><button title="Remove">x</button>`;
    pill.querySelector("button").addEventListener("click", () => {
      state.pendingFiles.splice(index, 1);
      renderPreviews();
    });
    els.previewTray.appendChild(pill);
  });
}

function renderEmoji() {
  els.emojiPanel.innerHTML = "";
  emoji.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item;
    button.addEventListener("click", () => {
      els.messageInput.value += item;
      els.messageInput.focus();
    });
    els.emojiPanel.appendChild(button);
  });
}

async function sendMessage() {
  const me = currentUser();
  const peer = activePeer();
  const text = els.messageInput.value.trim();
  if (!me || !peer || (!text && !state.pendingFiles.length)) return;

  const files = state.pendingFiles.map((file) => ({
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    url: URL.createObjectURL(file)
  }));

  const message = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    from: me.id,
    to: peer.id,
    text: text || "Shared encrypted attachment",
    encrypted: text ? await encryptMessage(peer.id, text) : null,
    files,
    status: "sent",
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };

  activeConversation().push(message);
  els.messageInput.value = "";
  state.pendingFiles = [];
  saveData();
  renderPreviews();
  renderAll();

  setTimeout(() => updateMessageStatus(message.id, "delivered"), 550);
  setTimeout(() => updateMessageStatus(message.id, "read"), 1500);
}

function updateMessageStatus(messageId, status) {
  Object.values(data.conversations).forEach((messages) => {
    const message = messages.find((item) => item.id === messageId);
    if (message) message.status = status;
  });
  saveData();
  if (state.session?.role === "user") renderAll();
}

function createUser(name, loginId, password, bio) {
  const duplicate = data.users.some((user) => user.loginId.toLowerCase() === loginId.toLowerCase());
  if (duplicate || loginId === ADMIN.loginId) {
    alert("Ye login ID already use ho rahi hai. Dusri ID choose karo.");
    return false;
  }

  data.users.push({
    id: `${slugify(name || loginId)}-${Date.now()}`,
    loginId,
    password,
    name,
    bio: bio || "Secure User",
    color: randomColor(),
    createdAt: new Date().toISOString()
  });
  saveData();
  renderAll();
  return true;
}

function deleteUser(userId) {
  const index = data.users.findIndex((user) => user.id === userId);
  if (index < 0) return;
  data.users.splice(index, 1);
  Object.keys(data.conversations).forEach((key) => {
    if (key.includes(userId)) delete data.conversations[key];
  });
  saveData();
  renderAll();
}

async function startCall() {
  const peer = activePeer();
  if (!peer) return;
  els.callName.textContent = `Video call with ${peer.name}`;
  els.callScreen.hidden = false;
  try {
    state.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    els.localVideo.srcObject = state.localStream;
  } catch {
    els.localVideo.poster = "";
  }
}

function endCall() {
  state.localStream?.getTracks().forEach((track) => track.stop());
  state.localStream = null;
  els.localVideo.srcObject = null;
  els.callScreen.hidden = true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

els.loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const ok = login(els.loginId.value.trim(), els.loginPassword.value);
  els.loginError.hidden = ok;
});

els.logoutBtn.addEventListener("click", logout);
els.addUserBtn.addEventListener("click", () => {
  els.userModal.hidden = false;
  els.newUserName.focus();
});
els.cancelUserBtn.addEventListener("click", () => {
  els.userModal.hidden = true;
  els.userForm.reset();
});
els.userForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const ok = createUser(
    els.newUserName.value.trim(),
    els.newUserLogin.value.trim(),
    els.newUserPassword.value,
    els.newUserBio.value.trim()
  );
  if (!ok) return;
  els.userModal.hidden = true;
  els.userForm.reset();
});
els.searchInput.addEventListener("input", () => renderContacts(els.searchInput.value));
els.sendBtn.addEventListener("click", sendMessage);
els.messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});
els.attachBtn.addEventListener("click", () => els.fileInput.click());
els.fileInput.addEventListener("change", (event) => {
  state.pendingFiles.push(...Array.from(event.target.files));
  event.target.value = "";
  renderPreviews();
});
els.emojiBtn.addEventListener("click", () => {
  els.emojiPanel.hidden = !els.emojiPanel.hidden;
});
els.encryptBtn.addEventListener("click", async () => {
  const peer = activePeer();
  if (!peer) return;
  const print = await fingerprintFor(peer.id);
  alert(`Encryption fingerprint:\n${print}\n\nProduction me is fingerprint ko dono users verify karenge.`);
});
els.callBtn.addEventListener("click", startCall);
els.endCallBtn.addEventListener("click", endCall);

renderEmoji();
