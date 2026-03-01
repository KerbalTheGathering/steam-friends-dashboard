// ============================================================================
// Steam Friends Dashboard - Renderer
// ============================================================================

const state = {
  myId: null,
  myProfile: null,
  myGames: [],
  friends: [],
  selectedFriend: null,
  selectedFriendGames: [],
  compareFriends: [], // [{profile, games}]
};

// ============================================================================
// Helpers
// ============================================================================
function formatPlaytime(minutes) {
  if (!minutes) return "Never played";
  const hours = Math.round(minutes / 60);
  if (hours < 1) return `${minutes}m`;
  if (hours >= 1000) return `${(hours / 1000).toFixed(1)}k hrs`;
  return `${hours} hrs`;
}

function gameCapsuleUrl(appid) {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/capsule_184x69.jpg`;
}

function personaState(state) {
  const states = ["Offline", "Online", "Busy", "Away", "Snooze", "Looking to trade", "Looking to play"];
  return states[state] || "Offline";
}

function isOnline(player) {
  return player.personastate > 0;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ============================================================================
// Friend List
// ============================================================================
async function loadFriends() {
  const result = await window.api.steam.getFriends();

  if (result && result.error) {
    document.getElementById("friend-list").innerHTML = `
      <div style="padding:16px;color:var(--red);font-size:13px;line-height:1.5">
        <strong>Error:</strong><br/>${escapeHtml(result.error)}
      </div>
    `;
    document.getElementById("sidebar-footer").textContent = "Error loading friends";
    return;
  }

  state.friends = Array.isArray(result) ? result : [];
  state.friends.sort((a, b) => {
    if (isOnline(a) && !isOnline(b)) return -1;
    if (!isOnline(a) && isOnline(b)) return 1;
    return (a.personaname || "").localeCompare(b.personaname || "");
  });
  renderFriendList();
  document.getElementById("sidebar-footer").textContent =
    `${state.friends.length} friends | ${state.friends.filter(isOnline).length} online`;
}

function renderFriendList(filter = "") {
  const list = document.getElementById("friend-list");
  const filtered = state.friends.filter(f =>
    (f.personaname || "").toLowerCase().includes(filter.toLowerCase())
  );

  // "You" entry at the top
  let selfHtml = "";
  if (state.myProfile && (!filter || (state.myProfile.personaname || "").toLowerCase().includes(filter.toLowerCase()))) {
    const isSelf = !state.selectedFriend;
    selfHtml = `
      <div class="friend-item ${isSelf ? 'selected' : ''} online" data-id="self">
        <img class="avatar" src="${state.myProfile.avatarmedium}" alt="" />
        <div class="info">
          <div class="name">${escapeHtml(state.myProfile.personaname)} (You)</div>
          <div class="status online">${personaState(state.myProfile.personastate)}</div>
        </div>
      </div>
      <div style="border-bottom:1px solid var(--border);margin:4px 0"></div>
    `;
  }

  list.innerHTML = selfHtml + filtered.map(f => {
    const online = isOnline(f);
    const isSelected = state.selectedFriend?.steamid === f.steamid;
    const isCompare = state.compareFriends.some(c => c.profile.steamid === f.steamid);
    const classes = [
      "friend-item",
      online ? "online" : "",
      isSelected ? "selected" : "",
      isCompare ? "selected-compare" : "",
    ].filter(Boolean).join(" ");

    return `
      <div class="${classes}" data-id="${f.steamid}">
        <img class="avatar" src="${f.avatarmedium}" alt="" />
        <div class="info">
          <div class="name">${escapeHtml(f.personaname)}</div>
          <div class="status ${online ? 'online' : ''}">${personaState(f.personastate)}</div>
        </div>
        <button class="compare-btn" data-compare="${f.steamid}">
          ${isCompare ? "Remove" : "Compare"}
        </button>
      </div>
    `;
  }).join("");

  list.querySelectorAll(".friend-item").forEach(el => {
    el.addEventListener("click", (e) => {
      if (e.target.classList.contains("compare-btn")) return;
      if (el.dataset.id === "self") {
        selectSelf();
      } else {
        selectFriend(el.dataset.id);
      }
    });
  });

  list.querySelectorAll(".compare-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCompare(btn.dataset.compare);
    });
  });
}

document.getElementById("friend-search").addEventListener("input", (e) => {
  renderFriendList(e.target.value);
});

// ============================================================================
// Select Self / Friend
// ============================================================================
function selectSelf() {
  state.selectedFriend = null;
  state.selectedFriendGames = [];
  renderFriendList(document.getElementById("friend-search").value);
  showMyProfile();
  renderLibrary(state.myGames, null);
  renderActivityHistory(state.myGames, null);
}

function showMyProfile() {
  if (!state.myProfile) return;

  document.getElementById("profile-card").innerHTML = `
    <div class="profile-header">
      <img class="avatar-lg" src="${state.myProfile.avatarfull}" alt="" />
      <div class="details">
        <h2>${escapeHtml(state.myProfile.personaname)} <span style="font-size:13px;color:var(--text-muted)">(You)</span></h2>
        <div class="meta">
          ${state.myGames.length} games owned
          &bull; ${formatPlaytime(state.myGames.reduce((s, g) => s + (g.playtime_forever || 0), 0))} total playtime
        </div>
      </div>
    </div>
  `;

  const totalTime = state.myGames.reduce((s, g) => s + (g.playtime_forever || 0), 0);
  const neverPlayed = state.myGames.filter(g => !g.playtime_forever).length;
  const topGame = [...state.myGames].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))[0];

  document.getElementById("stats-card").style.display = "block";
  document.getElementById("stats-grid").innerHTML = `
    <div class="stat-card"><div class="value">${state.myGames.length}</div><div class="label">Games Owned</div></div>
    <div class="stat-card"><div class="value">${formatPlaytime(totalTime)}</div><div class="label">Total Playtime</div></div>
    <div class="stat-card"><div class="value">${neverPlayed}</div><div class="label">Never Played</div></div>
    <div class="stat-card"><div class="value">${topGame ? formatPlaytime(topGame.playtime_forever) : "N/A"}</div><div class="label">Top: ${topGame ? escapeHtml(topGame.name) : "None"}</div></div>
  `;

  const recentCard = document.getElementById("recent-card");
  const recent = [...state.myGames]
    .filter(g => g.playtime_2weeks)
    .sort((a, b) => (b.playtime_2weeks || 0) - (a.playtime_2weeks || 0))
    .slice(0, 6);

  if (recent.length > 0) {
    recentCard.style.display = "block";
    document.getElementById("recent-games").innerHTML = recent.map(g => `
      <div class="game-card">
        <img src="${gameCapsuleUrl(g.appid)}" onerror="this.src=''" alt="" />
        <div class="game-info">
          <div class="game-name">${escapeHtml(g.name)}</div>
          <div class="game-time">${formatPlaytime(g.playtime_2weeks)} last 2 weeks</div>
          <div class="game-time">${formatPlaytime(g.playtime_forever)} total</div>
        </div>
      </div>
    `).join("");
  } else {
    recentCard.style.display = "none";
  }
}

async function selectFriend(steamid) {
  const friend = state.friends.find(f => f.steamid === steamid);
  if (!friend) return;

  state.selectedFriend = friend;
  state.selectedFriendGames = await window.api.steam.getOwnedGames(steamid);

  renderFriendList(document.getElementById("friend-search").value);
  renderFriendProfile(friend);
  renderLibrary(state.selectedFriendGames, friend.personaname);
  renderActivityHistory(state.selectedFriendGames, friend.personaname);
}

function renderFriendProfile(friend) {
  const card = document.getElementById("profile-card");
  const online = isOnline(friend);
  card.innerHTML = `
    <div class="profile-header">
      <img class="avatar-lg" src="${friend.avatarfull}" alt="" />
      <div class="details">
        <h2>${escapeHtml(friend.personaname)}</h2>
        <div class="meta">
          <span class="status ${online ? 'online' : ''}">${personaState(friend.personastate)}</span>
          &bull; ${state.selectedFriendGames.length} games owned
          &bull; ${formatPlaytime(state.selectedFriendGames.reduce((s, g) => s + (g.playtime_forever || 0), 0))} total playtime
        </div>
      </div>
    </div>
  `;

  const statsCard = document.getElementById("stats-card");
  const totalTime = state.selectedFriendGames.reduce((s, g) => s + (g.playtime_forever || 0), 0);
  const neverPlayed = state.selectedFriendGames.filter(g => !g.playtime_forever).length;
  const topGame = [...state.selectedFriendGames].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))[0];

  statsCard.style.display = "block";
  document.getElementById("stats-grid").innerHTML = `
    <div class="stat-card"><div class="value">${state.selectedFriendGames.length}</div><div class="label">Games Owned</div></div>
    <div class="stat-card"><div class="value">${formatPlaytime(totalTime)}</div><div class="label">Total Playtime</div></div>
    <div class="stat-card"><div class="value">${neverPlayed}</div><div class="label">Never Played</div></div>
    <div class="stat-card"><div class="value">${topGame ? formatPlaytime(topGame.playtime_forever) : "N/A"}</div><div class="label">Top Game: ${topGame ? escapeHtml(topGame.name) : "None"}</div></div>
  `;

  const recentCard = document.getElementById("recent-card");
  const recent = [...state.selectedFriendGames]
    .filter(g => g.playtime_2weeks)
    .sort((a, b) => (b.playtime_2weeks || 0) - (a.playtime_2weeks || 0))
    .slice(0, 6);

  if (recent.length > 0) {
    recentCard.style.display = "block";
    document.getElementById("recent-games").innerHTML = recent.map(g => `
      <div class="game-card">
        <img src="${gameCapsuleUrl(g.appid)}" onerror="this.src=''" alt="" />
        <div class="game-info">
          <div class="game-name">${escapeHtml(g.name)}</div>
          <div class="game-time">${formatPlaytime(g.playtime_2weeks)} last 2 weeks</div>
          <div class="game-time">${formatPlaytime(g.playtime_forever)} total</div>
        </div>
      </div>
    `).join("");
  } else {
    recentCard.style.display = "none";
  }
}

// ============================================================================
// Library Tab
// ============================================================================
function renderLibrary(games, ownerName) {
  document.getElementById("library-title").textContent =
    ownerName ? `${ownerName}'s Library` : "Your Library";

  const sortBy = document.getElementById("library-sort").value;
  const search = document.getElementById("library-search").value.toLowerCase();

  let sorted = [...games];
  if (sortBy === "playtime") sorted.sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0));
  else if (sortBy === "name") sorted.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  else if (sortBy === "recent") sorted.sort((a, b) => (b.playtime_2weeks || 0) - (a.playtime_2weeks || 0));

  if (search) sorted = sorted.filter(g => (g.name || "").toLowerCase().includes(search));

  const display = sorted.slice(0, 100);

  document.getElementById("library-games").innerHTML = display.map(g => {
    const hours = Math.round((g.playtime_forever || 0) / 60);
    return `
      <div class="game-card">
        <img src="${gameCapsuleUrl(g.appid)}" onerror="this.style.display='none'" alt="" />
        <div class="game-info">
          <div class="game-name">${escapeHtml(g.name || "Unknown")}</div>
          <div class="game-time ${hours > 500 ? 'high' : ''}">${formatPlaytime(g.playtime_forever)}</div>
        </div>
      </div>
    `;
  }).join("") + (sorted.length > 100 ? `<p style="color:var(--text-muted);font-size:12px;padding:10px">Showing 100 of ${sorted.length} games</p>` : "");
}

document.getElementById("library-sort").addEventListener("change", () => {
  const games = state.selectedFriend ? state.selectedFriendGames : state.myGames;
  const name = state.selectedFriend?.personaname || null;
  renderLibrary(games, name);
});

document.getElementById("library-search").addEventListener("input", () => {
  const games = state.selectedFriend ? state.selectedFriendGames : state.myGames;
  const name = state.selectedFriend?.personaname || null;
  renderLibrary(games, name);
});

// ============================================================================
// Compare / Overlap
// ============================================================================
async function toggleCompare(steamid) {
  const idx = state.compareFriends.findIndex(c => c.profile.steamid === steamid);
  if (idx !== -1) {
    state.compareFriends.splice(idx, 1);
  } else {
    if (state.compareFriends.length >= 5) {
      alert("Maximum 5 friends for comparison");
      return;
    }
    const profile = state.friends.find(f => f.steamid === steamid);
    const games = await window.api.steam.getOwnedGames(steamid);
    state.compareFriends.push({ profile, games });
  }
  renderFriendList(document.getElementById("friend-search").value);
  renderComparePills();
  computeOverlap();
}

function renderComparePills() {
  const container = document.getElementById("compare-pills");
  container.innerHTML = state.compareFriends.map(c => `
    <div class="compare-pill">
      <img src="${c.profile.avatarmedium}" alt="" />
      ${escapeHtml(c.profile.personaname)}
      <span class="remove" data-id="${c.profile.steamid}">&times;</span>
    </div>
  `).join("");

  container.querySelectorAll(".remove").forEach(el => {
    el.addEventListener("click", () => toggleCompare(el.dataset.id));
  });
}

function computeOverlap() {
  const container = document.getElementById("overlap-results");

  if (state.compareFriends.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="icon">&#127918;</div><p>Select friends to compare libraries</p></div>`;
    return;
  }

  const friendGameSets = state.compareFriends.map(c => new Set(c.games.map(g => g.appid)));

  // Games shared by ALL (including you)
  const sharedByAll = state.myGames.filter(g =>
    friendGameSets.every(set => set.has(g.appid))
  );

  let html = "";

  // Universal overlap
  if (state.compareFriends.length > 1) {
    html += `<h3 style="color:var(--green);margin-bottom:12px">
      Everyone Owns (${sharedByAll.length} games)</h3>`;
    html += renderOverlapGames(sharedByAll, state.compareFriends);
    html += "<hr style='border-color:var(--border);margin:20px 0'>";
  }

  // Pairwise overlaps
  for (const c of state.compareFriends) {
    const friendSet = new Set(c.games.map(g => g.appid));
    const overlap = state.myGames.filter(g => friendSet.has(g.appid));
    const pct = state.myGames.length > 0
      ? Math.round((overlap.length / Math.min(state.myGames.length, c.games.length)) * 100)
      : 0;

    const badgeClass = pct > 50 ? "high" : pct > 25 ? "medium" : "low";

    html += `
      <div class="overlap-header">
        <img class="avatar-sm" src="${c.profile.avatarmedium}" alt="" />
        <div>
          <strong>${escapeHtml(c.profile.personaname)}</strong>
          <span class="overlap-badge ${badgeClass}">${pct}% overlap</span>
          <span style="color:var(--text-muted);font-size:12px"> (${overlap.length} shared / ${c.games.length} total)</span>
        </div>
      </div>
    `;
    html += renderOverlapGames(overlap, [c]);
    html += "<hr style='border-color:var(--border);margin:20px 0'>";
  }

  container.innerHTML = html;
}

function renderOverlapGames(overlapGames, compareWith) {
  const sorted = [...overlapGames].sort((a, b) => {
    const aTotal = (a.playtime_forever || 0) + compareWith.reduce((s, c) => {
      const g = c.games.find(g => g.appid === a.appid);
      return s + (g?.playtime_forever || 0);
    }, 0);
    const bTotal = (b.playtime_forever || 0) + compareWith.reduce((s, c) => {
      const g = c.games.find(g => g.appid === b.appid);
      return s + (g?.playtime_forever || 0);
    }, 0);
    return bTotal - aTotal;
  }).slice(0, 50);

  if (sorted.length === 0) return '<p style="color:var(--text-muted);font-size:13px">No shared games found.</p>';

  return sorted.map(g => {
    const myTime = g.playtime_forever || 0;
    const friendTimes = compareWith.map(c => {
      const fg = c.games.find(fg => fg.appid === g.appid);
      return { name: c.profile.personaname, time: fg?.playtime_forever || 0 };
    });

    const maxTime = Math.max(myTime, ...friendTimes.map(f => f.time), 1);

    return `
      <div class="overlap-game">
        <div class="name">${escapeHtml(g.name || "Unknown")}</div>
        <div class="times">
          <span class="you">You: ${formatPlaytime(myTime)}</span>
          ${friendTimes.map(f => `<span class="them">${escapeHtml(f.name)}: ${formatPlaytime(f.time)}</span>`).join("")}
        </div>
        <div style="display:flex;gap:4px;margin-top:4px">
          <div class="playtime-bar" style="flex:1"><div class="fill you" style="width:${(myTime / maxTime) * 100}%"></div></div>
          ${friendTimes.map(f => `<div class="playtime-bar" style="flex:1"><div class="fill them" style="width:${(f.time / maxTime) * 100}%"></div></div>`).join("")}
        </div>
      </div>
    `;
  }).join("");
}

// ============================================================================
// Activity History
// ============================================================================
function renderActivityHistory(games, ownerName) {
  document.getElementById("activity-title").textContent =
    ownerName ? `${ownerName}'s Activity History` : "Your Activity History";

  const now = Date.now() / 1000;
  const DAY = 86400;
  const played = games.filter(g => g.playtime_forever > 0);
  const totalMinutes = games.reduce((s, g) => s + (g.playtime_forever || 0), 0);

  // --- Summary cards ---
  const activeThisMonth = games.filter(g => g.rtime_last_played && (now - g.rtime_last_played) < 30 * DAY).length;
  const activeThisYear = games.filter(g => g.rtime_last_played && (now - g.rtime_last_played) < 365 * DAY).length;
  const neverPlayed = games.filter(g => !g.playtime_forever).length;
  const avgPlaytime = played.length > 0 ? Math.round(totalMinutes / played.length) : 0;

  document.getElementById("activity-summary").innerHTML = `
    <div class="stat-card"><div class="value green">${activeThisMonth}</div><div class="label">Active This Month</div></div>
    <div class="stat-card"><div class="value">${activeThisYear}</div><div class="label">Active This Year</div></div>
    <div class="stat-card"><div class="value orange">${played.length}</div><div class="label">Ever Played</div></div>
    <div class="stat-card"><div class="value red">${neverPlayed}</div><div class="label">Never Played</div></div>
    <div class="stat-card"><div class="value purple">${formatPlaytime(avgPlaytime)}</div><div class="label">Avg per Game</div></div>
  `;

  // --- Top 10 bar chart ---
  const top10 = [...played]
    .sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))
    .slice(0, 10);

  const maxPt = top10[0]?.playtime_forever || 1;
  document.getElementById("activity-top10").innerHTML = top10.map((g, i) => {
    const pct = Math.max(((g.playtime_forever || 0) / maxPt) * 100, 5);
    const hrs = Math.round((g.playtime_forever || 0) / 60);
    return `
      <div class="bar-row">
        <div class="bar-label" title="${escapeHtml(g.name)}">${escapeHtml(g.name || "Unknown")}</div>
        <div class="bar-track">
          <div class="bar-fill c${i % 5}" style="width:${pct}%">${hrs}h</div>
        </div>
      </div>
    `;
  }).join("");

  // --- Platform breakdown ---
  const winMin = games.reduce((s, g) => s + (g.playtime_windows_forever || 0), 0);
  const macMin = games.reduce((s, g) => s + (g.playtime_mac_forever || 0), 0);
  const linMin = games.reduce((s, g) => s + (g.playtime_linux_forever || 0), 0);
  // Some games might not have platform data, show "untracked"
  const trackedMin = winMin + macMin + linMin;
  const untrackedMin = Math.max(0, totalMinutes - trackedMin);

  document.getElementById("activity-platforms").innerHTML = `
    <div class="platform-card windows">
      <div class="pval">${formatPlaytime(winMin)}</div>
      <div class="plabel">Windows</div>
    </div>
    <div class="platform-card mac">
      <div class="pval">${formatPlaytime(macMin)}</div>
      <div class="plabel">Mac</div>
    </div>
    <div class="platform-card linux">
      <div class="pval">${formatPlaytime(linMin)}</div>
      <div class="plabel">Linux</div>
    </div>
    ${untrackedMin > 0 ? `
      <div class="platform-card">
        <div class="pval" style="color:var(--text-muted)">${formatPlaytime(untrackedMin)}</div>
        <div class="plabel">Untracked</div>
      </div>
    ` : ""}
  `;

  // --- Timeline grouped by recency ---
  const buckets = [
    { label: "Last 7 Days", max: 7 * DAY, games: [] },
    { label: "Last 30 Days", max: 30 * DAY, games: [] },
    { label: "Last 3 Months", max: 90 * DAY, games: [] },
    { label: "Last 6 Months", max: 180 * DAY, games: [] },
    { label: "Last Year", max: 365 * DAY, games: [] },
    { label: "Over a Year Ago", max: Infinity, games: [] },
  ];
  const neverBucket = { label: "Never Played", games: [] };

  for (const g of games) {
    if (!g.rtime_last_played || !g.playtime_forever) {
      neverBucket.games.push(g);
      continue;
    }
    const age = now - g.rtime_last_played;
    for (const b of buckets) {
      if (age < b.max) {
        b.games.push(g);
        break;
      }
    }
  }

  // Sort each bucket by last played (most recent first)
  for (const b of buckets) {
    b.games.sort((a, b) => (b.rtime_last_played || 0) - (a.rtime_last_played || 0));
  }
  neverBucket.games.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const allBuckets = [...buckets, neverBucket].filter(b => b.games.length > 0);
  const maxPlaytimeHrs = Math.round((played[0] ? [...played].sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))[0].playtime_forever : 1) / 60);

  document.getElementById("activity-timeline").innerHTML = allBuckets.map(b => {
    const rows = b.games.slice(0, 50).map(g => {
      const dateStr = g.rtime_last_played
        ? new Date(g.rtime_last_played * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : "---";
      const hrs = Math.round((g.playtime_forever || 0) / 60);
      return `
        <tr>
          <td class="tl-cell tl-date">${dateStr}</td>
          <td class="tl-cell tl-name" title="${escapeHtml(g.name)}">${escapeHtml(g.name || "Unknown")}</td>
          <td class="tl-cell tl-time">${formatPlaytime(g.playtime_forever)}</td>
          <td class="tl-cell tl-bar-cell">
            <div class="tl-minibar" style="width:${Math.max(Math.round((hrs / (maxPlaytimeHrs || 1)) * 100), 1)}%"></div>
          </td>
        </tr>
      `;
    }).join("");

    const extra = b.games.length > 50 ? `<tr><td colspan="4" style="color:var(--text-muted);font-size:12px;padding:6px 0">...and ${b.games.length - 50} more</td></tr>` : "";

    return `
      <div class="timeline-group">
        <div class="group-header">${b.label} <span class="count">${b.games.length} games</span></div>
        <table class="tl-table">
          <thead>
            <tr>
              <th class="tl-th" style="width:100px">Last Played</th>
              <th class="tl-th">Game</th>
              <th class="tl-th" style="width:80px;text-align:right">Playtime</th>
              <th class="tl-th" style="width:120px"></th>
            </tr>
          </thead>
          <tbody>${rows}${extra}</tbody>
        </table>
      </div>
    `;
  }).join("");
}

// ============================================================================
// Tabs
// ============================================================================
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// ============================================================================
// Init
// ============================================================================
async function init() {
  try {
    state.myId = await window.api.steam.getMyId();
    state.myProfile = await window.api.steam.getProfile();
    state.myGames = await window.api.steam.getOwnedGames();

    showMyProfile();
    renderLibrary(state.myGames, null);
    renderActivityHistory(state.myGames, null);
    await loadFriends();

  } catch (e) {
    console.error("Init error:", e);
    document.getElementById("profile-card").innerHTML = `
      <div style="color:var(--red);padding:20px">
        <h3>Error loading data</h3>
        <p>${escapeHtml(e.message)}</p>
        <p style="margin-top:8px;color:var(--text-muted)">Check your Steam API key and Steam ID in the .env file.</p>
      </div>
    `;
  }
}

init();
