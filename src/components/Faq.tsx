import { useState } from 'react';
import { ArrowLeft, ChevronDown, PanelLeftOpen, Search, X } from 'lucide-react';
import source from '../../FAQ.md?raw';
import { Horizon } from './Brand';
import './faq.css';

const normalize=(text:string)=>text.toLowerCase().replaceAll('ё','е')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const topics=source.replaceAll('\r','').split(/^## /m).slice(1).map(block=>{
  const [name,...rows]=block.trim().split(/^### /m);
  const items=rows.map(row=>{
    const [question,...body]=row.trim().split('\n');
    return {question,answer:body.join('\n').trim(),index:normalize(name+' '+row)};
  });
  return {name:name.trim(),items};
});

export function Faq({back,expand}:{back?:()=>void;expand?:()=>void}){
  const [query,setQuery]=useState('');
  const [topic,setTopic]=useState('');
  const terms=normalize(query).split(' ').filter(Boolean);
  const matches=topics.filter(group=>!topic||group.name===topic)
    .map(group=>({...group,items:group.items.filter(item=>terms.every(t=>item.index.includes(t)))}))
    .filter(group=>group.items.length);
  const count=matches.reduce((n,group)=>n+group.items.length,0);
  const reset=()=>{setQuery('');setTopic('');};

  return <div className="faq">
    {back && <div className="faq-actions">
      {expand && <button className="icon-btn" title="Открыть панель" onClick={expand}><PanelLeftOpen size={17}/></button>}
      <button onClick={back}><ArrowLeft size={16}/>К чату</button>
    </div>}
    <div className="faq-hero">
      <div><span>Справка Kestrel</span><h1>Частые вопросы</h1></div>
      <Horizon/>
    </div>
    <div className="faq-search"><Search size={18}/>
      <input type="search" aria-label="Поиск по FAQ" placeholder="Например, как подключить Claude" value={query}
        onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setQuery('');}}}
        onChange={e=>setQuery(e.currentTarget.value)}/>
      {query && <button type="button" aria-label="Очистить запрос" onClick={()=>setQuery('')}><X size={16}/></button>}
    </div>
    <div className="faq-topics" role="group" aria-label="Темы">
      {['',...topics.map(group=>group.name)].map(name=><button type="button" key={name}
        aria-pressed={name===topic} onClick={()=>setTopic(name)}>{name||'Все'}</button>)}
    </div>
    <div role="status" className="faq-status">{terms.length>0 && count>0 && 'Найдено ответов · '+count}</div>
    {!count && <div className="faq-empty">
      <p>Совпадений нет. Попробуйте другое слово или выберите все темы.</p>
      <button onClick={reset}>Сбросить фильтры</button>
    </div>}
    {matches.map(group=><section className="faq-group" key={group.name}>
      <h2>{group.name}</h2>
      {group.items.map(item=><details key={item.question}>
        <summary>{item.question}<ChevronDown size={17}/></summary>
        <p>{item.answer}</p>
      </details>)}
    </section>)}
  </div>;
}
