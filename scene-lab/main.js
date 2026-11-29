// Scene Lab as its own desktop app (Electron). No local server needed: the page and its files are
// served from inside the app through a private "lab://" scheme, so ES modules, the importmap and
// the drawings' canvas reads all work offline. Kept separate from Lumen's main process so it can be
// folded into Lumen later as one more window.
const { app, BrowserWindow, protocol, net, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..'); // the repo root (or the packaged app folder)
const PAGE = 'lab://app/scripts/scene-evolve-proto.html';

protocol.registerSchemesAsPrivileged([
  { scheme: 'lab', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

function serve() {
  protocol.handle('lab', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname);
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#000000', title: 'Scene Lab', show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL(PAGE);
}

const isMac = process.platform === 'darwin';
// Windows: Chrome's default WebGL path turns shaders into DirectX, which hangs on our big shaders
// (the page froze before its first frame). OpenGL compiles them quickly.
if (process.platform === 'win32') app.commandLine.appendSwitch('use-angle', 'gl');
Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(isMac ? [{ role: 'appMenu' }] : []),
  { label: 'View', submenu: [
    { role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' },
    { role: 'toggleDevTools' },
  ] },
  { role: 'windowMenu' },
]));

app.whenReady().then(() => {
  serve();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (!isMac) app.quit(); });
