const API = 'https://project-ramos-1.onrender.com/api';
let token = localStorage.getItem('vibe_token') || null;
let currentUser = null;
let allUsers = [];
let allMessages = [];
let selectedConvoUserId = null;
let modalSelectedUserId = null;

function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className =
    'toast' + (type === 'error' ? ' error' : type === 'warn' ? ' warn' : '');
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h';
  return Math.floor(diff / 86400) + 'd';
}

function initials(name) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
function getUser(id) {
  return allUsers.find((u) => u.id === id);
}

function avatarGrad(color) {
  if (!color || color === '#7c6aff')
    return 'linear-gradient(135deg, #7b5cff, #4a3acc)';
  return color;
}

function updateCharCount(ta) {
  const el = document.getElementById('char-count');
  if (!el) return;
  const n = ta.value.length;
  el.textContent = n + ' / 280';
  el.style.color = n > 260 ? 'var(--pink)' : 'var(--text3)';
}

async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (token) opts.headers['Authorization'] = token;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(API + path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw data;
  return data;
}

function switchTab(tab) {
  document.getElementById('form-login').style.display =
    tab === 'login' ? '' : 'none';
  document.getElementById('form-register').style.display =
    tab === 'register' ? '' : 'none';
  document
    .querySelectorAll('.tab-btn')
    .forEach((b, i) =>
      b.classList.toggle('active', (i === 0) === (tab === 'login'))
    );
  hideAuthError();
}
function showAuthError(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg;
  el.style.display = '';
}
function hideAuthError() {
  document.getElementById('auth-error').style.display = 'none';
}

async function doLogin() {
  hideAuthError();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  if (!username || !password)
    return showAuthError('Please fill in all fields.');
  if (username.includes('@'))
    return showAuthError('Use your username handle, not your email.');
  try {
    const data = await api('POST', '/login', { username, password });
    token = data.token;
    localStorage.setItem('vibe_token', token);
    currentUser = data.user;
    enterApp();
  } catch (e) {
    showAuthError(e.error || 'Invalid credentials.');
  }
}

async function doRegister() {
  hideAuthError();
  const name = document.getElementById('reg-name').value.trim();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  if (!name || !username || !password)
    return showAuthError('Please fill in all fields.');
  if (username.includes('@') || username.includes(' '))
    return showAuthError('Username must be a simple handle.');
  try {
    const data = await api('POST', '/register', { name, username, password });
    token = data.token;
    localStorage.setItem('vibe_token', token);
    currentUser = data.user;
    enterApp();
  } catch (e) {
    showAuthError(e.error || 'Username already taken.');
  }
}

async function doLogout() {
  try {
    await api('POST', '/logout');
  } catch (_) {}
  token = null;
  currentUser = null;
  localStorage.removeItem('vibe_token');
  document.getElementById('app-screen').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  toast('Session terminated.', 'warn');
}

async function enterApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  updateSidebarUser();
  await loadUsers();
  loadFeed();
  showPanel('feed');
}

function updateSidebarUser() {
  if (!currentUser) return;
  document.getElementById('sidebar-name').textContent = currentUser.name;
  document.getElementById('sidebar-handle').textContent =
    '@' + currentUser.username;
  const g = avatarGrad(currentUser.color);
  const av = document.getElementById('sidebar-avatar');
  av.textContent = initials(currentUser.name);
  av.style.background = g;
  const ca = document.getElementById('compose-avatar');
  ca.textContent = initials(currentUser.name);
  ca.style.background = g;
}

function showPanel(name) {
  document
    .querySelectorAll('.panel')
    .forEach((p) => p.classList.remove('active'));
  document
    .querySelectorAll('.nav-item')
    .forEach((b) => b.classList.remove('active'));
  document.getElementById('panel-' + name).classList.add('active');
  document.getElementById('nav-' + name).classList.add('active');
  if (name === 'feed') loadFeed();
  if (name === 'messages') loadMessages();
  if (name === 'users') renderUsers();
  if (name === 'profile') renderProfile();
}

async function loadFeed() {
  try {
    const posts = await api('GET', '/posts');
    renderPosts(posts);
  } catch (e) {
    document.getElementById('posts-list').innerHTML =
      '<div class="loader" style="color:var(--pink)">Connection lost.</div>';
  }
}

function renderPosts(posts) {
  const el = document.getElementById('posts-list');
  if (!posts.length) {
    el.innerHTML =
      '<div class="empty-state"><div class="empty-icon">⚡</div><p>No transmissions yet.<br>Be the first to broadcast.</p></div>';
    return;
  }
  el.innerHTML = posts
    .map((p) => {
      const user = getUser(p.userId) || {
        name: 'Unknown',
        username: 'unknown',
        color: '#7b5cff',
      };
      const liked = p.likes.includes(currentUser.id);
      return `<div class="post-card" id="post-${p.id}">
      <div class="post-header">
        <div class="avatar" style="background:${avatarGrad(
          user.color
        )}">${initials(user.name)}</div>
        <div class="post-meta"><div class="post-name">${escHtml(
          user.name
        )}</div><div class="post-handle-time">@${escHtml(
        user.username
      )} · ${timeAgo(p.timestamp)}</div></div>
      </div>
      <div class="post-content">${escHtml(p.content)}</div>
      <div class="post-actions">
        <button class="btn-like ${liked ? 'liked' : ''}" onclick="toggleLike(${
        p.id
      })">${liked ? '♥' : '♡'}&nbsp;${p.likes.length}</button>
        <button class="btn btn-ghost btn-sm" onclick="quickMsg(${
          p.userId
        })" style="border-radius:20px; margin-left:4px;">Message</button>
      </div>
    </div>`;
    })
    .join('');
}

async function doPost() {
  const content = document.getElementById('post-content').value.trim();
  if (!content) return toast('Nothing to transmit.', 'warn');
  try {
    await api('POST', '/posts', { content });
    document.getElementById('post-content').value = '';
    updateCharCount(document.getElementById('post-content'));
    toast('Signal transmitted ⚡');
    loadFeed();
  } catch (e) {
    toast(e.error || 'Transmission failed.', 'error');
  }
}

async function toggleLike(id) {
  try {
    await api('POST', `/posts/${id}/like`);
    loadFeed();
  } catch (e) {
    toast(e.error || 'Action failed.', 'error');
  }
}

async function loadUsers() {
  try {
    allUsers = await api('GET', '/users');
  } catch (_) {}
  renderQuickUsers();
}

function renderUsers() {
  const el = document.getElementById('users-list');
  const others = allUsers.filter((u) => u.id !== currentUser.id);
  if (!others.length) {
    el.innerHTML =
      '<div class="empty-state"><div class="empty-icon">⊕</div><p>No nodes detected.</p></div>';
    return;
  }
  el.innerHTML = others
    .map(
      (u) => `
    <div class="user-row-full" onclick="quickMsg(${u.id})">
      <div class="avatar avatar-lg" style="background:${avatarGrad(
        u.color
      )}">${initials(u.name)}</div>
      <div style="flex:1; overflow:hidden;">
        <div class="user-row-name">${escHtml(u.name)}</div>
        <div class="user-row-handle">@${escHtml(u.username)}</div>
        ${u.bio ? `<div class="user-row-bio">${escHtml(u.bio)}</div>` : ''}
      </div>
      <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();quickMsg(${
        u.id
      })">Message</button>
    </div>`
    )
    .join('');
}

function renderQuickUsers() {
  const el = document.getElementById('quick-users-list');
  const others = allUsers.filter((u) => u.id !== currentUser?.id).slice(0, 6);
  if (!others.length) {
    el.innerHTML =
      '<div style="color:var(--text3); font-size:10px; font-family:\'Share Tech Mono\',monospace; padding:12px 0;">No nodes online.</div>';
    return;
  }
  el.innerHTML = others
    .map(
      (u) => `
    <div class="rp-user-row" onclick="quickMsg(${u.id})">
      <div class="avatar" style="background:${avatarGrad(
        u.color
      )}; width:30px; height:30px; font-size:10px;">${initials(u.name)}</div>
      <div><div class="rp-user-name">${escHtml(
        u.name
      )}</div><div class="rp-user-handle">@${escHtml(u.username)}</div></div>
    </div>`
    )
    .join('');
}

async function renderProfile() {
  try {
    currentUser = await api('GET', '/me');
    const posts = await api('GET', '/posts');
    const myPosts = posts.filter((p) => p.userId === currentUser.id);
    const myLikes = posts.reduce(
      (n, p) => n + (p.likes.includes(currentUser.id) ? 1 : 0),
      0
    );
    document.getElementById('profile-content').innerHTML = `
      <div class="profile-card">
        <div class="profile-header">
          <div class="avatar avatar-lg" style="background:${avatarGrad(
            currentUser.color
          )}">${initials(currentUser.name)}</div>
          <div>
            <div class="profile-name">${escHtml(currentUser.name)}</div>
            <div class="profile-handle">@${escHtml(currentUser.username)}</div>
            ${
              currentUser.bio
                ? `<div class="profile-bio">${escHtml(currentUser.bio)}</div>`
                : ''
            }
          </div>
        </div>
        <div class="profile-stats">
          <div class="stat"><div class="stat-val">${
            myPosts.length
          }</div><div class="stat-label">Transmissions</div></div>
          <div class="stat"><div class="stat-val">${myPosts.reduce(
            (n, p) => n + p.likes.length,
            0
          )}</div><div class="stat-label">Reactions</div></div>
          <div class="stat"><div class="stat-val">${myLikes}</div><div class="stat-label">Given</div></div>
        </div>
        <div class="profile-posts-label">Transmission Log</div>
        ${
          myPosts.length === 0
            ? '<div class="empty-state" style="padding:28px 0"><div class="empty-icon">◎</div><p>No transmissions yet.</p></div>'
            : myPosts
                .map(
                  (p) =>
                    `<div style="padding:14px 0; border-bottom:1px solid var(--border)"><div style="font-size:14px; line-height:1.65; margin-bottom:8px;">${escHtml(
                      p.content
                    )}</div><div style="font-family:'Share Tech Mono',monospace; font-size:10px; color:var(--text3);">${timeAgo(
                      p.timestamp
                    )} · ♥ ${p.likes.length}</div></div>`
                )
                .join('')
        }
      </div>`;
  } catch (e) {
    document.getElementById('profile-content').innerHTML =
      '<div class="loader" style="color:var(--pink)">Failed to load.</div>';
  }
}

async function loadMessages() {
  try {
    allMessages = await api('GET', '/messages');
    renderConversations();
  } catch (e) {
    document.getElementById('conversations-list').innerHTML =
      '<div style="padding:16px; font-size:10px; color:var(--pink); font-family:\'Share Tech Mono\',monospace;">Connection error.</div>';
  }
}

function getConversations() {
  const map = new Map();
  allMessages.forEach((m) => {
    const oid = m.fromId === currentUser.id ? m.toId : m.fromId;
    if (
      !map.has(oid) ||
      new Date(m.timestamp) > new Date(map.get(oid).timestamp)
    )
      map.set(oid, m);
  });
  return [...map.entries()].sort(
    (a, b) => new Date(b[1].timestamp) - new Date(a[1].timestamp)
  );
}

function renderConversations() {
  const convos = getConversations();
  const el = document.getElementById('conversations-list');
  if (!convos.length) {
    el.innerHTML =
      '<div style="padding:16px; font-size:10px; color:var(--text3); font-family:\'Share Tech Mono\',monospace;">No channels open.</div>';
    return;
  }
  el.innerHTML = convos
    .map(([uid, lastMsg]) => {
      const u = getUser(uid) || {
        name: 'Unknown',
        username: 'unknown',
        color: '#7b5cff',
      };
      const preview =
        lastMsg.fromId === currentUser.id
          ? 'You: ' + lastMsg.text
          : lastMsg.text;
      return `<button class="conversation-row ${
        selectedConvoUserId === uid ? 'active' : ''
      }" onclick="openConversation(${uid})">
      <div class="avatar" style="background:${avatarGrad(
        u.color
      )}; width:32px; height:32px; font-size:11px;">${initials(u.name)}</div>
      <div class="conversation-info">
        <div class="conversation-name">${escHtml(u.name)}</div>
        <div class="conversation-preview">${escHtml(preview.slice(0, 48))}</div>
      </div>
    </button>`;
    })
    .join('');
}

function openConversation(uid) {
  selectedConvoUserId = uid;
  renderConversations();
  renderThread(uid);
}

function renderThread(uid) {
  const u = getUser(uid) || {
    name: 'Unknown',
    username: 'unknown',
    color: '#7b5cff',
  };
  const msgs = allMessages
    .filter(
      (m) =>
        (m.fromId === uid && m.toId === currentUser.id) ||
        (m.fromId === currentUser.id && m.toId === uid)
    )
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  document.getElementById('msg-view').innerHTML = `
    <div class="msg-thread">
      <div class="msg-thread-header">
        <div class="avatar" style="background:${avatarGrad(
          u.color
        )}; width:34px; height:34px; font-size:12px;">${initials(u.name)}</div>
        <div><div class="msg-thread-name">${escHtml(
          u.name
        )}</div><div class="msg-thread-handle">@${escHtml(
    u.username
  )}</div></div>
      </div>
      <div class="bubble-list" id="bubble-list">
        ${
          msgs.length === 0
            ? '<div class="empty-state"><div class="empty-icon">✉</div><p>Channel open.<br>Send first payload.</p></div>'
            : msgs
                .map((m) => {
                  const me = m.fromId === currentUser.id;
                  return `<div class="bubble-wrap ${me ? 'me' : ''}">
                ${
                  !me
                    ? `<div class="avatar" style="background:${avatarGrad(
                        u.color
                      )}; width:26px; height:26px; font-size:9px; border-radius:6px;">${initials(
                        u.name
                      )}</div>`
                    : ''
                }
                <div class="bubble">${escHtml(m.text)}</div>
                <div class="bubble-time">${timeAgo(m.timestamp)}</div>
              </div>`;
                })
                .join('')
        }
      </div>
      <div class="msg-compose">
        <textarea id="reply-text" placeholder="Payload for ${escHtml(
          u.name
        )}…" rows="1"
          onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendReply(${uid})}"></textarea>
        <button class="btn-send" onclick="sendReply(${uid})">↑</button>
      </div>
    </div>`;
  setTimeout(() => {
    const bl = document.getElementById('bubble-list');
    if (bl) bl.scrollTop = bl.scrollHeight;
  }, 50);
}

async function sendReply(uid) {
  const ta = document.getElementById('reply-text');
  const text = ta.value.trim();
  if (!text) return;
  try {
    await api('POST', `/messages/${uid}`, { text });
    ta.value = '';
    allMessages = await api('GET', '/messages');
    renderConversations();
    renderThread(uid);
  } catch (e) {
    toast(e.error || 'Transmission failed.', 'error');
  }
}

function openNewMessage() {
  const others = allUsers.filter((u) => u.id !== currentUser.id);
  document.getElementById('modal-user-list').innerHTML = others
    .map(
      (u) => `
    <div class="select-user-item" id="modal-user-${
      u.id
    }" onclick="selectModalUser(${u.id})">
      <div class="avatar" style="background:${avatarGrad(
        u.color
      )}; width:28px; height:28px; font-size:9px;">${initials(u.name)}</div>
      <div><div class="select-user-name">${escHtml(
        u.name
      )}</div><div class="select-user-handle">@${escHtml(
        u.username
      )}</div></div>
    </div>`
    )
    .join('');
  modalSelectedUserId = null;
  document.getElementById('modal-msg-text').value = '';
  document.getElementById('new-msg-modal').style.display = 'flex';
}

function selectModalUser(id) {
  modalSelectedUserId = id;
  document
    .querySelectorAll('.select-user-item')
    .forEach((el) => el.classList.remove('selected'));
  const el = document.getElementById('modal-user-' + id);
  if (el) el.classList.add('selected');
}

function closeNewMessage() {
  document.getElementById('new-msg-modal').style.display = 'none';
}

async function sendNewMessage() {
  if (!modalSelectedUserId) return toast('Select a target node.', 'warn');
  const text = document.getElementById('modal-msg-text').value.trim();
  if (!text) return toast('Payload is empty.', 'warn');
  try {
    await api('POST', `/messages/${modalSelectedUserId}`, { text });
    closeNewMessage();
    toast('Signal sent.');
    allMessages = await api('GET', '/messages');
    renderConversations();
    openConversation(modalSelectedUserId);
    showPanel('messages');
  } catch (e) {
    toast(e.error || 'Transmission failed.', 'error');
  }
}

function quickMsg(uid) {
  if (uid === currentUser?.id) return toast("That's your own node.", 'warn');
  showPanel('messages');
  setTimeout(() => openConversation(uid), 100);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

(async function init() {
  if (token) {
    try {
      currentUser = await api('GET', '/me');
      enterApp();
      return;
    } catch (_) {
      localStorage.removeItem('vibe_token');
      token = null;
    }
  }
  document.getElementById('auth-screen').style.display = 'flex';
})();

document
  .getElementById('new-msg-modal')
  .addEventListener('click', function (e) {
    if (e.target === this) closeNewMessage();
  });
