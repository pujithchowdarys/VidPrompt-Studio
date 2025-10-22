const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const ffmpeg = require('fluent-ffmpeg');
const os = require('os');

// Load environment variables from .env file in the project root
require('dotenv').config({ path: path.join(app.getAppPath(), '../.env')});

// Set the path for the native FFmpeg executable
// In development, it's relative. In production, electron-builder unpacks it to resources.
const ffmpegPath = isDev
  ? path.join(__dirname, '../ffmpeg/ffmpeg.exe')
  : path.join(process.resourcesPath, 'ffmpeg.exe').replace('app.asar', 'app.asar.unpacked');

ffmpeg.setFfmpegPath(ffmpegPath);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // The 'start' script builds 'bundle.js', so we load the static HTML file.
  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => (mainWindow = null));
}

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for native operations

// Securely provide API key to the renderer process
ipcMain.handle('get-api-key', () => {
  return process.env.API_KEY || null;
});

// Open native file dialog for selecting videos
ipcMain.handle('open-file', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Videos', extensions: ['mp4', 'mov', 'avi', 'mkv', 'webm'] }],
  });
  if (canceled || filePaths.length === 0) {
    return null;
  }
  return filePaths[0];
});

// Helper to get a unique path in the OS's temp directory
const getTempPath = (fileName) => path.join(os.tmpdir(), fileName);

// Handle video trimming with native FFmpeg
ipcMain.handle('trim-video', async (event, { videoPath, startTime, endTime, outputFileName }) => {
  const outputPath = getTempPath(outputFileName);
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .setStartTime(startTime)
      .setDuration(calculateDuration(startTime, endTime))
      .outputOptions('-c copy') // Fast trim without re-encoding
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .on('progress', (progress) => {
         // Send progress back to the renderer window
         mainWindow.webContents.send('ffmpeg-progress', { ratio: progress.percent / 100, message: `Trimming... ${Math.round(progress.percent || 0)}%` });
      })
      .save(outputPath);
  });
});

// Handle video merging with native FFmpeg
ipcMain.handle('merge-videos', async (event, { clipPaths, outputFileName }) => {
    const outputPath = getTempPath(outputFileName);
    return new Promise((resolve, reject) => {
        const command = ffmpeg();
        clipPaths.forEach(clip => command.input(clip));

        command
            .on('end', () => resolve(outputPath))
            .on('error', (err) => reject(err))
            .on('progress', (progress) => {
                mainWindow.webContents.send('ffmpeg-progress', { ratio: progress.percent / 100, message: `Merging... ${Math.round(progress.percent || 0)}%` });
            })
            .mergeToFile(outputPath, os.tmpdir());
    });
});


// Helper to calculate duration from HH:MM:SS timecodes
function timeToSeconds(time) {
  const parts = time.split(':').map(parseFloat);
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function calculateDuration(start, end) {
  const duration = timeToSeconds(end) - timeToSeconds(start);
  return duration > 0 ? duration : 0;
}
