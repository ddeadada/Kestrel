import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const caches=new Map();
const ext=['.ts','.tsx','.js','.jsx','.mjs','.cjs','.py','.json','.css','.vue','.svelte','.scss','.html','.md','.go','.rs','.java','.cs','.gd','.toml','.yaml','.yml'];
const posix=path.posix;

function analyse(file,source){
  const imports=new Set(),symbols=new Set();
  if(!source)return {imports:[],symbols:[]};
  const python=file.endsWith('.py');
  const links=python?/^\s*(?:from|import)\s+([.\w]+)/gm:
    /(?:\bfrom\s*|\b(?:require|import)\s*\(?\s*|@import\s+)["'](\.[^"'\r\n]{1,200})["']/g;
  for(const match of source.matchAll(links)){
    const value=match[1];
    if(python){
      const dots=value.match(/^\.+/)?.[0].length||0;
      imports.add(posix.join(dots?posix.dirname(file):'.','../'.repeat(Math.max(0,dots-1)),value.slice(dots).replaceAll('.','/')));
    }else imports.add(posix.join(posix.dirname(file),value));
    if(imports.size>=60)break;
  }
  for(const match of source.matchAll(/^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function|class|type|interface|def|const|fn|func|struct|enum)\s+([A-Za-z_$][\w$]{0,80})/gm)){
    symbols.add(match[1]);
    if(symbols.size>=40)break;
  }
  return {imports:[...imports],symbols:[...symbols]};
}

export async function buildIndex(project,signal){
  const {files,limited}=await project.inventory(signal);
  const previous=caches.get(project.root),next=new Map(),rows=[];
  const names=new Set(files.map(f=>f.path));
  let budget=12*1024*1024,partial=limited;
  for(const file of files){
    if(rows.length%64===0)await new Promise(resolve=>setImmediate(resolve));
    signal?.throwIfAborted();
    const extension=posix.extname(file.path).toLowerCase();
    let data;
    if(ext.includes(extension)){
      if(file.size>budget)partial=true;
      else {
        budget-=file.size;
        data=previous?.get(file.path);
        if(data?.stamp!==file.stamp){
          try {data={stamp:file.stamp,...analyse(file.path,project.source(file.path))};}
          catch {data=null;}
        }
        if(data)next.set(file.path,data);
      }
    }
    const dependencies=[];
    for(const ref of data?.imports||[]){
      const options=[ref,...ext.map(e=>ref+e),...ext.map(e=>ref+'/index'+e),ref+'/__init__.py'];
      if(ref.endsWith('.js'))options.push(ref.slice(0,-3)+'.ts',ref.slice(0,-3)+'.tsx');
      const target=options.find(p=>names.has(p));
      if(target && !dependencies.includes(target))dependencies.push(target);
    }
    rows.push({path:file.path,symbols:data?.symbols||[],dependencies});
  }
  caches.delete(project.root);
  caches.set(project.root,next);
  if(caches.size>5)caches.delete(caches.keys().next().value);
  let checks=[];
  try{checks=project.checks();}catch{ /* Invalid manifests are left for the agent to diagnose. */ }
  return {files:rows,limited:partial,checks};
}

export const indexTool={type:'function',function:{
  name:'project_index',description:'Найти по относительному пути или имени функции/класса. Показывает локальные зависимости и потребителей. Перед правкой читай исходник.',
  parameters:{type:'object',properties:{query:{type:'string',description:'Имя файла, папки или символа. Пустая строка для обзора.'}},required:['query']}
}};
export function lookup(index,query=''){
  const q=String(query).toLowerCase().trim();
  const score=file=>file.path.toLowerCase()===q?0:file.symbols.some(s=>s.toLowerCase()===q)?1:2;
  const matches=index.files.filter(f=>f.path.toLowerCase().includes(q)||f.symbols.some(s=>s.toLowerCase().includes(q))).sort((a,b)=>score(a)-score(b));
  const result=matches.slice(0,20).map(file=>({
    ...file,usedBy:index.files.filter(f=>f.dependencies.includes(file.path)).slice(0,15).map(f=>f.path)
  }));
  return JSON.stringify({matches:matches.length,limited:index.limited,checks:index.checks,files:result});
}

export function projectMemory(dir,root,userId){
  const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
  const name=digest(JSON.stringify([userId,process.platform==='win32'?root.toLowerCase():root]));
  const file=path.join(dir,'project-'+name+'.memory');
  function load(){
    const note=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
    return {note,version:digest(note)};
  }
  function save(note,version){
    if(typeof note!=='string'||note.length>4000)throw Error('Максимум 4 000 символов.');
    if(load().version!==version)throw Error('Память изменилась в другом окне. Обновите проект перед сохранением.');
    if(!note.trim()){if(fs.existsSync(file))fs.unlinkSync(file);return load();}
    const tmp=file+'.'+crypto.randomUUID()+'.tmp';
    try{fs.writeFileSync(tmp,note,{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}
    finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
    return load();
  }
  return {load,save};
}

// Track executed tools rather than the model's description of its own work.
export function verification(enabled){
  let dirty=false,declined=false,failed=false,retries=0,checks=0,lastArgs={};
  return {
    record(name,args,status){
      if(['edit_file','write_file','delete_file'].includes(name)&&status==='done'){
        dirty=true;
        failed=false;
      }
      const test=name==='verify_project'||(name==='run_command' && /(?:\b(?:test|lint|build|pytest|check|vitest|jest)\b|--test)/i.test(args?.command||''));
      if(!test)return;
      if(status==='skipped'){declined=true;failed=false;return;}
      if(!dirty && !failed && status!=='done')return;
      checks++;
      dirty=false;
      failed=status==='error';
      lastArgs=typeof args?.command==='string' && args.command.trim()?{command:args.command}:{};
    },
    next(project){
      if(!enabled || declined || checks>=3)return;
      if(failed && retries<2){
        retries++;
        failed=false;
        return {repair:retries};
      }
      if(!dirty)return;
      try{
        if(project.checks(lastArgs.command).length)return {args:lastArgs};
      }catch{ /* malformed package */ }
    }
  };
}

