import { useState } from 'react';
import { MessageSquarePlus, Check, ChevronRight, CircleAlert, CirclePause, Folder, LoaderCircle, ShieldCheck, ListChecks, X } from 'lucide-react';
import { projectName } from '../projectName';
import type { AgentApproval, AgentStep } from '../types';
import { DiffReviewCard } from './DiffReviewCard';
import './agent.css';

const names:Record<string,string>={
  trace_symbol:'Поиск связей',project_index:'Индекс проекта',list_dir:'Содержимое папки',find_files:'Поиск файлов',search_files:'Поиск по коду',read_file:'Чтение файла',
  write_file:'Запись файла',edit_file:'Правка файла',delete_file:'Удаление файла',verify_project:'Проверка проекта',
  run_command:'Команда PowerShell',web_search:'Поиск в сети',fetch_url:'Открытие ссылки',open_app:'Запуск приложения',
  list_windows:'Список окон',focus_window:'Переключение окна',capture_screen:'Снимок экрана',gui_action:'Управление компьютером',
};
const states={running:'Выполняется',done:'Готово',error:'Ошибка',skipped:'Пропущено',stopped:'Остановлено'};

function stepCount(n:number) {
  const end=n%10;
  return n+' '+(n>10 && n<15?'шагов':end===1?'шаг':end>1 && end<5?'шага':'шагов');
}

type Navigate=(path:string,line:number)=>void;
function TraceList({output,open}:{output:string;open?:Navigate}){
  let hits:{path:string;line:number;kind:string}[]=[];
  let partial=false;
  try{
    const report=JSON.parse(output);
    partial=report.partial;
    hits=report.hits.filter((hit:{path:string;line:number})=>typeof hit?.path==='string'&&Number.isInteger(hit.line));
  }catch{return <pre>{output}</pre>;}
  return <div className="trace-links">
    {!hits.length&&<span>Совпадений нет</span>}
    {hits.map((hit,i)=><button type="button" key={i} disabled={!open} onClick={()=>open?.(hit.path,hit.line)}>
      <span>{hit.kind==='definition'?'Объявление':hit.kind==='test'?'Тест':'Использование'}</span>
      {hit.path} · {hit.line}</button>)}
    {partial&&<span>Показана часть результатов</span>}
  </div>;
}
export function AgentTimeline({steps=[],waiting=false,open}:{steps?:AgentStep[];waiting?:boolean;open?:Navigate}) {
  const [expanded,setExpanded]=useState(false);
  if(!steps.length)return null;
  const last=steps.at(-1)!;
  const active=last.status==='running';
  const visible=waiting && active?steps.slice(0,-1):steps;
  if(!visible.length)return null;
  const failures=visible.filter(s=>s.status==='error').length;
  const recovered=failures>0 && visible.every((step,i)=>step.status!=='error'||
    (step.tool==='verify_project' && visible.slice(i+1).some(next=>next.tool===step.tool && next.status==='done')));
  const skipped=visible.filter(s=>s.status==='skipped' || s.status==='stopped').length;
  const live=active&&!waiting;
  const title=live?names[last.tool]||last.tool:'Ход работы';
  return <section className="agent-timeline">
    <button className="agent-log-title" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {live?<LoaderCircle className="busy-icon" size={16}/>:<ListChecks size={17}/>}
      {title}
      {live && last.label && <code>{last.label}</code>}
      <span>{stepCount(visible.length)}</span>
      {recovered?<span>Повторная проверка пройдена</span>:!!failures && <span className="change-removed">Ошибок {failures}</span>}
      {!!skipped && <span>Пропущено {skipped}</span>}
      <ChevronRight size={14}/>
    </button>
    <div className="agent-log" hidden={!expanded}>
      {visible.map(s=>
        <details key={s.id} data-status={s.status}>
          <summary>
            {s.status==='running'?<LoaderCircle className="busy-icon" size={15}/>:s.status==='done'?<Check size={15}/>:
              s.status==='error'?<CircleAlert size={15}/>:<CirclePause size={15}/>}
            <span>{names[s.tool]||s.tool}</span>
            <code title={s.label||s.command}>{s.label||s.command}</code>
            <small>{s.status==='done' && s.duration!=null?(s.duration<1000?s.duration+' мс':(s.duration/1000).toFixed(1)+' с'):states[s.status]}</small>
            <ChevronRight size={14}/>
          </summary>
          {s.tool==='trace_symbol' && s.status==='done' && s.output?<TraceList output={s.output} open={open}/>:<pre>{s.output||s.label||states[s.status]}</pre>}
        </details>)}
    </div>
  </section>;
}


export function ApprovalCard({request,onAnswer,draft,setDraft}:{request:AgentApproval;draft:string|null;setDraft:(s:string|null)=>void;onAnswer:(allow:boolean,note?:string)=>Promise<void>}) {
  const [showPath,setShowPath]=useState(false);
  const [sending,setSending]=useState(false);
  const [error,setError]=useState('');
  const revising=draft!==null;
  const note=draft??'';
  async function answer(ok:boolean,comment?:string) {
    if(sending)return;
    setSending(true);
    try{await onAnswer(ok,comment);}
    catch(e){setError(e instanceof Error?e.message:'Нет связи с сервером');setSending(false);}
  }
  const {edit,tool,workspace,detail}=request;
  const title=edit?({delete:'Удалить файл?',create:'Создать файл?',edit:'Сохранить правку?'})[edit.kind||'edit']:names[tool]||tool;
  return <section className="agent-request" aria-label="Подтверждение действия">
    <header><strong role="status"><ShieldCheck size={18}/>{title}</strong>
      <button type="button" className="approval-project" title={workspace} aria-label="Показать путь к проекту" aria-expanded={showPath} onClick={()=>setShowPath(!showPath)}>
        <Folder size={14}/><span>{projectName(workspace)}</span><ChevronRight size={13}/>
      </button>
    </header>
    {showPath && <div className="approval-path">{workspace}</div>}
    {edit?<DiffReviewCard edit={edit}/>:<>
      <pre>{detail}</pre>
      <p>{tool==='run_command'||tool==='verify_project'?'Команды могут менять файлы за пределами проекта. Автоматической отмены нет.':
        tool==='capture_screen'?'Снимок экрана будет отправлен выбранной модели.':'Проверьте параметры действия перед запуском.'}</p>
    </>}
    {error && <p role="alert">{error}</p>}
    {revising ? <form className="agent-note-form" onSubmit={event=>{event.preventDefault();if(note.trim())void answer(false,note.trim());}}>
      <textarea aria-label="Что изменить" placeholder="Как скорректировать задачу?" rows={2} autoFocus disabled={sending}
        maxLength={2000} value={note} onChange={event=>setDraft(event.target.value)}
        onKeyDown={event=>{
          if(event.key==='Escape')setDraft(null);
          if((event.ctrlKey||event.metaKey)&&event.key==='Enter')event.currentTarget.form?.requestSubmit();
        }}/>
      <div className="agent-revise-actions">
        <small>Текущее действие будет отклонено.</small>
        <button type="button" className="btn-secondary" disabled={sending} onClick={()=>setDraft(null)}>Назад</button>
        <button type="submit" className="btn-primary" disabled={sending||!note.trim()}>Передать агенту</button>
      </div>
    </form> : <div className="agent-answer">
      <button type="button" className="agent-revise" disabled={sending} onClick={()=>setDraft('')}><MessageSquarePlus size={15}/>Уточнить</button>
      <button type="button" className="btn-secondary" disabled={sending} onClick={()=>answer(false)}><X size={15}/>Отклонить</button>
      <button type="button" className="btn-primary" data-danger={edit?.kind==='delete'} disabled={sending} onClick={()=>answer(true)}>
        <Check size={15}/>{edit?(edit.kind==='delete'?'Удалить':'Применить'):'Разрешить'}</button>
    </div>}
  </section>;
}

