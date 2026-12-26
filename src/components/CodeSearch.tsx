import { useEffect, useState } from 'react';
import { ArrowUpRight, Search, X, ScanSearch } from 'lucide-react';

type Kind='definition'|'test'|'use';
type Result={scanned:number;partial:boolean;counts:Record<Kind,number>;hits:{path:string;kind:Kind;line:number;text:string}[]};
type Props={root:string;refresh:number;busy:boolean;openFile:(path:string,line:number)=>void;ask:(text:string)=>void};
const labels={definition:'Объявления',test:'Тесты',use:'Использования'};

export function CodeSearch({root,refresh,busy,openFile,ask}:Props){
  const [query,setQuery]=useState('');
  const [result,setResult]=useState<Result>();
  const [error,setError]=useState('');
  const term=query.trim();
  useEffect(()=>{
    if(term.length<2)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const res=await fetch('/api/agent/references',{method:'POST',headers:{'Content-Type':'application/json'},
          signal:controller.signal,body:JSON.stringify({workspacePath:root,query:term})});
        const data=await res.json();
        if(!res.ok)throw Error(data.error||'Ошибка поиска.');
        if(!controller.signal.aborted){setResult(data);setError('');}
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Поиск недоступен.');}
    },280);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[term,root,refresh]);
  const change=(next:string)=>{if(term!==next.trim()){setResult(undefined);setError('');}setQuery(next);};
  return <section className="code-search">
    <label className="desk-search"><Search size={15}/>
      <input type="text" autoFocus aria-label="Поиск по коду" value={query} maxLength={100} onChange={e=>change(e.target.value)}
        placeholder="Функция или текст"/>
      {query&&<button title="Очистить запрос" onClick={()=>change('')}><X size={14}/></button>}
    </label>
    {term.length<2?<div className="trace-empty"><ScanSearch size={24}/><b>Где используется код?</b><p>Введите имя функции или фрагмент кода. Выберите совпадение, чтобы открыть строку в редакторе.</p></div>:
      error?<p role="alert">{error}</p>:!result?<p role="status">Ищу по проекту…</p>:<>
        <p role="status">{result.hits.length?'Проверено файлов · '+result.scanned:'Совпадений нет'}{result.partial?' · Частично':''}</p>
        {!!result.hits.length&&<button className="trace-ask" disabled={busy}
          onClick={()=>ask('Найди использования и тесты для '+JSON.stringify(term)+'. Объясни, что затронет изменение. Пока ничего не меняй.')}>
          Разобрать с агентом <ArrowUpRight size={14}/></button>}
        <div className="trace-scroll">
          {(['definition','test','use'] as const).map(kind=>!result.counts[kind]?null:
            <div key={kind}><h4>{labels[kind]} · {result.counts[kind]}</h4>
              {result.hits.filter(h=>h.kind===kind).map(h=><button type="button" className="trace-hit"
                key={h.path+':'+h.line} onClick={()=>openFile(h.path,h.line)}><span>{h.path} · {h.line}</span><code>{h.text}</code></button>)}
            </div>)}
        </div>
      </>}
  </section>;
}
