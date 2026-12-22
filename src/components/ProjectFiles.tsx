import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronRight, FileCode2, Folder, LoaderCircle, Search, X } from 'lucide-react';
import { projectName } from '../projectName';

interface Entry {path:string;directory:boolean}
interface Result {folder:string;query:string;entries:Entry[];limited?:boolean;error?:string}
interface Props {root:string;onClose:()=>void;insert:(token:string)=>void}

export function ProjectFiles({root,onClose,insert}:Props) {
  const box=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [folder,setFolder]=useState('');
  const [query,setQuery]=useState('');
  const [index,setIndex]=useState(0);
  const [result,setResult]=useState<Result>();
  const current=result?.folder===folder && result.query===query?result:null;
  const rows=current?.entries||[];

  useEffect(()=>{
    const el=box.current!;
    el.showModal();
    input.current?.focus();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    const abort=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const response=await fetch('/api/agent/files',{
          method:'POST',headers:{'Content-Type':'application/json'},signal:abort.signal,
          body:JSON.stringify({workspacePath:root,folder:folder||'.',query})
        });
        const data=await response.json();
        if(!response.ok)throw Error(data.error||'Папка недоступна');
        if(!abort.signal.aborted)setResult({...data,query,folder});
      }catch(error){
        if(!abort.signal.aborted)setResult({query,folder,entries:[],error:error instanceof Error?error.message:'Ошибка чтения проекта'});
      }
    },query?140:0);
    return ()=>{clearTimeout(timer);abort.abort();};
  },[folder,query,root]);

  useEffect(()=>{
    box.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});
  },[index,current]);
  const enter=(path:string)=>{
    setFolder(path);
    setQuery('');
    setIndex(0);
    input.current?.focus();
  };
  const select=(item:Entry)=>{
    if(item.directory)enter(item.path);
    else {insert('@"'+item.path+'" ');onClose();}
  };
  const up=()=>enter(folder.split('/').slice(0,-1).join('/'));
  return <dialog ref={box} className="project-dialog project-files" aria-label="Файлы проекта" onCancel={onClose}
    onClick={e=>{if(e.target===box.current)onClose();}}>
    <div>
      <header><h2>Файлы проекта</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть"><X size={17}/></button>
      </header>
      <div className="files-root">
        <button type="button" title="На уровень выше" disabled={!folder} onClick={up}><ArrowUp size={15}/></button>
        <span title={root}>{projectName(root)}{folder && ' / '+folder}</span>
      </div>
      <div className="files-search"><Search size={16}/>
        <input ref={input} value={query} placeholder="Поиск по имени файла" aria-label="Поиск по имени файла"
          autoComplete="off" maxLength={150} spellCheck={false} onChange={e=>{setQuery(e.target.value);setIndex(0);}}
          onKeyDown={e=>{
            if(e.nativeEvent.isComposing)return;
            if(e.key==='Backspace' && !query && folder){e.preventDefault();up();return;}
            if(!rows.length)return;
            if(e.key==='ArrowDown'||e.key==='ArrowUp'){
              e.preventDefault();
              setIndex((index+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length);
            } else if(e.key==='Enter'){e.preventDefault();select(rows[index]);}
          }}/>
      </div>
      <div className="files-list" role="listbox" aria-label="Файлы и папки">
        {!current?<p><LoaderCircle size={16} className="busy-icon"/> Поиск…</p>:
          rows.length?rows.map((entry,i)=>
            <button type="button" key={entry.path} role="option" aria-selected={i===index} title={entry.path} onClick={()=>select(entry)}>
              {entry.directory?<Folder size={16}/>:<FileCode2 size={16}/>}
              <span>{projectName(entry.path)}
                {query && entry.path.includes('/') && <small>{entry.path.slice(0,entry.path.lastIndexOf('/'))}</small>}
              </span>
              {entry.directory && <ChevronRight size={14}/>}
            </button>
          ):<p>{current.error|| (query?'Совпадений нет':'Нет доступных файлов')}</p>}
      </div>
      {current?.limited && <p>Показана часть проекта. Уточните папку или запрос.</p>}
      <footer><button type="button" onClick={()=>{insert('@');onClose();}}>Вставить символ @</button><span>В сообщение попадёт только путь</span></footer>
    </div>
  </dialog>;
}

