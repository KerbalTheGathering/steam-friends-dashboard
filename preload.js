const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  steam: {
    getMyId: () => ipcRenderer.invoke("steam:getMyId"),
    getProfile: (id) => ipcRenderer.invoke("steam:getProfile", id),
    getFriends: () => ipcRenderer.invoke("steam:getFriends"),
    getOwnedGames: (id) => ipcRenderer.invoke("steam:getOwnedGames", id),
  },
});
