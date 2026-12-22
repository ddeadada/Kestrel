import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Clock3, Square, Check, ChevronRight, CircleAlert, CornerDownRight, ListOrdered, Terminal } from 'lucide-react';
import type { AgentPlan, AgentStep, PendingEdit } from '../types';
import './task.css';

export function ReviewStatus({expiresAt,stop}:{expiresAt?:number;stop:()=>void}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const tick=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(tick);
  },[]);
  const seconds=Math.min(300,Math.max(0,Math.ceil(((expiresAt||now)-now)/1000)));
  return <div className="review-status">
    <span title="Если время истечёт, агент пропустит действие"><Clock3 size={15}/>
      {expiresAt?'До пропуска '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Жду решения'}
    </span>
    <button type="button" onClick={stop} title="Остановить"><Square size={12} fill="currentColor"/>Остановить задачу</button>
  </div>;
}

interface Props {
  plan?:AgentPlan;
  notes?:string[];
  steps?:AgentStep[];
  edits?:PendingEdit[];
  live?:boolean;
}

function TerminalTail({command,output}:{command:string;output?:string}) {
  const box=useRef<HTMLPreElement>(null);
  const pinned=useRef(true);
  useLayoutEffect(()=>{
    const el=box.current;
    if(el && pinned.current)el.scrollTop=el.scrollHeight;
  },[output]);
  return <section className="agent-terminal">
    <div><Terminal size={15}/><code>{command}</code></div>
    <pre ref={box} onScroll={e=>{
      const el=e.currentTarget;
      pinned.current=el.scrollHeight-el.scrollTop-el.clientHeight<24;
    }}>{output||'Запуск…'}</pre>
  </section>;
}

export function TaskProgress({plan,notes=[],steps=[],edits=[],live}:Props) {
  const last=steps.at(-1);
  const write=steps.findLastIndex(s=>['edit_file','write_file','delete_file'].includes(s.tool) && s.status==='done');
  const verify=steps.findLastIndex(s=>s.tool==='verify_project');
  const check=verify>write?verify:steps.findLastIndex(s=>s.tool==='run_command');
  const result=check===-1?undefined:steps[check];
  const changed=edits.some(e=>e.status==='accepted');
  const reverted=edits.some(e=>e.status==='reverted');
  const verified=result?.tool==='verify_project';
  const ok=!reverted && check>write && result?.status==='done';
  const warn=check>write && result?.status==='error' && !reverted;
  let summary='';
  if(ok)summary=verified?'Проверка завершилась без ошибок':'Команда завершилась без ошибок';
  else if(warn)summary=verified?'Проверка выявила ошибку':'Ошибка команды';
  else if(reverted)summary='После отмены правок нужна новая проверка';
  else if(changed)summary='После последней правки проверка не выполнена';
  else if(result?.status==='skipped')summary='Команда пропущена';

  return <>
    {plan && <details className="agent-plan">
      <summary><ListOrdered size={16}/>План агента
        <span>{live?plan.current+' / '+plan.items.length:plan.items.length+' '+(plan.items.length<5?'этапа':'этапов')}</span>
        {live && <strong>{plan.items[plan.current-1]}</strong>}
        <ChevronRight size={14}/>
      </summary>
      <ol>{plan.items.map((item,i)=><li key={i} aria-current={live && i===plan.current-1?'step':undefined}>{item}</li>)}</ol>
    </details>}
    {notes.length>0 && <div className="agent-notes">
      {notes.map((text,i)=><div key={i}><CornerDownRight size={14}/><span><b>Вы уточнили</b> {text}</span></div>)}
    </div>}
    {live && last?.status==='running' && last.command && <TerminalTail command={last.command} output={last.output}/>}
    {!live && summary && <div className="agent-outcome" data-status={ok?'ok':warn?'error':'pending'}>
      {ok?<Check size={15}/>:<CircleAlert size={15}/>}{summary}
    </div>}
  </>;
}

