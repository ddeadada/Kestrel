const { app, BrowserWindow, shell, ipcMain, dialog } = require('electron');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

// Keep public installations separate from development and private test profiles.
const publicBuild = require('../package.json').kestrelPublic === true;
const testProfile = !publicBuild && require('node:fs').existsSync(path.join(__dirname,'..','server','test-provider.json'));
const port = publicBuild ? 8789 : testProfile ? 8788 : 8787;
const origin = 'http://localhost:' + port;
if (publicBuild) {
  const profile = path.join(app.getPath('appData'),'Kestrel');
  require('node:fs').mkdirSync(profile,{recursive:true});
  app.setPath('userData',profile);
}
if (testProfile) {
  const profile = path.join(app.getPath('appData'),'Kestrel-Test');
  require('node:fs').mkdirSync(profile, { recursive:true });
  app.setPath('userData',profile);
}
let mainWindow = null;
let serverProc = null;
const proof=require('node:crypto').randomUUID();
let verified=false;
const closeShells=require('./terminal.cjs')(()=>mainWindow,url=>{
  const page=new URL(url);
  return verified && page.origin===origin && page.pathname==='/' && page.searchParams.get('mode')==='app';
});

function checkServerReady() {
  return new Promise((resolve) => {
    const req = http.get(origin+'/api/health', (res) => {
      verified=!!serverProc && res.headers['x-kestrel-instance']===proof;
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureBackendRunning() {
  const alreadyUp = await checkServerReady();
  if (alreadyUp) {
    if (publicBuild) throw Error('Port in use');
    return;
  }

  const serverPath = path.join(__dirname, '..', 'server', 'index.mjs');
  const env = { ...process.env, ELECTRON_RUN_AS_NODE:'1', KESTREL_INSTANCE:proof, PORT:String(port) };
  if (publicBuild || testProfile) {
    env.KESTREL_DATA_DIR = path.join(app.getPath('userData'),'data');
    for (const key of Object.keys(env)) if (key.endsWith('_API_KEY')) delete env[key];
  }
  serverProc = spawn(process.execPath, [serverPath], {
    env,
    stdio: 'ignore',
    windowsHide: true,
  });

  serverProc.on('exit',()=>{verified=false;closeShells();});
  for (let i = 0; i < 75; i++) {
    if (await checkServerReady() && (!publicBuild || verified)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw Error('Не удалось запустить сервер Kestrel.');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#151720',
    autoHideMenuBar: true,
    title: 'Kestrel',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.ELECTRON_START_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadURL(origin+'/?mode=app');
  }

  mainWindow.webContents.on('will-prevent-unload',event=>{
    const action=dialog.showMessageBoxSync(mainWindow,{
      type:'question',buttons:['Остаться','Закрыть'],defaultId:0,cancelId:0,
      message:'Закрыть рабочую область?',detail:'Несохранённые изменения пропадут, открытые терминалы завершатся.',
    });
    if(action===1)event.preventDefault();
  });
  mainWindow.webContents.on('will-navigate',event=>event.preventDefault());
  mainWindow.webContents.on('did-start-navigation',(_event,_url,inPlace,main)=>{if(main && !inPlace)closeShells();});
  mainWindow.webContents.on('render-process-gone',closeShells);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    closeShells();
    mainWindow = null;
  });
}

if (publicBuild && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow?.isMinimized()) mainWindow.restore();
    mainWindow?.focus();
  });
  app.whenReady().then(start);
}

async function start() {
  ipcMain.handle('pick-folder', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Выберите рабочую папку для агента',
    });
    if (res.canceled || !res.filePaths?.length) return null;
    return res.filePaths[0];
  });

  if (!process.env.ELECTRON_START_URL) {
    try { await ensureBackendRunning(); } catch {
      dialog.showErrorBox('Kestrel', 'Не удалось запустить сервер Kestrel. Проверьте порт '+port+'.');
      serverProc?.kill();
      app.quit();
      return;
    }
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

app.on('window-all-closed', () => {
  if (serverProc) {
    serverProc.kill();
    serverProc = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
