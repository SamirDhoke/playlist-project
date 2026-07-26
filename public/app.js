const STORAGE_KEY = "playlist-app-username";

const loginView = document.getElementById("login-view");
const playlistView = document.getElementById("playlist-view");
const userBadge = document.getElementById("user-badge");
const currentUsernameEl = document.getElementById("current-username");

const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username-input");
const loginError = document.getElementById("login-error");

const songForm = document.getElementById("song-form");
const songError = document.getElementById("song-error");
const songList = document.getElementById("song-list");
const emptyState = document.getElementById("empty-state");

const switchUserBtn = document.getElementById("switch-user-btn");

const allPlaylistsList = document.getElementById("all-playlists-list");
const allPlaylistsEmpty = document.getElementById("all-playlists-empty");

let currentUsername = null;

function showError(el, message) {
  el.textContent = message;
  el.classList.remove("hidden");
}

function clearError(el) {
  el.textContent = "";
  el.classList.add("hidden");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function loadPlaylist(username) {
  const res = await fetch(`/api/users/${encodeURIComponent(username)}`);
  if (!res.ok) throw new Error("Could not load playlist.");
  return res.json();
}

function renderPlaylist(user) {
  currentUsername = user.username;
  localStorage.setItem(STORAGE_KEY, currentUsername);

  currentUsernameEl.textContent = currentUsername;
  userBadge.classList.remove("hidden");
  loginView.classList.add("hidden");
  playlistView.classList.remove("hidden");

  songList.innerHTML = "";

  if (!user.songs || user.songs.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  for (const song of user.songs) {
    songList.appendChild(renderSongItem(song, { deletable: true }));
  }
}

async function deleteSong(id) {
  await fetch(`/api/songs/${id}`, { method: "DELETE" });
  const user = await loadPlaylist(currentUsername);
  renderPlaylist(user);
  refreshAllPlaylists();
}

function renderSongItem(song, { deletable }) {
  const li = document.createElement("li");
  li.className = "song-item";
  li.dataset.id = song.id;
  li.innerHTML = `
    ${deletable ? `<button type="button" class="delete-btn" aria-label="Delete song">✕</button>` : ""}
    <div class="song-title">${escapeHtml(song.title)}</div>
    <div class="song-artist">${escapeHtml(song.artist)}</div>
    <a href="${escapeHtml(song.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(song.link)}</a>
    ${song.description ? `<div class="song-description">${escapeHtml(song.description)}</div>` : ""}
  `;
  if (deletable) {
    li.querySelector(".delete-btn").addEventListener("click", () =>
      deleteSong(song.id)
    );
  }
  return li;
}

async function refreshAllPlaylists() {
  const res = await fetch("/api/users");
  if (!res.ok) return;
  const users = await res.json();

  const others = users.filter((u) => u.username !== currentUsername);

  allPlaylistsList.innerHTML = "";

  if (others.length === 0) {
    allPlaylistsEmpty.classList.remove("hidden");
    return;
  }
  allPlaylistsEmpty.classList.add("hidden");

  for (const user of others) {
    const card = document.createElement("div");
    card.className = "user-playlist-card";

    const heading = document.createElement("h3");
    heading.textContent = user.username;
    card.appendChild(heading);

    if (!user.songs || user.songs.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No songs yet.";
      card.appendChild(empty);
    } else {
      const ul = document.createElement("ul");
      ul.className = "song-list";
      for (const song of user.songs) {
        ul.appendChild(renderSongItem(song, { deletable: false }));
      }
      card.appendChild(ul);
    }

    allPlaylistsList.appendChild(card);
  }
}

async function enterAsUser(username) {
  clearError(loginError);
  try {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Something went wrong.");

    const user = await loadPlaylist(data.username);
    renderPlaylist(user);
    refreshAllPlaylists();
  } catch (err) {
    showError(loginError, err.message);
  }
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;
  enterAsUser(username);
});

songForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError(songError);

  const payload = {
    title: document.getElementById("song-title").value.trim(),
    artist: document.getElementById("song-artist").value.trim(),
    link: document.getElementById("song-link").value.trim(),
    description: document.getElementById("song-description").value.trim(),
  };

  try {
    const res = await fetch(
      `/api/users/${encodeURIComponent(currentUsername)}/songs`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not add song.");

    songForm.reset();
    const user = await loadPlaylist(currentUsername);
    renderPlaylist(user);
    refreshAllPlaylists();
  } catch (err) {
    showError(songError, err.message);
  }
});

switchUserBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  currentUsername = null;
  playlistView.classList.add("hidden");
  userBadge.classList.add("hidden");
  loginView.classList.remove("hidden");
  usernameInput.value = "";
  usernameInput.focus();
  refreshAllPlaylists();
});

(async function init() {
  const savedUsername = localStorage.getItem(STORAGE_KEY);
  if (savedUsername) {
    try {
      const user = await loadPlaylist(savedUsername);
      renderPlaylist(user);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
  refreshAllPlaylists();
})();
