import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const limit = 512 * 1024;
const privateName = /^(?:\.env(?:\..*)?|\.git|\.ssh|\.aws|\.gnupg|\.npmrc|\.netrc|id_rsa.*|id_ed25519.*|.*\.(?:pem|pfx|key|dpapi)|project-[a-f0-9]{64}\.memory(?:\..*)?|test-provider\.json|providers\.json|credentials\.json|users\.json|state\.json|mcp\.json)$/i;
const skip = new Set(['node_modules','dist','dist-electron','dist-friend','.venv','.next','coverage','__pycache__','target']);
const conflict = 'Файл изменился после чтения. Прочитайте его заново, чтобы не потерять правки.';
const fail = message => { throw new Error(message); };
const text = data => {
  if (typeof data !== 'string' || Buffer.byteLength(data)>limit || data.includes('\0')) fail('Поддерживаются текстовые файлы UTF-8 до 512 КБ.');
  return data;
};

export function workspace(input) {
  if (typeof input!=='string' || !path.isAbsolute(input) || !fs.statSync(input,{throwIfNoEntry:false})?.isDirectory()) {
    fail('Выберите существующую папку проекта.');
  }
  const root = fs.realpathSync.native(input);
  if (root.split(path.sep).some(part=>privateName.test(part)))fail('Эта папка закрыта для агента.');
  if (root===path.parse(root).root) fail('Выберите папку проекта внутри диска.');
  const known = new Map();
  const complete = new Set();

  function resolve(value) {
    if (typeof value !== 'string' || !value.trim() || value.includes('\0')) fail('Укажите путь в проекте.');
    if (path.isAbsolute(value) || /^[a-z]:/i.test(value)) fail('Укажите относительный путь в проекте.');
    if(fs.realpathSync.native(root)!==root)fail('Папка проекта изменилась.');
    const absolute = path.resolve(root,value);
    const rel = path.relative(root,absolute);
    if (path.isAbsolute(rel) || rel==='..' || rel.startsWith('..'+path.sep)) fail('Путь вне выбранного проекта.');
    let current=root;
    for(const part of rel.split(path.sep).filter(Boolean)){
      if (privateName.test(part) || /[:<>|?*]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)) fail('Этот файл закрыт для агента.');
      current=path.join(current,part);
      const stat=fs.lstatSync(current,{throwIfNoEntry:false});
      if(stat?.isSymbolicLink() || (stat?.isFile() && stat.nlink>1)) fail('Ссылки на другие файлы или папки недоступны.');
      if(stat && privateName.test(path.basename(fs.realpathSync.native(current)))) fail('Этот файл закрыт для агента.');
    }
    return { absolute, rel:rel.split(path.sep).join('/') };
  }

  function snapshot(file) {
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if(!stat)return null;
    if(!stat.isFile() || stat.nlink!==1 || stat.size>limit) fail('Нужен обычный текстовый файл до 512 КБ.');
    const bytes=fs.readFileSync(file);
    const content=text(bytes.toString('utf8'));
    if(!Buffer.from(content).equals(bytes))fail('Не удалось прочитать файл как UTF-8.');
    return content;
  }

  function browse(folder,query){
    const base=resolve(folder);
    const pending=[base.absolute],entries=[];
    const needle=query.replaceAll('\\','/').toLowerCase();
    let scanned=0,limited=false;
    outer: while(pending.length){
      const dir=pending.shift();
      let items;
      try{items=fs.readdirSync(dir,{withFileTypes:true});}
      catch(error){if(dir===base.absolute)throw error;continue;}
      for(const entry of items){
        if(++scanned>5000 || entries.length>=160){limited=true;break outer;}
        const directory=entry.isDirectory();
        if(entry.isSymbolicLink() || privateName.test(entry.name) ||
           (directory && skip.has(entry.name.toLowerCase())) || (!entry.isFile()&&!directory))continue;
        const full=path.join(dir,entry.name);
        if(needle && !directory && !path.relative(base.absolute,full).replaceAll('\\','/').toLowerCase().includes(needle))continue;
        try{
          const {rel}=resolve(path.relative(root,full));
          if(needle && directory)pending.push(full);
          else entries.push({path:rel,directory});
        }catch{ /* Match workspace read restrictions even for search results. */ }
      }
    }
    entries.sort((a,b)=>Number(b.directory)-Number(a.directory)||a.path.localeCompare(b.path,'ru',{numeric:true}));
    return {entries,limited};
  }

  function inspect(tool,args) {
    if(tool==='read_file'){
      const {absolute}=resolve(args.path);
      const raw=snapshot(absolute);
      if(raw===null)fail('Файл не найден.');
      known.set(absolute,raw);
      complete.delete(absolute);
      if(!args.startLine && !args.endLine && raw.length<=14000)complete.add(absolute);
      if(args.startLine || args.endLine){
        const lines=raw.split(/\r?\n/);
        const start=Math.max(1,Number(args.startLine)||1);
        const end=Math.min(lines.length,Number(args.endLine)||lines.length);
        if(start>end)fail('Нет строк в этом диапазоне.');
        return lines.slice(start-1,end).map((line,i)=>(start+i)+': '+line).join('\n');
      }
      return raw || '(пустой файл)';
    }
    const dir=resolve(args.path || '.').absolute;
    const q=String(args.query||'').trim().toLowerCase();
    if(tool!=='list_dir' && !q)fail('Нужна строка поиска.');
    const hits=[],pending=[dir];
    let scanned=0,bytes=0;
    while(pending.length){
      const folder=pending.shift();
      for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
        if(++scanned>4000 || hits.length>=80 || bytes>12*1024*1024) return hits.join('\n')+'\nДостигнут лимит. Уточните папку или запрос.';
        if(entry.isSymbolicLink() || privateName.test(entry.name)) continue;
        const full=path.join(folder,entry.name);
        let item;
        try { item=resolve(path.relative(root,full)); } catch { continue; }
        if(tool==='list_dir'){hits.push(entry.name+(entry.isDirectory()?'/':''));continue;}
        if(entry.isDirectory()){if(!skip.has(entry.name))pending.push(full);continue;}
        if(!entry.isFile())continue;
        if(tool==='find_files'){if(item.rel.toLowerCase().includes(q)) hits.push(item.rel);continue;}
        try {
          const content=snapshot(full);
          bytes+=Buffer.byteLength(content);
          const lines=content.split(/\r?\n/);
          for(let n=0;n<lines.length && hits.length<80;n++)if(lines[n].toLowerCase().includes(q))hits.push(item.rel+':'+(n+1)+': '+lines[n].trim().slice(0,200));
        } catch { /* skip binary files */ }
      }
    }
    return hits.join('\n') || (tool==='list_dir'?'Папка пуста.':'Совпадений нет.');
  }

  function propose(tool,args) {
    const {absolute,rel}=resolve(args.path);
    const before=snapshot(absolute);
    if(known.has(absolute) && known.get(absolute)!==before) fail(conflict);
    if(tool!=='write_file' && before===null)fail('Файл не найден.');
    let after=null;
    if(tool==='write_file') {
      if(before!==null && !known.has(absolute))fail('Сначала прочитайте существующий файл через read_file.');
      if(before!==null && (!complete.has(absolute)||before.length>14000))fail('Модель получила только часть исходного текста. Используйте edit_file для точечной правки.');
      after=text(args.content);
      if(before?.includes('\r\n') && !after.includes('\r\n'))after=text(after.replaceAll('\n','\r\n'));
    } else if(tool==='edit_file'){
      const adapt=s=>before.includes('\r\n') ? text(s).replace(/\r?\n/g,'\r\n') : text(s);
      const target=adapt(args.target);
      const index=before.indexOf(target);
      if(!target || index<0) fail('Фрагмент не найден. Прочитайте актуальную версию файла.');
      if(before.indexOf(target,index+1)>=0)fail('Найдено несколько совпадений. Добавьте соседние строки.');
      after=text(before.slice(0,index)+adapt(args.replacement)+before.slice(index+target.length));
    } else if(tool!=='delete_file')fail('Неизвестная операция.');
    if(before===after)fail('Изменений нет.');
    return {id:crypto.randomUUID(),workspace:root,path:rel,kind:before===null?'create':after===null?'delete':'edit',before:before??'',after:after??'',status:'pending'};
  }

  function commit(edit,undo=false) {
    const {absolute,rel}=resolve(edit.path);
    if(!['edit','create','delete'].includes(edit.kind) || edit.workspace!==root)fail('Не совпадает рабочая папка или тип правки.');
    const a=edit.kind==='create'?null:text(edit.before);
    const b=edit.kind==='delete'?null:text(edit.after);
    const expected=undo?b:a;
    const replacement=undo?a:b;
    if(snapshot(absolute)!==expected)fail(conflict);
    if(replacement===null)fs.unlinkSync(absolute);
    else {
      const dir=path.dirname(absolute);
      fs.mkdirSync(dir,{recursive:true});
      resolve(rel);
      const tmp=path.join(dir,'.kestrel-'+crypto.randomUUID()+'.tmp');
      try{
        fs.writeFileSync(tmp,replacement,{flag:'wx',mode:fs.statSync(absolute,{throwIfNoEntry:false})?.mode ?? 0o644});
        if(snapshot(absolute)!==expected)fail(conflict);
        if(expected===null) fs.linkSync(tmp,absolute);
        else fs.renameSync(tmp,absolute);
      }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
    }
    known.set(absolute,replacement);
    if(edit.kind==='create' && replacement!==null)complete.add(absolute);
    if(replacement===null || replacement.length>14000)complete.delete(absolute);
    return replacement===null?'Удалён файл '+rel:'Сохранён файл '+rel+' ('+Buffer.byteLength(replacement)+' байт)';
  }

  function checks(custom) {
    if(custom?.trim())return [custom.trim()];
    const commands=[];
    const pkg=snapshot(resolve('package.json').absolute);
    if(pkg){
      const scripts=JSON.parse(pkg.replace(/^\uFEFF/,'')).scripts;
      for(const name of ['test','build','lint'])if(scripts?.[name] && !scripts[name].includes('no test specified'))commands.push((process.platform==='win32'?'npm.cmd':'npm')+' run '+name);
    }
    if(['pyproject.toml','pytest.ini'].some(f=>fs.existsSync(resolve(f).absolute)))commands.push('python -m pytest');
    return commands;
  }
  // Simulate every transition first, including consecutive edits to the same file.
  function restore(edits,undo) {
    if(!Array.isArray(edits)||!edits.length||edits.length>40||typeof undo!=='boolean')fail('Некорректная контрольная точка.');
    const ordered=undo?[...edits].reverse():edits;
    const files=new Map();
    for(const edit of ordered){
      if(edit.workspace!==root || !['create','delete','edit'].includes(edit.kind))fail('Проверьте папку и тип правки.');
      const {absolute,rel}=resolve(edit.path);
      const key=process.platform==='win32'?absolute.toLowerCase():absolute;
      if(!files.has(key)){
        const current=snapshot(absolute);
        files.set(key,{path:rel,first:current,last:current});
      }
      const file=files.get(key);
      const before=edit.kind==='create'?null:text(edit.before);
      const after=edit.kind==='delete'?null:text(edit.after);
      if(file.last!==(undo?after:before))fail(rel+' — версия на диске не совпадает. Операция отменена, файлы не изменены.');
      file.last=undo?before:after;
    }
    const written=[];
    try{
      for(const file of files.values()){
        if(file.first===file.last)continue;
        const change={path:file.path,workspace:root,before:file.first??'',after:file.last??'',
          kind:file.first===null?'create':file.last===null?'delete':'edit'};
        commit(change);
        written.push(change);
      }
    } catch(error){
      const conflicts=[];
      for(const change of written.reverse()){
        try{commit(change,true);}catch{conflicts.push(change.path);}
      }
      if(conflicts.length)fail('Не все файлы удалось восстановить. Проверьте '+conflicts.join(', '));
      throw error;
    }
    return {files:written.length};
  }

  // The index uses the same path and file checks as read_file without marking files as read.
  async function inventory(signal) {
    const queue=['.'],files=[];
    let visited=0,limited=false;
    while(queue.length){
      const name=queue.shift();
      let items;
      try{items=fs.readdirSync(resolve(name).absolute,{withFileTypes:true});}
      catch{limited=true;continue;}
      for(const item of items){
        if(++visited%64===0)await new Promise(done=>setImmediate(done));
        signal?.throwIfAborted();
        if(visited>5500||files.length>=2400)return {files,limited:true};
        if(item.isSymbolicLink()||privateName.test(item.name)||skip.has(item.name.toLowerCase()))continue;
        try{
          const {absolute,rel}=resolve(path.join(name,item.name));
          if(item.isDirectory()){queue.push(rel);continue;}
          if(!item.isFile())continue;
          const stat=fs.statSync(absolute);
          if(stat.size<=limit)files.push({path:rel,size:stat.size,stamp:[stat.mtimeMs,stat.ctimeMs,stat.size].join('/')});
        }catch{ /* inaccessible file */ }
      }
    }
    return {files,limited};
  }
  function source(file){return snapshot(resolve(file).absolute);}

  function restrictReplacement(file) {
    complete.delete(resolve(file).absolute);
  }
  return {root,restore,inventory,source,browse, inspect, propose, commit, checks, restrictReplacement};
}

export const childEnv = () => Object.fromEntries(Object.entries(process.env)
  .filter(([name])=>!/(API_KEY|AUTH_SECRET|TOKEN|PASSWORD|ELECTRON_RUN_AS_NODE|KESTREL_)/i.test(name)));
export function runCommand(command, cwd, signal, timeout=90000, progress) {
  signal.throwIfAborted();
  const windows=process.platform==='win32';
  const program=windows?path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'):'/bin/sh';
  const args=windows?['-NoProfile','-NonInteractive','-Command',
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $ErrorActionPreference='Stop'; "+command+
    '\nif ($LASTEXITCODE) {exit $LASTEXITCODE}']:['-c',command];
  return new Promise((resolve,reject)=>{
    const child=spawn(program,args,{cwd,env:childEnv(),windowsHide:true,stdio:['ignore','pipe','pipe'],detached:!windows});
    let log='',timedOut=false;
    let update;
    function publish(){
      update=undefined;
      if(!signal.aborted && progress)progress(log);
    }
    for(const channel of [child.stdout,child.stderr]){
      channel.setEncoding('utf8');
      channel.on('data',data=>{
        log=(log+data).slice(-8000);
        if(progress && !update)update=setTimeout(publish,120);
      });
    }
    const stop=()=>{
      if(!child.pid || child.exitCode!==null)return;
      if(windows)spawn(path.join(process.env.SystemRoot,'System32','taskkill.exe'),['/pid',String(child.pid),'/t','/f'],{windowsHide:true,stdio:'ignore'}).on('error',()=>child.kill()).once('exit',code=>{if(code && child.exitCode===null)child.kill();});
      else {try{process.kill(-child.pid,'SIGTERM');}catch{child.kill();}}
    };
    const timer=setTimeout(()=>{timedOut=true;stop();},timeout);
    signal.addEventListener('abort',stop,{once:true});
    child.once('error',reject);
    child.once('close',code=>{
      clearTimeout(timer);
      if(update){clearTimeout(update);publish();}
      signal.removeEventListener('abort',stop);
      if(signal.aborted)return reject(signal.reason);
      if(timedOut)return reject(Error('Истекло время выполнения команды.'));
      if(code!==0)return reject(Error('Код выхода '+code+'\n'+log.trim()));
      resolve(log.trim() || 'Выполнено без вывода.');
    });
  });
}
