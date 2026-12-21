const { contextBridge, ipcRenderer, webUtils } = require('electron');

// the only door between the reader and the OS: files the OS asks us to open
contextBridge.exposeInMainWorld('studyReader', {
  onOpenFile: cb => ipcRenderer.on('open-file', (_e, file) => cb(file)),
  ready: () => ipcRenderer.send('renderer-ready'),
  // where a picked or dropped file lives, and reading it again later
  pathFor: file => webUtils.getPathForFile(file),
  readPdf: file => ipcRenderer.invoke('read-pdf', file),
  // closing the window is a two-step handshake so the reader can ask about unsaved edits first
  onRequestClose: cb => ipcRenderer.on('request-close', () => cb()),
  confirmClose: () => ipcRenderer.send('confirm-close'),
  setTitleBar: colors => ipcRenderer.send('title-bar', colors)
});
