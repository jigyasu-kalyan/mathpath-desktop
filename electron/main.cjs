const { app, BrowserWindow, dialog, ipcMain, Notification, shell } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const STORE_FILE = () => path.join(app.getPath('userData'), 'mathpath-store.json');

function readStore() {
  try {
    const file = STORE_FILE();
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    console.warn('Failed to read desktop store:', err.message);
    return {};
  }
}

function writeStore(data) {
  try {
    const file = STORE_FILE();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.warn('Failed to write desktop store:', err.message);
    return false;
  }
}

function isDevServerUp(url = 'http://127.0.0.1:5173') {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.setTimeout(350, () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

let mainWindow = null;

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1260,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'MathPath — Personalized Mathematics Roadmap',
    backgroundColor: '#F6F7FB',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUp = !app.isPackaged && (await isDevServerUp());
  if (devUp) {
    await mainWindow.loadURL('http://localhost:5173');
  } else {
    await mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerIpcHandlers() {
  ipcMain.handle('store:readAll', () => readStore());

  ipcMain.handle('store:writeKey', (_event, key, value) => {
    const current = readStore();
    current[key] = value;
    return writeStore(current);
  });

  ipcMain.handle('store:clear', () => writeStore({}));

  ipcMain.handle('dialog:pickImage', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Math Diagram or Handwritten Problem',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    });

    if (result.canceled || !result.filePaths?.length) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const ext = path.extname(filePath).slice(1).toLowerCase() || 'png';
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    const bytes = fs.readFileSync(filePath);
    const dataUrl = `data:image/${mime};base64,${bytes.toString('base64')}`;

    return {
      canceled: false,
      fileName: path.basename(filePath),
      localPath: filePath,
      dataUrl,
    };
  });

  ipcMain.handle('notify:show', (_event, { title, body, topicId, domainId }) => {
    if (!Notification.isSupported()) {
      return { shown: false, reason: 'OS notifications unsupported' };
    }
    const notif = new Notification({
      title: title || 'MathPath Study Nudge',
      body: body || 'Jump back into your personalized math roadmap.',
    });
    notif.on('click', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
        mainWindow.webContents.send('app:deepLink', { topicId, domainId });
      }
    });
    notif.show();
    return { shown: true };
  });

  ipcMain.handle('shell:openExternal', async (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('app:getInfo', () => ({
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    appVersion: app.getVersion(),
    userDataPath: app.getPath('userData'),
    storeFile: STORE_FILE(),
  }));
}

app.whenReady().then(async () => {
  registerIpcHandlers();
  await createWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
