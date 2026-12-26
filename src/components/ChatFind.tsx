import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { normalize, revealText } from '../findText';
import type { ChatMessage } from '../types';
import type { RefObject } from 'react';

interface Props{
  messages:ChatMessage[];
  pane:RefObject<HTMLDivElement|null>;
  close:()=>void;
  focusId:number;
}

export function ChatFind({messages,pane,close,focusId}:Props){
  const [query,search]=useState('');
  const [current,move]=useState(0);
  const field=useRef<HTMLInputElement>(null);
  const term=normalize(query.trim());
  const ids=term?messages.filter(m=>normalize(m.content).includes(term)).map(m=>m.id):[];
  const index=ids.length?current%ids.length:0;
  const target=ids[index];
  const next=(n:number)=>{if(ids.length)move((index+n+ids.length)%ids.length);};
  useLayoutEffect(()=>{field.current?.select();},[focusId]);
  useLayoutEffect(()=>{
    if(!target||!pane.current)return;
    const element=Array.from(pane.current.querySelectorAll<HTMLElement>('[data-message]')).find(el=>el.dataset.message===target);
    if(element)return revealText(element,term);
  },[term,target,pane,focusId]);
  return <div role="search" className="chat-find" onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
  }}>
    <Search size={15}/>
    <input ref={field} value={query} aria-label="Найти в диалоге" placeholder="Найти в диалоге"
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();next(e.shiftKey?-1:1);}}}
      onChange={e=>{search(e.target.value);move(0);}}/>
    <span role="status">{term?(ids.length?(index+1)+' / '+ids.length:'Нет совпадений'):''}</span>
    <button className="icon-btn" title="Предыдущее сообщение" disabled={ids.length<2} onClick={()=>next(-1)}><ArrowUp size={15}/></button>
    <button className="icon-btn" title="Следующее сообщение" disabled={ids.length<2} onClick={()=>next(1)}><ArrowDown size={15}/></button>
    <button className="icon-btn" title="Закрыть поиск" onClick={close}><X size={15}/></button>
  </div>;
}
