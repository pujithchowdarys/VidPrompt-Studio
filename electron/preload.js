const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object. This is a security best practice.
contextBridge.exposeInMainWorld('electronAPI', {
  getApiKey: () => ipcRenderer.invoke('get-api-key'),
  openFile: () => ipcRenderer.invoke('open-file'),
  trimVideo: (args) => ipcRenderer.invoke('trim-video', args),
  mergeVideos: (args) => ipcRenderer.invoke('merge-videos', args),
  
  // Expose a function to receive events (like progress updates) from the main process
  onFFmpegProgress: (callback) => {
    // The 'ffmpeg-progress' channel is defined in main.js
    ipcRenderer.on('ffmpeg-progress', (event, ...args) => callback(...args));
    
    // Return a cleanup function to remove the listener when the component unmounts
    return () => ipcRenderer.removeAllListeners('ffmpeg-progress');
  },
});
