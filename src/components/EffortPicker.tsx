import { useId, useRef, useState } from 'react';
import { Brain, ChevronRight, Infinity as InfinityIcon, RotateCcw, Zap } from 'lucide-react';
import type { Effort } from '../../server/effort.mjs';
import './effort.css';

const labels:Record<Effort,string>={
  auto:'Авто',none:'Выключено',enabled:'Включено',low:'Низкое',medium:'Среднее',
  high:'Высокое',xhigh:'Очень высокое',max:'Максимальное',
};

type Props={
  name:string;
  levels:readonly Effort[];
  value:Effort;
  disabled:boolean;
  onChange:(level:Effort)=>void;
  chooseModel:()=>void;
};

export function EffortPicker({name,levels,value,disabled,onChange,chooseModel}:Props){
  const [open,setOpen]=useState(false);
  const [keyboard,setKeyboard]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const slider=useRef<HTMLInputElement>(null);
  const id=useId();
  const options:Effort[]=['auto',...levels];
  const index=Math.max(0,options.indexOf(value));
  const max=levels.at(-1);
  const usable=!!max&&!disabled;
  const title=max?labels[value]:'Недоступно';
  const position=levels.length?index/levels.length:0;
  const reason=disabled?'Дождитесь завершения ответа':!max?'Эта модель не поддерживает выбор уровня':undefined;
  const change=(next:Effort)=>{
    if(usable)onChange(next);
  };
  return <div className="effort-wrap" data-keyboard={keyboard} onPointerDown={()=>setKeyboard(false)} onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }} onKeyDown={event=>{
    setKeyboard(true);
    if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false);trigger.current?.focus();}
  }}>
    <button type="button" ref={trigger} className="effort-trigger" aria-expanded={open} aria-controls={id}
      aria-label={'Уровень рассуждения, '+title} title={'Уровень рассуждения · '+title}
      data-selected={value!=='auto'} onClick={event=>{
        setKeyboard(event.detail===0);
        setOpen(!open);
        if(!open&&usable)requestAnimationFrame(()=>slider.current?.focus({preventScroll:true}));
      }}>
      <Brain size={16}/><span>{title}</span>
    </button>
    <div hidden={!open} inert={!open} role="group" id={id} aria-label="Настройка рассуждений" className="effort-picker"
      onMouseDown={event=>{if(!(event.target as Element).closest('input,button'))event.preventDefault();}}>
      <div className="effort-head">
        <button type="button" title="Быстрый режим" aria-label="Быстрый режим" disabled={!usable}
          data-fast={usable&&value===levels[0]} onClick={()=>change(levels[0])}><Zap size={16}/></button>
        <strong aria-live="polite"><span key={title}>{title}</span></strong>
        <button type="button" title="Сбросить на Авто" aria-label="Сбросить на Авто" disabled={disabled}
          onClick={()=>onChange('auto')}><RotateCcw size={15}/></button>
      </div>
      <button className="effort-model" type="button" disabled={disabled} title={'Сменить модель · '+name}
        onClick={()=>{setOpen(false);chooseModel();}}>
        <span>{name}</span><ChevronRight size={13}/>
      </button>
      <div className="effort-controls" title={reason}>
        <div className="effort-track" data-disabled={!usable}>
          <div className="effort-fill" aria-hidden="true" style={{width:position?'calc(14px + (100% - 28px) * '+position+')':'0%'}}/>
          <div className="effort-stops" aria-hidden="true">
            {options.map((level,i)=><i key={level} data-on={i<=index}/>)}
          </div>
          <div className="effort-travel" aria-hidden="true">
            <div className="effort-thumb" style={{left:(position*100)+'%'}}/>
          </div>
          <input ref={slider} type="range" min={0} max={Math.max(1,levels.length)} step={1} value={index}
            aria-label="Уровень рассуждения" aria-valuetext={title} disabled={!usable}
            onChange={event=>change(options[event.currentTarget.valueAsNumber])}/>
        </div>
        <button className="effort-max" type="button" aria-label="Максимум для модели" aria-pressed={!!max&&max===value}
          title={reason||('Максимум для модели · '+titleForMax(max))} disabled={!usable}
          onClick={()=>{if(max)change(max);}}><InfinityIcon size={18}/></button>
      </div>
    </div>
  </div>;
}

function titleForMax(level?:Effort){return level?labels[level]:'';}
