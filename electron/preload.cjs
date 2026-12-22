const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kestrelDesktop', {
  isDesktop: true,
  terminal:{
    open:(id,root,cols,rows)=>ipcRenderer.invoke('terminal:open',id,root,cols,rows),
    input:(id,text)=>ipcRenderer.send('terminal:input',id,text),
    resize:(id,cols,rows)=>ipcRenderer.send('terminal:resize',id,cols,rows),
    close:id=>ipcRenderer.send('terminal:close',id),
    listen:(id,onData)=>{
      const receive=(_event,source,text,exit)=>{if(id===source)onData(text,exit);};
      ipcRenderer.on('terminal:event',receive);
      return ()=>ipcRenderer.removeListener('terminal:event',receive);
    }
  },
  platform: process.platform,
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
});
