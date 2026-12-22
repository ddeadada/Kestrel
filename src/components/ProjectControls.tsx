import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, Folder, FolderOpen, Monitor, Plug, ShieldCheck, X, Zap } from 'lucide-react';
import { projectName } from '../projectName';
import type { AgentMode } from '../types';

const modes = {
  review:{icon:ShieldCheck, label:'С проверкой', note:'Каждая правка и команда требуют подтверждения.'},
  read:{icon:Eye, label:'Только чтение', note:'Агент изучает файлы. Запись и команды отключены.'},
  auto:{icon:Zap, label:'Автозапись', note:'Агент сохраняет правки сразу. Удаление и команды требуют подтверждения.'},
};

interface Props {
  mode:AgentMode; setMode:(v:AgentMode)=>void;
  workspace:string; setWorkspace:(value:string)=>void;
  recent:string[];
  computer:boolean; setComputer:(v:boolean)=>void;
  mcp:boolean; setMcp:(v:boolean)=>void;
  disabled:boolean; folderOpen:boolean; setFolderOpen:(open:boolean)=>void;
}

export function ProjectControls({mode,setMode,workspace,setWorkspace,computer,setComputer,mcp,setMcp,disabled,recent,folderOpen,setFolderOpen}:Props) {
  const [settings,setSettings]=useState(false);
  const [draft,setDraft]=useState<string|null>(null);
  const [error,setError]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const pick=(window as unknown as {kestrelDesktop?:{pickFolder?:()=>Promise<string|null>}}).kestrelDesktop?.pickFolder;
  const {icon:Icon,label,note}=modes[mode];
  const expanded=folderOpen||settings;
  const projects=recent.filter(p=>p!==workspace).slice(0,4);
  const close=()=>{setSettings(false);setFolderOpen(false);setDraft(null);setError('');};
  useEffect(()=>{
    if(expanded){
      dialog.current?.showModal();
      if(folderOpen)dialog.current?.querySelector('input')?.select();
    }
    else dialog.current?.close();
  },[expanded,folderOpen]);
  const choose=(value:string)=>{
    const path=value.trim().replace(/^"|"$/g,'');
    if(!path)return;
    if(path!==workspace)setWorkspace(path);
    close();
  };
  const browse=async()=>{
    try {
      const result=await pick?.();
      if(result)choose(result);
    } catch {
      setFolderOpen(true);
      setError('Не удалось открыть список папок. Вставьте путь вручную.');
    }
  };
  return <>
    <div className="project-bar">
      <button type="button" className="project-pick" data-empty={!workspace} disabled={disabled}
        onClick={()=>setFolderOpen(true)}
        title={workspace||'Выбрать папку проекта'} aria-haspopup="dialog">
        <FolderOpen size={17}/><span>{workspace?projectName(workspace):'Выбрать проект'}</span><ChevronDown size={14}/>
      </button>
      <button type="button" className="project-policy" data-mode={mode} disabled={disabled} onClick={()=>setSettings(true)}
        title={note} aria-haspopup="dialog">
        <Icon size={16}/><span>{label}</span>
        {mode!=='read' && computer && <Monitor size={14}/>}
        {mode!=='read' && mcp && <Plug size={14}/>}
        <ChevronDown size={14}/>
      </button>
    </div>
    <dialog ref={dialog} className="project-dialog" aria-label={folderOpen?'Папка проекта':'Разрешения агента'}
      onCancel={close} onClick={e=>{if(e.target===dialog.current)close();}}>
      <div>
        <header><h2>{folderOpen?'Папка проекта':'Разрешения агента'}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label="Закрыть"><X size={18}/></button>
        </header>
        {folderOpen ? <>
          <p>Агент работает с файлами этой папки. Прочитанные фрагменты получит выбранная модель.</p>
          {pick && <button className="browse-project" type="button" onClick={browse}><FolderOpen size={17}/>Открыть папку на компьютере</button>}
          <form onSubmit={e=>{e.preventDefault();choose(draft??workspace);}}>
            <input aria-label="Папка проекта" value={draft??workspace} onChange={e=>setDraft(e.target.value)}
              placeholder="Полный путь к папке" spellCheck={false} autoFocus/>
            <button type="submit" className="btn-primary" disabled={!(draft??workspace).trim()}>Выбрать</button>
          </form>
          {error && <p role="alert">{error}</p>}
          {!!projects.length && <section>
            <h3>Недавние проекты</h3>
            {projects.map(p=><button type="button" key={p} className="project-row" title={p} onClick={()=>choose(p)}>
              <Folder size={17}/><span>{projectName(p)}<small>{p}</small></span>
            </button>)}
          </section>}
        </> : <>
          <section aria-label="Режим работы агента">
            {(Object.keys(modes) as AgentMode[]).map(id=>{
              const option=modes[id];
              return <button type="button" className="project-row" key={id} aria-pressed={mode===id} onClick={()=>{
                setMode(id);
                if(id==='read'){setComputer(false);setMcp(false);}
              }}>
                <option.icon size={18}/><span>{option.label}<small>{option.note}</small></span>{mode===id && <Check size={17}/>}
              </button>;
            })}
          </section>
          {mode!=='read' && <section>
            <h3>Дополнительный доступ</h3>
            <label><Monitor size={16}/>Компьютер и снимки экрана<input type="checkbox" checked={computer} onChange={e=>setComputer(e.target.checked)}/></label>
            <label><Plug size={16}/>Запуск серверов MCP<input type="checkbox" checked={mcp} onChange={e=>setMcp(e.target.checked)}/></label>
            <p>Каждое действие на компьютере и вызов инструмента MCP требуют подтверждения.</p>
          </section>}
          <footer><button type="button" className="btn-primary" onClick={close}>Готово</button></footer>
        </>}
      </div>
    </dialog>
  </>;
}

