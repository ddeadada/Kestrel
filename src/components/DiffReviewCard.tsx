import { useMemo, useRef, useState } from 'react';
import { Maximize2, X, ChevronRight, FileCode2, Undo2, Redo2 } from 'lucide-react';
import type { PendingEdit } from '../types';

function lines(text:string) {
  return text.match(/[^\n]*\n|[^\n]+$/g) || [];
}

interface Line {mark:string;value:string;from?:number;to?:number}

function DiffLine({line,index,rows}:{line:Line;index:number;rows:Line[]}) {
  const {mark,value,from,to}=line;
  const change=mark==='+'?'change-added':mark==='-'?'change-removed':'';
  const k=mark==='+'?index-1:index;
  const pair=change && rows[k]?.mark==='-' && rows[k+1]?.mark==='+' &&
    rows[k-1]?.mark!=='-' && rows[k+2]?.mark!=='+';
  let text=<>{value}</>;
  if(pair && value.length<3000){
    const other=rows[mark==='+'?index-1:index+1].value;
    let left=0,right=0;
    while(left<value.length && value[left]===other[left])left++;
    while(right<Math.min(value.length,other.length)-left && value[value.length-right-1]===other[other.length-right-1])right++;
    const end=value.length-right;
    if(left+right>2 && end>left)text=<>{value.slice(0,left)}<mark>{value.slice(left,end)}</mark>{value.slice(end)}</>;
  }
  return <span className={'diff-line '+change}><i>{from}</i><i>{to}</i><b>{mark}</b><span>{text}</span></span>;
}

// Bound memory for large rewrites. Preserve duplicate lines and their order.

function diff(before:string,after:string) {
  const a=lines(before), b=lines(after);
  let start=0, end=0;
  while(start<a.length && a[start]===b[start]) start++;
  while(end<Math.min(a.length,b.length)-start && a[a.length-end-1]===b[b.length-end-1]) end++;
  const n=a.length-start-end, m=b.length-start-end;
  const rows:Line[]=[];
  let added=0, removed=0;
  const row=(mark:string,num:number,s:string)=>{
    const value=s.endsWith('\r\n')?s.slice(0,-2):s.endsWith('\n')?s.slice(0,-1):s+'  [без перевода строки]';
    const from=mark==='+'?undefined:mark==='-'?num:num+removed-added;
    const to=mark==='-'?undefined:num;
    rows.push({mark,value,from,to});
  };
  if(start>3)rows.push({mark:'…',value:(start-3)+' строк выше'});
  for(let i=Math.max(0,start-3);i<start;i++)row(' ',i+1,a[i]);
  const width=m+1;
  const lcs=width*(n+1)<=400000?new Uint32Array(width*(n+1)):null;
  if(lcs)for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
    const k=i*width+j;
    lcs[k]=a[start+i]===b[start+j]?1+lcs[k+width+1]:Math.max(lcs[k+width],lcs[k+1]);
  }
  let i=0,j=0;
  while(i<n || j<m) {
    if(i<n && j<m && a[start+i]===b[start+j]){
      row(' ',start+j+1,b[start+j]); i++;j++;
    } else if(i<n && (j===m || !lcs || lcs[(i+1)*width+j]>=lcs[i*width+j+1])){
      row('-',start+i+1,a[start+i++]); removed++;
    } else {
      row('+',start+j+1,b[start+j++]); added++;
    }
  }
  for(let k=0;k<Math.min(3,end);k++)row(' ',b.length-end+k+1,b[b.length-end+k]);
  if(end>3)rows.push({mark:'…',value:(end-3)+' строк ниже'});
  return {rows,added,removed};
}

interface Props {
  edit:PendingEdit;
  disabled?:boolean;
  onApply?:(undo:boolean)=>Promise<void>;
}

export function DiffReviewCard({edit,disabled,onApply}:Props){
  const [open,setOpen]=useState(edit.status==='pending' && !onApply);
  const [error,setError]=useState('');
  const [page,setPage]=useState(0);
  const {rows,added,removed}=useMemo(()=>diff(edit.before,edit.after),[edit.before,edit.after]);
  const undo=edit.status==='accepted';
  const display=edit.status==='reverted'?'Отменено':edit.status==='rejected'?'Отклонено':
    edit.status==='pending'?'Предложение':edit.kind==='delete'?'Удалён':edit.kind==='create'?'Создан':'Изменён';
  const size=160;
  const modal=useRef<HTMLDialogElement>(null);
  const [wide,setWide]=useState(false);
  const body=<>
      <pre className="change-diff" key={page}>{rows.slice(page*size,(page+1)*size).map((line,i)=>
        <DiffLine key={i} line={line} index={i+page*size} rows={rows}/>)}
        {!rows.length && 'Пустой файл'}
      </pre>
      {rows.length>size && <div className="diff-pages">
        <button disabled={!page} onClick={()=>setPage(page-1)}>Назад</button>
        {page+1} / {Math.ceil(rows.length/size)}
        <button disabled={(page+1)*size>=rows.length} onClick={()=>setPage(page+1)}>Дальше</button>
      </div>}

  </>;
  return <section className="agent-change">
    <div className="change-heading">
      <button type="button" className="change-title" aria-expanded={open} onClick={()=>setOpen(!open)} title={edit.workspace}>
        <ChevronRight size={14}/><FileCode2 size={16}/><strong>{edit.path}</strong>
        <span className="change-added">+{added}</span><span className="change-removed">−{removed}</span>
      </button>
      {(onApply || edit.status!=='pending') && <small>{display}</small>}
      {onApply && edit.workspace && (undo || edit.status==='reverted') &&
        <button className="change-undo" disabled={disabled} onClick={async()=>{
          setError('');
          try{ await onApply(undo); }
          catch(e){setError(e instanceof Error?e.message:'Ошибка сохранения');}
        }}>{undo?<Undo2 size={14}/>:<Redo2 size={14}/>}{undo?'Отменить':'Повторить'}</button>}
      <button type="button" className="expand-change icon-btn" title="Развернуть правку" aria-label="Развернуть правку"
        onClick={()=>{setWide(true);modal.current?.showModal();}}><Maximize2 size={15}/></button>
    </div>
    <dialog ref={modal} className="diff-dialog" aria-label="Просмотр правки" onClose={()=>setWide(false)}>
      <header><FileCode2 size={17}/><strong>{edit.path}</strong>
        <span className="change-added">+{added}</span><span className="change-removed">−{removed}</span>
        <button type="button" className="icon-btn" onClick={()=>modal.current?.close()} aria-label="Закрыть"><X size={19}/></button>
      </header>
      {wide && body}
    </dialog>
    {open && <>
      {body}
      {onApply && edit.workspace && <small className="change-root">{edit.workspace}</small>}
      {onApply && !edit.workspace && <small className="change-root">Архивная правка без привязки к проекту</small>}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

