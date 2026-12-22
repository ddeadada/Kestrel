import { useId } from 'react';
import { ArrowUpLeft, Plus, Bug, FileCode2, Map, SquareTerminal } from 'lucide-react';
import type { AgentMode } from '../types';

const pine='M0 0 -1 -4 -6 -3 -3 -7 -5 -6 -2 -11 -4 -10 -2 -14 -3 -13 0 -23 3 -13 2 -14 5 -9 2 -11 5 -6 3 -7 7 -3 1 -4 1 0Z';

// A fire lookout above the tree line, drawn to sit on the edge of the editor.
function Lookout() {
  const id=useId();
  const url=(key:string)=>'url(#'+id+key+')';
  return <svg className="lookout" aria-hidden="true" viewBox="0 0 480 172" fill="none">
    <defs>
      <radialGradient id={id+'sky'} cx=".56" cy=".8" r=".72">
        <stop stopColor="#ffba72"/><stop offset=".34" stopColor="#f08760"/>
        <stop offset=".64" stopColor="#8b5570" stopOpacity=".72"/><stop offset="1" stopColor="#595e91" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id+'fade'}>
        <stop stopColor="white" stopOpacity="0"/><stop offset=".17" stopColor="white" stopOpacity="0"/><stop offset=".39" stopColor="white"/>
        <stop offset=".81" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
      <mask id={id+'edges'}><rect width="480" height="172" fill={url('fade')}/></mask>
    </defs>
    <g mask={url('edges')}>
      <rect x="0" y="12" width="480" height="151" fill={url('sky')}/>
      {Array.from({length:34},(_,i)=><circle key={i} cx={100+i*71%311} cy={18+i*i*13%81} r={i%4===0?1:.6} fill="#ffdec0" opacity={.2+.16*(i%4)}/>)}
      <circle cx="248" cy="99" r="36" fill="#ffdb9c"/>
      <path fill="#fff3cd" opacity=".58" d="M124 88h50l6-3 16 1 6-1 35 4H92zm162 3 21-1 10-2 17 2 36 2h-84zm-84 10 54-2 5 2h-59z"/>
      <path fill="#be6e63" d="m0 124 98-18 17 4 25-8 9 2 14-7 11 4 9-1 17 8 12-1 10 4 15-6 7 3 10-2 26 10 44-19 18 2 38-18 15 3 53-19 32 107H0Z"/>
      <path fill="#945669" d="m0 140 74-22 26-2 33-16 9 3 9-2 9 5 6-1 15 7 8-1 11 7 31 7 16-6 15 4 19-9 13-1 28-14 16 6 36-12 15 4 37-12 62 43v44H0Z"/>
      <path fill="#5c415d" d="m0 127 95-20 23 7 21-1 40 14 44 6 18-3 16 1 52-14 14-10 34-4 58-19 57 16v75H0Z"/>
      <path fill="#3c3048" d="m0 139 77-11 38 3 25-7 64 16 46 2 47-13 39-4 78-22 66 8v62H0Z"/>
      {Array.from({length:92},(_,i)=>{
        const x=i*5;
        const y=142-20*Math.cos(x/62)+Math.sin(i*9)*3;
        return <path key={i} transform={'translate('+x+' '+y+') scale('+(.21+.21*(1+Math.cos(i*13)))+')'} d={pine} fill="#3c3048"/>;
      })}
      <g transform="translate(331 77)" stroke="#251e30" strokeLinejoin="round">
        <path strokeWidth="3" d="m-11 11-7 49m28-49 8 48M-3 12l-3 42"/>
        <path strokeWidth="1.7" d="m-11 14 25 21h-28l30 20m-33 0 31-20-4-21-24 21"/>
        <path strokeWidth="1.2" d="M-19 11V3h38v9M-14 3v9m27-9v9M6-9v-20m-1 7h3"/>
        <path fill="#211c30" d="M-21 11h42v3h-42zM-14-6h28V9h-28zM-19-6 0-14 19-6 14-4h-28z"/>
        <path fill="#ffb16b" d="M-12-3h24v9h-24z"/>
        <path d="M-7-3v9m5-9v9m6-9v9m4-9v9"/>
        <circle cx="6" cy="-29" r="1.4" fill="#ff865b" stroke="none"/>
      </g>
      <path fill="#251e30" d="m0 151 110-6 76 16 38-4 36-13 16 1 22-13 18 1 4-4 16 1 14-6 13 3 22-5 24-9 62 12v47H0Z"/>
      {Array.from({length:38},(_,i)=>{
        const x=i<19?70+i*11:362+(i-19)*6;
        return <path key={i} d={pine} fill="#251e30" transform={'translate('+x+' '+(i<19?157-Math.sin(i*.4)*7:129-(i-19)*.8)+') scale('+(.32+(i<19?.41:1.04)*(1+Math.sin(i*4.2)))+')'}/>;
      })}
      <path d="m172 61 12 3 7 4 5-6 9-4-9 8-4 7-5-4-4-3zm43-15 9 2 3 3 5-5 5-1-6 4-4 5-5-4z" fill="#312638"/>
    </g>
  </svg>;
}

export function AgentWelcome(){
  return <div className="agent-welcome">
    <Lookout/>
    <div><span><SquareTerminal size={17}/>Агент Kestrel</span><h1>Над чем работаем?</h1></div>
  </div>;
}

export function AgentStarters({mode,insert,append}:{append:boolean;mode:AgentMode;insert:(s:string)=>void}){
  const ActionIcon=append?Plus:ArrowUpLeft;
  const read=mode==='read';
  const actions=[
    {Icon:Map,title:'Разобраться в проекте',text:'Изучи структуру проекта. Покажи, как он запускается, какие файлы главные и с чего лучше начать знакомство. Ничего не меняй.'},
    {Icon:Bug,title:read?'Найти возможные ошибки':'Найти и исправить ошибку',text:read?'Найди вероятные ошибки в коде. Укажи файлы и строки, объясни, как воспроизвести проблему.':'Найди причину ошибки, предложи минимальную правку и проверь результат. Вот что происходит при запуске — '},
    {Icon:FileCode2,title:read?'Проверить покрытие тестами':'Добавить тесты',text:read?'Проверь, какие сценарии уже покрыты тестами и какие важные случаи пропущены.':'Изучи существующие тесты. Добавь недостающие проверки для граничных случаев и запусти их.'},
  ];
  return <div className="agent-starters" aria-label="Примеры задач">
    {actions.map(({Icon,title,text})=><button type="button" key={title} title={append?'Добавить к сообщению':'Подставить задачу'} onClick={()=>insert(text)}>
      <Icon size={17}/><span>{title}</span><ActionIcon size={16}/>
    </button>)}
  </div>;
}

