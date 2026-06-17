const ADMIN = {
  loginId: "admin",
  password: "admin123",
  name: "Admin"
};

const STORAGE_KEY = "zm_project_secure_chat_v1";
const SESSION_KEY = "zm_project_session"; // Session save karne ke liye key
const emoji = ["😀", "😂", "😍", "😎", "🔥", "❤️", "👍", "🙏", "🎉", "💯", "😅", "🤝", "🚀", "🔐", "📷", "🎬", "✨", "🙌", "😇", "🥳", "👀"];
const data = loadData();

// 1. State Configuration (Yahan refresh check karne ka logic daal diya hai)
const state = {
  session: JSON.parse(localStorage.getItem(SESSION_KEY)) || null,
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
  chatTargetName: document.querySelector("#chatTargetName"),
  chatTargetBio: document.querySelector("#chatTargetBio"),
  chatTargetAvatar: document.querySelector("#chatTargetAvatar"),
  messageList: document.querySelector("#messageList"),
  sendBtn: document.querySelector("#sendBtn"),
  messageInput: document.querySelector("#messageInput"),
  attachBtn: document.querySelector("#attachBtn"),
  fileInput: document.querySelector("#fileInput"),
  previewGrid: document.querySelector("#previewGrid"),
  emojiBtn: document.querySelector("#emojiBtn"),
  emojiPanel: document.querySelector("#emojiPanel"),
  detailAvatar: document.querySelector("#detailAvatar"),
  detailName: document.querySelector("#detailName"),
  detailBio: document.querySelector("#detailBio"),
  detailInfo: document.querySelector("#detailInfo"),
  encryptBtn: document.querySelector("#encryptBtn"),
  audioCallBtn: document.querySelector("#audioCallBtn"),
  videoCallBtn: document.querySelector("#videoCallBtn"),
  callScreen: document.querySelector("#callScreen"),
  callName: document.querySelector("#callName"),
  callAvatar: document.querySelector("#callAvatar"),
  callWaiting: document.querySelector("#callWaiting"),
  endCallBtn: document.querySelector("#endCallBtn"),
  localVideo: document.querySelector("#localVideo"),
  openUserModalBtn: document.querySelector("#openUserModalBtn"),
  userModal: document.querySelector("#userModal"),
  userForm: document.querySelector("#userForm"),
  newUserName: document.querySelector("#newUserName"),
  newUserLogin: document.querySelector("#newUserLogin"),
  newUserPassword: document.querySelector("#newUserPassword"),
  newUserBio: document.querySelector("#newUserBio"),
  cancelUserBtn: document.querySelector("#cancelUserBtn"),
  messageTemplate: document.querySelector("#messageTemplate"),
  myProfileName: document.querySelector("#myProfileName")
};

// 2. Data Persistence Functions
function loadData() {
  const local = localStorage.getItem(STORAGE_KEY);
  if (local) {
    try { return JSON.parse(local); } catch(e) { }
  }
  const fallback = {
    users: [
      { id: "u1", name: "Aman", loginId: "aman", password: "user123", bio: "Available" },
      { id: "u2", name: "Rohit", loginId: "rohit", password: "user123", bio: "Crypto Enthusiast" },
      { id: "u3", name: "Karan", loginId: "karan", password: "user123", bio: "Secure tunnel user" }
    ],
    chats: []
  };
  saveData(fallback);
  return fallback;
}

function saveData(updated) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated || data));
}

// 3. Authentication Core Logic
function login(loginId, password) {
  if (loginId === ADMIN.loginId && password === ADMIN.password) {
    state.session = { role: "admin", name: ADMIN.name };
    state.activePeerId = "";
    localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
    renderAll();
    return true;
  }

  const user = data.users.find((item) => item.loginId === loginId && item.password === password);
  if (!user) return false;
  state.session = { role: "user", userId: user.id, name: user.name };
  
  const availableContacts = contacts();
  state.activePeerId = availableContacts[0]?.id || "";
  localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
  
  markOpenChatRead();
  renderAll();
  return true;
}

function logout() {
  state.session = null;
  state.activePeerId = "";
  state.pendingFiles = [];
  if (state.localStream) {
    state.localStream.getTracks().forEach(t => t.stop());
    state.localStream = null;
  }
  localStorage.removeItem(SESSION_KEY); // Logout par session clear ho jayega
  els.loginScreen.hidden = false;
  els.appShell.hidden = true;
  els.loginError.hidden = true;
  els.loginPassword.value = "";
}

// 4. Domain Logic & Calculations
function contacts() {
  if (!state.session || state.session.role !== "user") return [];
  return data.users.filter(u => u.id !== state.session.userId);
}

function activePeer() {
  if (state.session?.role === "admin") {
    return data.users.find(u => u.id === state.activePeerId);
  }
  return contacts().find(c => c.id === state.activePeerId);
}

function threadId(peerId) {
  if (!state.session || state.session.role !== "user") return null;
  return [state.session.userId, peerId].sort().join("::");
}

function unreadCount(peerId) {
  const tId = threadId(peerId);
  if (!tId) return 0;
  return data.chats.filter(c => c.threadId === tId && c.senderId === peerId && !c.read).length;
}

function markOpenChatRead() {
  const tId = threadId(state.activePeerId);
  if (!tId) return;
  let modified = false;
  data.chats.forEach(c => {
    if (c.threadId === tId && c.senderId === state.activePeerId && !c.read) {
      c.read = true;
      modified = true;
    }
  });
  if (modified) saveData();
}

function createUser(name, loginId, password, bio) {
  const duplicate = data.users.some(u => u.loginId.toLowerCase() === loginId.toLowerCase());
  if (duplicate) {
    alert("Login ID already exists.");
    return false;
  }
  const id = "u" + (Date.now().toString(36));
  data.users.push({ id, name, loginId, password, bio: bio || "Secure User" });
  saveData();
  renderAll();
  return true;
}

function removeUser(userId) {
  data.users = data.users.filter(u => u.id !== userId);
  data.chats = data.chats.filter(c => !c.threadId.includes(userId));
  if (state.activePeerId === userId) state.activePeerId = "";
  saveData();
  renderAll();
}

// 5. Crypto Simulation Engine
async function keyForPeer(peerId) {
  if (state.keys.has(peerId)) return state.keys.get(peerId);
  const rawSecret = `shared-tunnel-secret-between-nodes-${[state.session?.userId || "admin", peerId].sort().join("-")}`;
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw", enc.encode(rawSecret), { name: "PBKDF2" }, false, ["deriveBits", "deriveKey"]
  );
  const derivedKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode("zm-salt-value"), iterations: 1000, hash: "SHA-256" },
    keyMaterial, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]
  );
  state.keys.set(peerId, derivedKey);
  return derivedKey;
}

async function fingerprintFor(peerId) {
  const key = await keyForPeer(peerId);
  const exported = await crypto.subtle.exportKey("raw", key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", exported);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join(":").toUpperCase().substring(0, 47);
}

// 6. Messaging Logic
async function sendMessage() {
  const text = els.messageInput.value.trim();
  if (!text && state.pendingFiles.length === 0) return;
  const peer = activePeer();
  if (!peer) return;

  const msgId = "m" + Date.now();
  const tId = threadId(peer.id);
  
  const attachments = state.pendingFiles.map(f => ({
    name: f.name,
    type: f.type,
    size: f.size,
    url: URL.createObjectURL(f)
  }));

  data.chats.push({
    id: msgId,
    threadId: tId,
    senderId: state.session.userId,
    text: text,
    attachments,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    read: false
  });

  els.messageInput.value = "";
  state.pendingFiles = [];
  els.previewGrid.innerHTML = "";
  saveData();
  renderChat();
  renderContacts(els.searchInput.value);
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// 7. Render Core System
function renderAll() {
  if (!state.session) {
    els.loginScreen.hidden = false;
    els.appShell.hidden = true;
    return;
  }

  els.loginScreen.hidden = true;
  els.appShell.hidden = false;
  els.myProfileName.textContent = state.session.name + ` (${state.session.role})`;

  if (state.session.role === "admin") {
    els.adminDashboard.hidden = false;
    els.chatView.hidden = true;
    els.detailsPanel.hidden = true;
    els.adminNav.hidden = false;
    els.userBlock.hidden = true;
    renderAdmin();
  } else {
    els.adminDashboard.hidden = true;
    els.chatView.hidden = false;
    els.detailsPanel.hidden = false;
    els.adminNav.hidden = true;
    els.userBlock.hidden = false;
    
    // Refresh par agar activePeerId khali ho jaye toh pehla contact automatically select kar lo
    if (!state.activePeerId && contacts().length > 0) {
      state.activePeerId = contacts()[0].id;
    }

    renderContacts(els.searchInput.value);
    renderChat();
    renderDetails();
  }
}

function renderAdmin() {
  els.totalUsers.textContent = data.users.length;
  els.totalChats.textContent = data.chats.length;
  const bytes = new Blob([JSON.stringify(data)]).size;
  els.storageUsed.textContent = (bytes / 1024).toFixed(2) + " KB";

  els.adminUserList.innerHTML = data.users.map(u => `
    <div class="admin-user-card">
      <div>
        <strong>${escapeHtml(u.name)}</strong> (ID: ${escapeHtml(u.loginId)})
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">Bio: ${escapeHtml(u.bio)}</div>
      </div>
      <button class="remove-btn" onclick="removeUser('${u.id}')">Delete</button>
    </div>
  `).join("");
}

function renderContacts(query = "") {
  const list = contacts().filter(c => c.name.toLowerCase().includes(query.toLowerCase()));
  els.userList.innerHTML = list.map(c => {
    const activeClass = c.id === state.activePeerId ? "active" : "";
    const badge = unreadCount(c.id);
    const badgeHtml = badge > 0 ? `<span class="badge">${badge}</span>` : "";
    const initial = c.name.charAt(0).toUpperCase();

    const tId = threadId(c.id);
    const threadMsgs = data.chats.filter(m => m.threadId === tId);
    let snippet = `<span style="color:var(--muted)">No messages</span>`;
    if (threadMsgs.length > 0) {
      const last = threadMsgs[threadMsgs.length - 1];
      snippet = last.text ? escapeHtml(last.text) : "📁 Sent an attachment";
    }

    return `
      <div class="user-card ${activeClass}" onclick="selectPeer('${c.id}')">
        <div class="avatar">${initial}</div>
        <div class="user-info">
          <div class="user-row">
            <strong>${escapeHtml(c.name)}</strong>
            ${badgeHtml}
          </div>
          <p>${snippet}</p>
        </div>
      </div>
    `;
  }).join("");
}

window.selectPeer = function(peerId) {
  state.activePeerId = peerId;
  markOpenChatRead();
  renderContacts(els.searchInput.value);
  renderChat();
  renderDetails();
};

async function renderChat() {
  const peer = activePeer();
  if (!peer) {
    els.chatTargetName.textContent = "No conversation selected";
    els.chatTargetBio.textContent = "";
    els.chatTargetAvatar.textContent = "?";
    els.messageList.innerHTML = `<div class="empty-state">Select a direct channel to encrypt transmission</div>`;
    return;
  }

  els.chatTargetName.textContent = peer.name;
  els.chatTargetBio.textContent = peer.bio;
  els.chatTargetAvatar.textContent = peer.name.charAt(0).toUpperCase();

  const tId = threadId(peer.id);
  const threadMsgs = data.chats.filter(m => m.threadId === tId);

  if (threadMsgs.length === 0) {
    els.messageList.innerHTML = `<div class="empty-state">🔒 End-to-end encrypted channel established. Your keys are node-bound and private.</div>`;
    return;
  }

  els.messageList.innerHTML = "";
  threadMsgs.forEach(m => {
    const node = els.messageTemplate.content.cloneNode(true).querySelector(".message-wrapper");
    const isMe = m.senderId === state.session.userId;
    if (isMe) node.classList.add("outgoing");

    const contentNode = node.querySelector(".message-content");
    if (m.text) {
      contentNode.innerHTML = `<p>${escapeHtml(m.text)}</p>`;
    }

    if (m.attachments && m.attachments.length > 0) {
      m.attachments.forEach(att => {
        if (att.type.startsWith("image/")) {
          contentNode.innerHTML += `<img class="chat-img" src="${att.url}" alt="image" onclick="window.open('${att.url}')"/>`;
        } else if (att.type.startsWith("video/")) {
          contentNode.innerHTML += `<video class="chat-img" src="${att.url}" controls></video>`;
        } else {
          contentNode.innerHTML += `
            <a class="file-bubble" href="${att.url}" download="${att.name}">
              <span>📄</span>
              <div style="text-align:left">
                <div style="font-weight:600;word-break:break-all">${escapeHtml(att.name)}</div>
                <div style="font-size:11px;color:var(--muted)">${(att.size/1024).toFixed(1)} KB</div>
              </div>
            </a>`;
        }
      });
    }

    node.querySelector(".message-time").textContent = m.timestamp;
    els.messageList.appendChild(node);
  });

  els.messageList.scrollTop = els.messageList.scrollHeight;
}

async function renderDetails() {
  const peer = activePeer();
  if (!peer) {
    els.detailName.textContent = "No target entity";
    els.detailBio.textContent = "";
    els.detailAvatar.textContent = "?";
    els.detailInfo.innerHTML = "";
    return;
  }

  els.detailName.textContent = peer.name;
  els.detailBio.textContent = peer.bio;
  els.detailAvatar.textContent = peer.name.charAt(0).toUpperCase();

  const print = await fingerprintFor(peer.id);
  els.detailInfo.innerHTML = `
    <div class="detail-meta-block">
      <label>Node Address Mapping</label>
      <div class="val">SYSTEM_NODE_LOCAL::${peer.id}</div>
    </div>
    <div class="detail-meta-block">
      <label>AES-GCM 256-bit Tunnel Fingerprint</label>
      <div class="val crypto-print">${print}</div>
    </div>
    <div class="detail-meta-block">
      <label>Session Authentication Status</label>
      <div class="val" style="color:var(--green)">● Verified Tunnel Node</div>
    </div>
  `;
}

function renderPreviews() {
  els.previewGrid.innerHTML = state.pendingFiles.map((f, index) => {
    const isImg = f.type.startsWith("image/");
    const indicator = isImg ? "📷 Image" : "📁 File";
    return `
      <div class="preview-token">
        <span>${indicator} (${(f.size/1024).toFixed(0)}KB)</span>
        <strong onclick="removePreview(${index})">&times;</strong>
      </div>
    `;
  }).join("");
}

window.removePreview = function(index) {
  state.pendingFiles.splice(index, 1);
  renderPreviews();
};

function renderEmoji() {
  els.emojiPanel.innerHTML = emoji.map(em => `<span onclick="appendEmoji('${em}')">${em}</span>`).join("");
}

window.appendEmoji = function(em) {
  els.messageInput.value += em;
  els.messageInput.focus();
};

// 8. Communication Actions (WebRTC simulation)
async function triggerCall(type) {
  const peer = activePeer();
  if (!peer) return;
  els.callScreen.hidden = false;
  els.callName.textContent = `${type} to ${peer.name}`;
  els.callAvatar.textContent = peer.name.charAt(0).toUpperCase();
  els.callWaiting.textContent = "Establishing P2P mesh relay connection...";

  try {
    state.localStream = await navigator.mediaDevices.getUserMedia({ video: type === "Video Call", audio: true });
    els.localVideo.srcObject = state.localStream;
  } catch(e) {
    els.callWaiting.textContent = "Media streaming node active (Camera/Mic simulation)";
  }
}

// 9. Dom Listeners & Hooks Setup
els.loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const ok = login(els.loginId.value.trim(), els.loginPassword.value);
  if (!ok) {
    els.loginError.hidden = false;
  }
});

els.logoutBtn.addEventListener("click", logout);

els.openUserModalBtn.addEventListener("click", () => {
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
  alert(`Node Session Encrypted via AES-GCM.\nVerification Fingerprint:\n\n${print}`);
});

els.audioCallBtn.addEventListener("click", () => triggerCall("Voice Call"));
els.videoCallBtn.addEventListener("click", () => triggerCall("Video Call"));

els.endCallBtn.addEventListener("click", () => {
  els.callScreen.hidden = true;
  if (state.localStream) {
    state.localStream.getTracks().forEach(t => t.stop());
    state.localStream = null;
  }
  els.localVideo.srcObject = null;
});

// App initialization logic on page load
renderEmoji();
renderAll(); // Pehle se session saved hoga toh direct dashboard khulega
