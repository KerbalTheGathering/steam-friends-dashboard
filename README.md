# Steam Friends Dashboard

An Electron desktop app that lets you explore your Steam friends' libraries, compare game overlap, and view detailed playtime activity.

![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)

## Features

- **Friends List** - Browse all your Steam friends with online status indicators
- **Profile Overview** - View any friend's profile with stats like account age, game count, and total playtime
- **Game Library** - Searchable, sortable game library for yourself or any friend
- **Game Overlap** - Compare libraries with up to 5 friends to find shared games
- **Activity History** - Detailed playtime analytics including:
  - Monthly/yearly activity summary
  - Top 10 most-played games bar chart
  - Platform breakdown (Windows/Mac/Linux)
  - Full game timeline grouped by recency

## Quick Start

### Option 1: PowerShell Launcher (recommended)

```powershell
.\launch.ps1
```

The launcher will:
1. Check for Node.js
2. Prompt for your Steam API key and Steam ID (saved to `.env` for next time)
3. Install dependencies
4. Launch the app

### Option 2: Manual Setup

1. Clone the repo:
   ```bash
   git clone https://github.com/KerbalTheGathering/steam-friends-dashboard.git
   cd steam-friends-dashboard
   ```

2. Copy the example env file and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Run:
   ```bash
   npm start
   ```

## Configuration

| Variable | Description | Where to get it |
|---|---|---|
| `STEAM_API_KEY` | Steam Web API key | [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) |
| `STEAM_ID` | Your 64-bit Steam ID | [steamid.io](https://steamid.io) |

**Note:** Your Steam friends list must be set to **Public** for the app to load friends. Go to Steam > Profile > Edit Profile > Privacy Settings to check.

## Project Structure

```
steam-friends-dashboard/
├── main.js        # Electron main process & Steam API calls
├── preload.js     # Secure IPC bridge
├── renderer.js    # Frontend application logic
├── index.html     # Dashboard UI & styles
├── launch.ps1     # PowerShell bootstrap launcher
├── .env.example   # Environment variable template
└── package.json
```

## License

MIT
