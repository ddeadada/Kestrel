import crypto from 'node:crypto';
import { runCommand } from './workspace.mjs';

// A correction belongs to one open stream. It never grants permission to run a tool.
const active=new Map();
export function steer(id,text) {
  const receive=active.get(id);
  if(!receive || typeof text!=='string' || !text.trim() || text.length>2000)return false;
  return receive(text.trim());
}
export function taskChannel({signal,send}){
  const id=crypto.randomUUID();
  const notes=[];
  let waiting=false;
  const close=()=>active.delete(id);
  active.set(id,text=>{
    if(waiting || signal.aborted || notes.length>=4)return false;
    notes.push(text);
    send({type:'note',text});
    return true;
  });
  signal.addEventListener('abort',close,{once:true});
  send({type:'task',id});
  return {
    id,close,
    setWaiting(value){waiting=value;},
    hasNotes(){return notes.length>0;},
    flush(conv){
      if(!notes.length)return;
      conv.push({role:'user',content:'Уточнение к текущей задаче. Учти его до следующих действий.\n'+notes.splice(0).join('\n')});
    }
  };
}

export const planTool={
  type:'function',function:{
    name:'update_plan',
    description:'Для сложной задачи задай или уточни план из 2–6 кратких действий. current — номер текущего пункта с 1. Вызывай вместе с полезными инструментами.',
    parameters:{type:'object',properties:{
      items:{type:'array',items:{type:'string'}},
      current:{type:'integer'}
    },required:['items','current']}
  }
};
export function parsePlan({items,current}){
  if(!Array.isArray(items) || items.length<2 || items.length>6 ||
     items.some(item=>typeof item!=='string'||!item.trim()||item.length>140) ||
     !Number.isInteger(current)||current<1||current>items.length)throw Error('Нужны 2–6 пунктов плана и номер текущего пункта.');
  return {items:items.map(item=>item.trim()),current};
}

export function cleanOutput(value,root){
  return value.replaceAll(root,'.')
    .replace(/\x1b\[[\d;]*[a-zA-Z]/g,'')
    .replace(/(?:sk-(?:or-|ant-)?[a-zA-Z0-9_-]{10,}|AIza[\w-]{15,}|gh[pousr]_[\w-]{12,})/g,'[скрыто]')
    .replace(/((?:api[_-]?key|token|password|authorization|secret)\s*[:=]\s*["']?)(?:Bearer\s+)?[^\s"',;]+/gi,'$1[скрыто]');
}

export class Denied extends Error {
  constructor(message,note=''){
    super(message);
    this.note=note;
  }
}

const waiting = new Map();
export function decide(id,allow,note='') {
  const answer=waiting.get(id);
  if (!answer || typeof allow!=='boolean')return false;
  if(typeof note!=='string' || note.length>2000 || (allow && note.trim()))return false;
  answer(allow,note.trim());
  return true;
}

export const fileReads=['list_dir','find_files','search_files','read_file'];
const fileChanges=['write_file','edit_file','delete_file'];
const desktop=['open_app','list_windows','focus_window','capture_screen','gui_action'];
export function allowed(tool,mode,web,computer) {
  if(fileReads.includes(tool))return true;
  if(tool==='web_search')return web;
  if(mode==='read')return false;
  if(tool==='fetch_url')return web;
  if(desktop.includes(tool))return computer;
  return fileChanges.includes(tool) || ['verify_project','run_command'].includes(tool);
}

export function session({project,mode,send,signal,channel}) {
  const rejected=new Set();
  function ask(tool,detail,edit) {
    signal.throwIfAborted();
    const fingerprint=JSON.stringify([tool,detail,edit?.after]);
    if(rejected.has(fingerprint)) throw new Denied('Действие уже отклонено. Не повторяйте запрос.');
    return new Promise((resolve,reject)=>{
      channel?.setWaiting(true);
      const id=crypto.randomUUID();
      const close=()=>{
        clearTimeout(timer);
        waiting.delete(id);
        channel?.setWaiting(false);
        signal.removeEventListener('abort',cancel);
      };
      const cancel=()=>{close();reject(signal.reason);};
      const timer=setTimeout(()=>{
        rejected.add(fingerprint);
        close();
        send({type:'decision',id});
        reject(new Denied('Время подтверждения истекло. Действие пропущено.'));
      },300000);
      signal.addEventListener('abort',cancel,{once:true});
      waiting.set(id,(ok,note)=>{
        close();
        send({type:'decision',id});
        if(ok)resolve();
        else{
          rejected.add(fingerprint);
          reject(new Denied(note?'Пользователь запросил другой вариант. Предыдущее действие не выполнено.':'Пользователь отклонил действие. Не повторяйте его другими способами.',note));
        }
      });
      send({type:'approval',request:{id,tool,detail,edit,workspace:project.root,expiresAt:Date.now()+300000}});
    });
  }
  async function invoke(name,args,other,description,stepId) {
    signal.throwIfAborted();
    if(fileReads.includes(name))return project.inspect(name,args);
    if(mode==='read' && name!=='web_search')throw Error('Разрешено только чтение проекта.');
    if(fileChanges.includes(name)){
      const edit=project.propose(name,args);
      if(mode!=='auto' || edit.kind==='delete') await ask(name,edit.path,edit);
      signal.throwIfAborted();
      const result=project.commit(edit);
      send({type:'pending_edit',edit:{...edit,status:'accepted'}});
      return result;
    }
    if(name==='verify_project' || name==='run_command'){
      const cmd=args.command?.trim();
      if(name==='run_command' && !cmd)throw Error('Команда не указана.');
      const commands=project.checks(cmd);
      if(!commands.length)throw Error('Не найдены сценарии проверки. Предложите подходящую команду.');
      await ask(name,commands.join('\n'));
      const results=[];
      for(const command of commands){
        signal.throwIfAborted();
        if(channel?.hasNotes())throw new Denied('Остальные команды остановлены по уточнению пользователя.');
        const publish=log=>send({type:'terminal',id:stepId,command:cleanOutput(command,project.root),output:cleanOutput(log,project.root).slice(-4000)});
        publish('');
        try {results.push('✓ '+command+'\n'+await runCommand(command,project.root,signal,90000,publish));}
        catch(error){throw Error([...results,'✕ '+command+'\n'+error.message].join('\n\n'));}
      }
      return results.join('\n\n');
    }
    if(name!=='web_search')await ask(name,(description?description+'\n':'')+JSON.stringify(args,null,2));
    signal.throwIfAborted();
    return other();
  }
  return invoke;
}


