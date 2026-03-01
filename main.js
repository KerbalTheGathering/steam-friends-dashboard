// ============================================================================
// Steam Friends Dashboard - Electron Main Process
// ============================================================================
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const https = require("https");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const STEAM_API_KEY = process.env.STEAM_API_KEY;
const STEAM_ID = process.env.STEAM_ID;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 900,
    minWidth: 900,
    minHeight: 700,
    backgroundColor: "#0a0e1a",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#0a0e1a",
      symbolColor: "#66c0f4",
      height: 36,
    },
    icon: path.join(__dirname, "icon.png"),
  });

  mainWindow.loadFile("index.html");
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());

// ============================================================================
// HTTP helper
// ============================================================================
function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error(`Invalid JSON from ${url}: ${data.slice(0, 200)}`));
          }
        });
      })
      .on("error", reject);
  });
}

// ============================================================================
// Steam API
// ============================================================================
const STEAM_BASE = "https://api.steampowered.com";

ipcMain.handle("steam:getProfile", async (_, steamId) => {
  const id = steamId || STEAM_ID;
  const url = `${STEAM_BASE}/ISteamUser/GetPlayerSummaries/v2/?key=${STEAM_API_KEY}&steamids=${id}`;
  const data = await fetchJSON(url);
  return data.response.players[0] || null;
});

ipcMain.handle("steam:getFriends", async () => {
  const url = `${STEAM_BASE}/ISteamUser/GetFriendList/v1/?key=${STEAM_API_KEY}&steamid=${STEAM_ID}&relationship=friend`;
  try {
    const data = await fetchJSON(url);

    if (!data.friendslist) {
      console.error("getFriends: No friendslist in response. Profile may be private.", JSON.stringify(data).slice(0, 500));
      return { error: "Could not load friends list. Your Steam profile's friend list may be set to Private. Go to Steam > Profile > Edit Profile > Privacy Settings and set Friends List to Public." };
    }

    const friends = data.friendslist.friends || [];

    // Get profiles in batches of 100
    const profiles = [];
    for (let i = 0; i < friends.length; i += 100) {
      const batch = friends.slice(i, i + 100);
      const ids = batch.map((f) => f.steamid).join(",");
      const pUrl = `${STEAM_BASE}/ISteamUser/GetPlayerSummaries/v2/?key=${STEAM_API_KEY}&steamids=${ids}`;
      const pData = await fetchJSON(pUrl);
      profiles.push(...(pData.response.players || []));
    }

    return profiles.map((p) => {
      const f = friends.find((fr) => fr.steamid === p.steamid);
      return { ...p, friend_since: f?.friend_since || 0 };
    });
  } catch (e) {
    console.error("getFriends error:", e.message);
    return { error: `Failed to load friends: ${e.message}` };
  }
});

ipcMain.handle("steam:getOwnedGames", async (_, steamId) => {
  const id = steamId || STEAM_ID;
  const url = `${STEAM_BASE}/IPlayerService/GetOwnedGames/v1/?key=${STEAM_API_KEY}&steamid=${id}&include_appinfo=1&include_played_free_games=1`;
  try {
    const data = await fetchJSON(url);
    return data.response.games || [];
  } catch {
    return [];
  }
});

ipcMain.handle("steam:getMyId", () => STEAM_ID);
