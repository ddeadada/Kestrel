import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bookmark, FolderCode, FolderPlus, PanelLeftOpen, Plus, Search, X } from 'lucide-react';
import type { Conversation } from '../types';
import { projectName } from '../projectName';
import { normalize } from '../findText';

type Props={
  section:'projects'|'bookmarks'; chats:Conversation[]; busy:string[]; waiting:string[];
  select:(id:string,messageId?:string)=>void; start:(path?:string)=>void;
  bookmark:(id:string,messageId:string)=>void; expand?:()=>void; back:()=>void;
};

function stamp(value:string){
  const time=new Date(value);
  return Number.isNaN(time.getTime())?'Сегодня':time.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
}

export function Library({section,chats,busy,waiting,select,start,bookmark,back,expand}:Props){
  const [query,search]=useState('');
  const projects=section==='projects';
  const terms=normalize(query).trim().split(/\s+/);
  const match=(value:string)=>terms.every(t=>normalize(value).includes(t));
  const groups=new Map<string,Conversation[]>();
  const saved=chats.flatMap(chat=>chat.messages.filter(m=>chat.bookmarks?.includes(m.id))
    .reverse().map(msg=>({chat,msg}))).filter(({chat,msg})=>match(chat.title+' '+msg.content));
  for(const chat of chats){
    if(!chat.project||!match(chat.project+' '+chat.title))continue;
    const list=groups.get(chat.project)??[];
    list.push(chat);groups.set(chat.project,list);
  }
  const empty=projects?!groups.size:!saved.length;
  return <div className="page-scroll"><div className="library">
    <div className="library-nav">{expand&&<button className="icon-btn" title="Открыть панель" onClick={expand}><PanelLeftOpen size={17}/></button>}
      <button onClick={back}><ArrowLeft size={16}/>К чату</button></div>
    <div className="page-header"><h1 className="page-title">{projects?'Проекты':'Закладки'}</h1>
      {projects&&<button className="btn-primary" onClick={()=>start()}><FolderPlus size={16}/>Открыть проект</button>}</div>
    <label className="library-search"><Search size={16}/>
      <input type="text" aria-label="Поиск в библиотеке" value={query} placeholder={projects?'Название, путь или задача':'Поиск по тексту и диалогам'}
        onChange={e=>search(e.target.value)}/>
      {query&&<button title="Очистить запрос" onClick={()=>search('')}><X size={15}/></button>}
    </label>
    {empty&&<section className="empty-library">
      {projects?<FolderCode size={32}/>:<Bookmark size={32}/>}
      <h2>{query?'Ничего не найдено':projects?'Откройте первую папку':'Здесь будут важные сообщения'}</h2>
      <p>{query?'Попробуйте другое слово.':projects?'Задачи агента из одной папки будут собраны вместе.':'Нажмите на значок закладки рядом с вопросом или ответом. Отсюда можно вернуться к сообщению в чате.'}</p>
    </section>}
    {projects?Array.from(groups,([path,items])=><section className="project-group" key={path}>
      <header><FolderCode size={21}/><div><h2>{projectName(path)}</h2><small title={path}>{path}</small></div>
        <button onClick={()=>start(path)}><Plus size={15}/>Новая задача</button></header>
      {items.map(chat=><button className="project-task" key={chat.id} onClick={()=>select(chat.id)}>
        <span>{chat.messages.length||chat.customTitle?chat.title:'Открыть рабочую область'}</span>
        <small>{waiting.includes(chat.id)?'Ждёт решения':busy.includes(chat.id)?'В работе':stamp(chat.updatedAt)}</small>
        <ArrowUpRight size={15}/></button>)}
    </section>):saved.map(({chat,msg})=><article className="saved-item" key={chat.id+msg.id}>
      <button className="unmark" title="Убрать из закладок" onClick={()=>bookmark(chat.id,msg.id)}><Bookmark size={16} fill="currentColor"/></button>
      <button className="saved-open" onClick={()=>select(chat.id,msg.id)}>
        <small>{msg.role==='user'?'Вы':'Ответ'} · {chat.title}</small>
        <p>{msg.content.slice(0,600)}</p>
        <span>Перейти к сообщению <ArrowUpRight size={14}/></span>
      </button>
    </article>)}
  </div></div>;
}
