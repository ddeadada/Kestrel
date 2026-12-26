import { CodeSearch } from './CodeSearch';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Check, ChevronRight, FileCode2, Folder, FolderOpen, GitFork, LoaderCircle, PanelRightClose, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { projectName } from '../projectName';
import './desk.css';

type FileInfo={path:string;symbols:string[];dependencies:string[]};
type Index={files:FileInfo[];limited:boolean;checks:string[];note:string;version:string};
type Props={
  studio:boolean;activeFile:string;openFile:(path:string,line?:number)=>void;ask:(text:string)=>void;
  root:string; close:()=>void; attach:(path:string)=>void; refresh:number;
  autoCheck:boolean; setAutoCheck:(value:boolean)=>void; busy:boolean; readOnly:boolean;
};
async function post(route:string,body:object,signal?:AbortSignal){
  const res=await fetch('/api/agent/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Не удалось открыть проект');
  return data;
}

function treeRows(files:FileInfo[],folder:string,query:string){
  const q=query.toLowerCase().trim();
  const prefix=folder?folder+'/':'';
  const dirs=new Set<string>(),rows:string[]=[];
  for(const file of files){
    if(q){
      if(file.path.toLowerCase().includes(q)||file.symbols.some(s=>s.toLowerCase().includes(q)))rows.push(file.path);
    }else if(file.path.startsWith(prefix)){
      const part=file.path.slice(prefix.length).split('/');
      if(part.length===1)rows.push(file.path);
      else dirs.add(prefix+part[0]+'/');
    }
  }
  return [...Array.from(dirs).sort(),...rows.sort()];
}

export function ProjectDesk({root,studio,activeFile,openFile,ask,close,attach,refresh,autoCheck,setAutoCheck,busy,readOnly}:Props){
  const [index,setIndex]=useState<Index>();
  const [loading,setLoading]=useState(true);
  const [revision,setRevision]=useState(0);
  const [page,setPage]=useState<'files'|'memory'|'code'>('files');
  const [error,setError]=useState('');
  const [selected,select]=useState('');
  const [folder,setFolder]=useState('');
  const [query,search]=useState('');
  const [draft,setDraft]=useState<string>();
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [version,setVersion]=useState('');
  const list=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const abort=new AbortController();
    const timer=setTimeout(()=>{
      setLoading(true);
      post('index',{workspacePath:root},abort.signal).then(data=>{
        if(abort.signal.aborted)return;
        setIndex(data);
        setError('');
      }).catch(e=>{if(!abort.signal.aborted)setError(e.message);})
        .finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    },180);
    return ()=>{clearTimeout(timer);abort.abort();};
  },[root,refresh,revision]);

  async function save(){
    if(!index || draft===undefined)return;
    setSaving(true);
    try{
      const data=await post('memory',{workspacePath:root,note:draft,version});
      setIndex(prev=>prev?{...prev,...data}:prev);
      setDraft(undefined);
      setSaved(true);
      setError('');
    }catch(e){setError(e instanceof Error?e.message:'Ошибка сохранения');}
    finally{setSaving(false);}
  }
  const files=index?.files||[];
  const item=!studio&&files.find(f=>f.path===selected);
  const usedBy=item?files.filter(f=>f.dependencies.includes(item.path)).map(f=>f.path):[];
  const rows=treeRows(files,folder,query);
  function open(path:string){
    select(path);
    list.current?.scrollTo(0,0);
  }
  function browse(dir:string){
    setFolder(dir);
    search('');
    open('');
  }
  const text=draft??index?.note??'';
  return <aside className="project-desk" aria-label="Рабочая область проекта">
    <header>
      <FolderOpen size={18}/><strong title={root}>{projectName(root)}</strong>
      <button type="button" className="icon-btn" title="Обновить индекс" disabled={loading||saving} onClick={()=>setRevision(n=>n+1)}>
        {loading?<LoaderCircle size={16} className="busy-icon"/>:<RefreshCw size={15}/>}
      </button>
      <button type="button" className="icon-btn" title="Закрыть панель проекта" onClick={close}><PanelRightClose size={16}/></button>
    </header>
    <nav>
      <button type="button" aria-pressed={page==='files'} onClick={()=>setPage('files')}><GitFork size={15}/>Структура</button>
      <button type="button" aria-pressed={page==='code'} onClick={()=>setPage('code')}><Search size={15}/>Код</button>
      <button type="button" aria-pressed={page==='memory'} onClick={()=>setPage('memory')}><BookOpen size={15}/>Память{draft!==undefined?' •':''}</button>
    </nav>
    {error && <p role="alert">{error}</p>}
    {page==='code'?<CodeSearch root={root} refresh={refresh+revision} busy={busy} openFile={openFile} ask={ask}/>:
    page==='memory'?<div className="desk-memory">
      <h3>Заметки проекта</h3>
      <p>Сохранённые заметки доступны во всех чатах этой папки. Kestrel передаёт их модели при запуске задачи.</p>
      <textarea aria-label="Заметки проекта" disabled={!index||saving} maxLength={4000} value={text}
        placeholder={'Например, где находятся общие компоненты, как запускать тесты и какие файлы оставлять без изменений.'}
        onChange={event=>{
          if(draft===undefined)setVersion(index?.version||'');
          setDraft(event.target.value);
          setSaved(false);
        }}/>
      <div className="memory-meta"><span>{text.length} / 4000</span>{saved && <span role="status"><Check size={14}/>Сохранено</span>}</div>
      <div className="memory-actions">
        {draft!==undefined && <button type="button" disabled={saving} onClick={()=>{setDraft(undefined);setError('');}}>Сбросить</button>}
        <button type="button" className="btn-primary" disabled={draft===undefined||saving||loading} onClick={save}>
          {draft!==undefined&&!text.trim()&&index?.note?'Очистить память':'Сохранить'}
        </button>
      </div>
      <p>Хранятся на этом компьютере. Не добавляйте пароли и ключи.</p>
    </div>:<>
      <label className="desk-search"><Search size={15}/>
        <input aria-label="Поиск в индексе" placeholder="Файл или функция" value={query} onChange={e=>{search(e.target.value);open('');}}/>
        {query && <button title="Очистить поиск" onClick={()=>search('')}><X size={14}/></button>}
      </label>
      <div className="desk-summary">
        {folder || item?<button onClick={()=>item?open(''):browse(folder.split('/').slice(0,-1).join('/'))}>
          <ChevronRight size={14}/>{item?'Назад к списку':folder}</button>:
          <span>{index?'Файлов в индексе · '+files.length:'Индексация…'}</span>}
        {index?.limited && <span title="Достигнут лимит обхода или часть файлов недоступна">Частично</span>}
      </div>
      <div className="desk-list" ref={list}>
        {item?<div className="desk-file">
          <h3>{item.path}</h3>
          <button type="button" className="btn-secondary" onClick={()=>attach(item.path)} disabled={busy}>@ Указать в сообщении</button>
          <button type="button" className="btn-secondary" onClick={()=>openFile(item.path)}>Открыть в редакторе</button>
          {item.symbols.length>0 && <><h4>Объявления</h4><div className="desk-symbols">{item.symbols.map(s=><code key={s}>{s}</code>)}</div></>}
          <h4><ArrowUpRight size={14}/>Импортирует · {item.dependencies.length}</h4>
          {item.dependencies.map(p=><button type="button" className="desk-link" key={p} onClick={()=>open(p)}>{p}</button>)}
          <h4><ArrowDownLeft size={14}/>Используют · {usedBy.length}</h4>
          {usedBy.map(p=><button type="button" className="desk-link" key={p} onClick={()=>open(p)}>{p}</button>)}
          <p>Видны распознанные локальные импорты. Динамические связи могут отсутствовать.</p>
        </div>:rows.map(path=>{
          const dir=path.endsWith('/');
          return <button type="button" key={path} className="desk-entry" aria-current={studio&&activeFile===path} title={path} onClick={()=>dir?browse(path.slice(0,-1)):studio?openFile(path):open(path)}>
            {dir?<Folder size={16}/>:<FileCode2 size={16}/>}
            <span>{projectName(path)}{query && path.includes('/') && <small>{path.slice(0,path.lastIndexOf('/'))}</small>}</span>
            {dir && <ChevronRight size={14}/>}
          </button>;
        })}
        {!item && !loading && !rows.length && <p>{query?'Ничего не найдено':'Нет доступных файлов'}</p>}
      </div>
      <footer>
        <label><ShieldCheck size={16}/>Проверка правок
          <input type="checkbox" aria-label="Проверять после правок" checked={!readOnly&&autoCheck} disabled={busy||readOnly} onChange={e=>setAutoCheck(e.target.checked)}/>
        </label>
        {readOnly?<p>В режиме чтения команды отключены.</p>:<>
          {!!index?.checks.length && <div>{index.checks.map(cmd=><code key={cmd}>{cmd}</code>)}</div>}
          <p>{autoCheck?'После правок агент предложит доступные проверки. Команды требуют подтверждения.':'Автоматическая проверка выключена. Агент по-прежнему может предложить команду.'}</p>
        </>}
      </footer>
    </>}
  </aside>;
}

