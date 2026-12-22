import { useState } from 'react';
import { History, Redo2, Undo2 } from 'lucide-react';
import type { PendingEdit } from '../types';

interface Props{
  edits:PendingEdit[];
  disabled:boolean;
  restore:(edits:PendingEdit[],undo:boolean)=>Promise<void>;
}

export function Checkpoint({edits,disabled,restore}:Props){
  const [error,setError]=useState('');
  const [confirm,setConfirm]=useState(false);
  if(edits.length<2 || edits.some(e=>!e.workspace||!e.kind))return null;
  const undo=edits.some(e=>e.status==='accepted');
  const changes=edits.filter(e=>e.status===(undo?'accepted':'reverted'));
  const count=new Set(changes.map(e=>e.path)).size;
  if(!changes.length)return null;
  async function apply(){
    setError('');
    try{await restore(changes,undo);}
    catch(e){setError(e instanceof Error?e.message:'Не удалось восстановить файлы.');}
    finally{setConfirm(false);}
  }
  return <section className="checkpoint">
    <div><History size={16}/> <strong>Контрольная точка</strong><small>Файлов · {count}</small>
      {!confirm && <button type="button" disabled={disabled} onClick={()=>{setError('');setConfirm(true);}}>
        {undo?<Undo2 size={15}/>:<Redo2 size={15}/>}{undo?'Отменить правки':'Вернуть правки'}</button>}
    </div>
    {confirm && <>
      <p>{undo?'Отменить записанные агентом изменения этой задачи?':'Снова применить отменённые изменения этой задачи?'} Результаты команд и внешних действий сохранятся.</p>
      <div><button type="button" disabled={disabled} onClick={()=>setConfirm(false)}>Назад</button>
        <button type="button" className="btn-primary" disabled={disabled} onClick={apply}>{undo?'Отменить все правки':'Вернуть все правки'}</button></div>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

