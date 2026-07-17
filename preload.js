const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('petAPI', {
  moveWindow: (x, y) => ipcRenderer.invoke('move-window', x, y),
  getWindowPos: ()   => ipcRenderer.invoke('get-window-pos'),
  getScreenSize: ()  => ipcRenderer.invoke('get-screen-size'),
  quit: ()           => ipcRenderer.invoke('quit-app'),
})
