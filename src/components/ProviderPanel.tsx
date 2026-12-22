import './connections.css';
import { useState } from 'react';
import { Check, ChevronDown, Globe, Plus, Trash2 } from 'lucide-react';
import { services, useConnections, type Service } from '../connections';
import { ProviderIcon } from './ProviderIcon';

export function ProviderPanel() {
  const {options,error}=useConnections();
  const [editing,setEditing]=useState<Service>();
  const [secret,setSecret]=useState('');
  const [models,setModels]=useState('');
  const [ids,setIds]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [problem,setProblem]=useState('');
  const [notice,setNotice]=useState('');
  const [confirm,setConfirm]=useState(false);
  function open(service?: Service) {
    setEditing(service);
    setModels(service ? options?.providers[service.id]?.models.join(', ') ?? '' : '');
    setIds([]); setSecret(''); setProblem(''); setNotice(''); setConfirm(false);
  }
  async function submit(action:'models'|'save'|'remove') {
    if (!editing || busy) return;
    if(action==='remove' && !confirm) {setConfirm(true);return;}
    setBusy(true);setProblem('');setConfirm(false);
    try {
      const result=await fetch('/api/settings/'+(action==='models'?'models':'keys'),{
        method:action==='models'?'POST':'PATCH',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({provider:editing.id, token:secret.trim() || undefined,
          models:models.split(',').map(s=>s.trim()).filter(Boolean),remove:action==='remove'}),
      });
      const data=await result.json();
      if(!result.ok)throw Error(data.error || 'Проверьте данные подключения.');
      if(action==='models') {setIds(data.ids); return;}
      window.dispatchEvent(new Event('providers-changed'));
      const label=editing.label;
      const direct=!!editing.sample;
      open();
      setNotice(action==='remove' ? label+' отключён.' : label+' сохранён. '+(direct?'В чате выберите модель в разделе «Свои ключи».':'Выберите модель в чате.'));
    } catch (e) {setProblem(e instanceof Error ? e.message : 'Ошибка подключения.');}
    finally {setBusy(false);}
  }
  return <section className="card connections">
    <h2>Подключения к моделям</h2>
    <p>Провайдер выставляет счёт за запросы по вашему ключу. {options?.protected && 'Добавленные здесь ключи шифруются для вашей учётной записи Windows.'}</p>
    {notice && <p role="status">{notice}</p>}
    {(error || options?.failed) && <p role="alert">{error || 'Не удалось прочитать ключи этого профиля Windows.'}</p>}
    {services.map(service=>{
      const {id,label,name,sample}=service;
      const current=options?.providers[id];
      const active=editing?.id===id;
      return <div key={id} className="connection">
        <button className="connection-row" type="button" aria-expanded={active} disabled={busy || !options || options.failed}
          onClick={()=>open(active ? undefined : service)}>
          {name==='OpenRouter' || name==='Pollinations' ? <Globe size={19}/> : <ProviderIcon provider={name} size={19}/>}
          <strong>{label}</strong>{label!==name && <small>{name}</small>}
          <span>{current?.mask || 'Добавить ключ'}</span>
          {active?<ChevronDown size={16}/>:current?.mask?<Check size={16}/>:<Plus size={16}/>}
        </button>
        {active && <form className="connection-edit" onSubmit={e=>{e.preventDefault();void submit('save')}}>
          <label>API-ключ {name}
            <input autoComplete="new-password" spellCheck={false} type="password" className="text-input" value={secret}
              disabled={busy} placeholder={current?.mask ? 'Оставьте пустым, чтобы сохранить текущий ключ' : 'Вставьте ключ'}
              onChange={e=>{setSecret(e.target.value); setIds([]); setConfirm(false)}}/>
          </label>
          {sample && <>
            <label>ID моделей через запятую
              <input autoComplete="off" disabled={busy} className="text-input" value={models}
                placeholder={'Например, '+sample} onChange={e=>{setModels(e.target.value);setConfirm(false)}}/>
            </label>
            <div className="connection-buttons">
              <button type="button" className="btn-secondary" disabled={busy || (!secret.trim() && !current?.mask)}
                onClick={()=>submit('models')}>Получить модели</button>
              {!!ids.length && <select className="text-input" aria-label="Добавить модель" value="" onChange={e=>{
                const next=[...models.split(',').map(s=>s.trim()).filter(Boolean),e.target.value];
                setModels([...new Set(next)].join(', '));
              }}><option value="" disabled>Добавить модель…</option>{ids.map(m=><option key={m}>{m}</option>)}</select>}
            </div>
            <p>Выберите чат-модель из списка или введите её ID вручную. Для режима агента выберите модель с поддержкой вызова инструментов.</p>
          </>}
          {problem && <p role="alert">{problem}</p>}
          <div className="connection-buttons">
            {current?.mask && <button className="disconnect" type="button" disabled={busy} onClick={()=>submit('remove')}>
              <Trash2 size={14}/>{confirm?'Подтвердить отключение':'Отключить'}</button>}
            <button type="button" className="btn-secondary" disabled={busy} onClick={()=>open()}>Отмена</button>
            <button className="btn-primary" disabled={busy || (!secret.trim() && !current?.mask) || (!!sample && !models.trim())}>
              {busy?'Подождите…':'Сохранить'}</button>
          </div>
        </form>}
      </div>
    })}
  </section>
}
