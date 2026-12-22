const { ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

module.exports = function registerTerminal(getWindow, trusted) {
  const shells=new Map();
  function valid(event) {
    const win=getWindow();
    return win && !win.isDestroyed() && event.sender===win.webContents &&
      event.senderFrame===win.webContents.mainFrame && trusted(event.senderFrame.url);
  }
  function stop(id) {
    const shell=shells.get(id);
    shells.delete(id);
    try {shell?.kill();}catch { /* already stopped */ }
  }
  function size(value,max) {return Math.max(2,Math.min(max,Number.isInteger(value)?value:24));}

  ipcMain.handle('terminal:open',(event,id,root,cols,rows)=>{
    if(!valid(event)||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Для терминала нужен локальный сервер Kestrel. Перезапустите приложение.');
    if(shells.size>=6||shells.has(id))throw Error('Закройте один из открытых терминалов.');
    if(typeof root!=='string'||!/^[a-z]:[\\/]/i.test(root))throw Error('Выберите локальную папку.');
    const cwd=fs.realpathSync.native(root);
    if(!fs.statSync(cwd).isDirectory()||cwd===path.parse(cwd).root)throw Error('Выберите папку проекта.');
    const env=Object.fromEntries(Object.entries(process.env)
      .filter(([name])=>!/(API_KEY|AUTH_SECRET|TOKEN|PASSWORD|ELECTRON_|KESTREL_|NODE_OPTIONS)/i.test(name)));
    const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
    const shell=require('node-pty').spawn(exe,['-NoLogo','-NoProfile'],{
      cwd,env,cols:size(cols,500),rows:size(rows,200),name:'xterm-256color',useConpty:true,
    });
    shells.set(id,shell);
    const sender=event.sender;
    shell.onData(data=>{
      if(!sender.isDestroyed() && shells.has(id))sender.send('terminal:event',id,data);
    });
    shell.onExit(({exitCode})=>{
      if(shells.delete(id) && !sender.isDestroyed())sender.send('terminal:event',id,null,exitCode);
    });
  });
  ipcMain.on('terminal:input',(event,id,data)=>{
    if(valid(event)&&typeof data==='string'&&data.length<=65536){
      try{shells.get(id)?.write(data);}catch{stop(id);}
    }
  });
  ipcMain.on('terminal:resize',(event,id,cols,rows)=>{
    if(valid(event)){
      try{shells.get(id)?.resize(size(cols,500),size(rows,200));}catch{ /* exiting */ }
    }
  });
  ipcMain.on('terminal:close',(event,id)=>{if(valid(event))stop(id);});
  return ()=>{for(const id of shells.keys())stop(id);};
};

