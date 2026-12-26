import { useEffect, useRef, useState } from 'react';
import { Braces, Code2, FileCode2, RefreshCw, Save, SquareTerminal, X } from 'lucide-react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import 'monaco-editor/esm/vs/editor/editor.all.js';
import 'monaco-editor/esm/vs/basic-languages/monaco.contribution.js';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import { PowerShell } from './PowerShell';
import { projectName } from '../projectName';

self.MonacoEnvironment={getWorker:()=>new EditorWorker()};
monaco.editor.defineTheme('kestrel',{
  base:'vs-dark',inherit:true,rules:[
    {token:'keyword',foreground:'D4A6F5'}, {token:'string',foreground:'B7D998'},
    {token:'number',foreground:'FFB780'}, {token:'comment',foreground:'868CA4',fontStyle:'italic'},
    {token:'identifier',foreground:'D8E0F4'}, {token:'type.identifier',foreground:'86D5DC'},
  ],
  colors:{'editor.background':'#18191f','editorLineNumber.foreground':'#676e84','editorLineNumber.activeForeground':'#ffb689',
    'editor.lineHighlightBackground':'#ffffff08','editorCursor.foreground':'#ffad79','editor.selectionBackground':'#81594580'}
});

type Tab={path:string;original:string;model:monaco.editor.ITextModel;view?:monaco.editor.ICodeEditorViewState|null;
  conflict?:string;saving?:boolean;readId?:number};
type Props={
  root:string;request:{path:string;line?:number}|null;revision:number;
  onFocus:(file:string,line:number)=>void;onSaved:()=>void;
  onDirty:(dirty:boolean)=>void;onTerminal:(running:boolean)=>void;
  attach:(text:string)=>void;
};

function value(tab:Tab){
  return tab.model.getValue(monaco.editor.EndOfLinePreference.TextDefined,true);
}
function dirty(tab:Tab){return value(tab)!==tab.original;}
async function fileApi(route:string,workspacePath:string,path:string,change?:{before:string;after:string}){
  const res=await fetch('/api/editor/'+route,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({workspacePath,path,...change})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Ошибка доступа к файлу.');
  return data.content as string;
}
const message=(e:unknown)=>e instanceof Error?e.message:'Ошибка редактора';

export default function Studio(props:Props){
  const host=useRef<HTMLDivElement>(null);
  const surface=useRef<HTMLElement>(null);
  const tabs=useRef(new Map<string,Tab>());
  const current=useRef<Tab|null>(null);
  const editor=useRef<monaco.editor.IStandaloneCodeEditor|null>(null);
  type TabView={path:string;dirty:boolean;language:string;saving?:boolean;conflict?:string};
  const [view,setView]=useState<{files:TabView[];active?:string}>({files:[]});
  const refresh=useRef<()=>void>(()=>{});
  const [error,setError]=useState('');
  const [position,setPosition]=useState('1:1');
  const [terminal,setTerminal]=useState<'closed'|'open'|'hidden'>('closed');
  const [height,setHeight]=useState(222);
  const hooks=useRef(props);
  const openAction=useRef<(file:string,line?:number)=>void>(()=>{});
  const saveAction=useRef<()=>void>(()=>{});
  const reloadAction=useRef<(force?:boolean)=>void>(()=>{});
  useEffect(()=>{hooks.current=props;});

  useEffect(()=>{
    const opened=tabs.current;
    let disposed=false,request=0;
    const instance=monaco.editor.create(host.current!,{
      model:null,theme:document.documentElement.dataset.theme==='light'?'vs':'kestrel',automaticLayout:true,
      ariaLabel:'Код проекта',fontFamily:'Consolas, monospace',fontSize:14,lineHeight:22,
      minimap:{enabled:false},scrollBeyondLastLine:false,tabSize:2,wordWrap:'on',padding:{top:12,bottom:15},
      lineNumbersMinChars:3,renderLineHighlight:'all',smoothScrolling:true,links:false,stickyScroll:{enabled:false},
      unicodeHighlight:{ambiguousCharacters:false,nonBasicASCII:false},fixedOverflowWidgets:true,
    });
    editor.current=instance;
    function update(){
      if(disposed)return;
      const files=Array.from(opened.values(),t=>({
        path:t.path,dirty:dirty(t),language:t.model.getLanguageId(),saving:t.saving,conflict:t.conflict
      }));
      hooks.current.onDirty(files.some(t=>t.dirty));
      setView({files,active:current.current?.path});
    }
    function report(){
      const point=instance.getPosition();
      setPosition((point?.lineNumber??1)+':'+(point?.column??1));
      hooks.current.onFocus(current.current?.path||'',point?.lineNumber??1);
    }
    function display(tab:Tab|null,line?:number){
      const prev=current.current;
      if(prev)prev.view=instance.saveViewState();
      current.current=tab;
      instance.setModel(tab?.model??null);
      if(tab?.view)instance.restoreViewState(tab.view);
      if(tab && line){
        const row=Math.min(tab.model.getLineCount(),Math.max(1,line));
        instance.setPosition({lineNumber:row,column:1});
        instance.revealLineInCenter(row);
      }
      if(tab)requestAnimationFrame(()=>{
        if(disposed||tab!==current.current||!host.current?.offsetWidth)return;
        instance.layout();instance.focus();
        if(line)instance.revealLineInCenter(instance.getPosition()?.lineNumber??1);
        surface.current?.querySelector('.file-tabs .active')?.scrollIntoView({block:'nearest',inline:'nearest'});
      });
      report();update();
    }
    async function reload(force=false){
      const tab=current.current;
      if(!tab||tab.saving)return;
      if(force && dirty(tab) && !confirm('Отменить несохранённые изменения и перечитать файл с диска?'))return;
      const snapshot=value(tab);
      const id=tab.readId=(tab.readId??0)+1;
      try{
        const content=await fileApi('read',hooks.current.root,tab.path);
        if(disposed||id!==tab.readId||tab.model.isDisposed()||tab.saving)return;
        if(content===tab.original&&!force){if(tab.conflict){tab.conflict=undefined;update();}return;}
        if(value(tab)===content){tab.original=content;tab.conflict=undefined;}
        else if((force&&snapshot===value(tab)) || !dirty(tab)){
          tab.original=content;
          const state=tab===current.current?instance.saveViewState():null;
          tab.model.setValue(content);
          if(state)instance.restoreViewState(state);
          tab.conflict=undefined;
        }else tab.conflict='Файл изменился на диске. Ваши правки остались в редакторе.';
        update();
      }catch(e){if(!disposed&&!tab.model.isDisposed()&&tab.readId===id){tab.conflict=message(e);update();}}
    }
    async function open(path:string,line?:number){
      const id=++request;
      setError('');
      if(!path){display(null);return;}
      const existing=opened.get(path);
      if(existing){display(existing,line);void reload();return;}
      try{
        const content=await fileApi('read',hooks.current.root,path);
        if(disposed||id!==request)return;
        const uri=monaco.Uri.from({scheme:'kestrel',authority:crypto.randomUUID(),path:'/'+path});
        const ext=path.split('.').at(-1)?.toLowerCase();
        const language=ext==='json'?'javascript':ext==='gd'?'python':undefined;
        const model=monaco.editor.createModel(content,language,uri);
        const tab:Tab={path,original:content,model};
        model.onDidChangeContent(update);
        opened.set(path,tab);
        display(tab,line);
      }catch(e){if(!disposed&&id===request)setError(message(e));}
    }
    async function save(){
      const tab=current.current;
      if(!tab||!dirty(tab)||tab.saving)return;
      const after=value(tab);
      tab.readId=(tab.readId??0)+1;
      tab.saving=true;update();
      try{
        await fileApi('save',hooks.current.root,tab.path,{before:tab.original,after});
        if(disposed)return;
        tab.original=after;
        tab.conflict=undefined;
        hooks.current.onSaved();
      }catch(e){tab.conflict=message(e);}
      finally{tab.saving=false;update();}
    }
    const focus=()=>void reload();
    const shortcut=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'&&!e.altKey&&!e.shiftKey&&
        surface.current?.offsetWidth && !e.defaultPrevented && !document.querySelector('dialog[open]') &&
        !(e.target instanceof Element && e.target.closest('.studio-console'))){
        e.preventDefault();void save();
      }
    };
    window.addEventListener('keydown',shortcut);
    instance.onDidChangeCursorPosition(report);
    instance.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.KeyS,()=>void save());
    const observer=new MutationObserver(()=>monaco.editor.setTheme(document.documentElement.dataset.theme==='light'?'vs':'kestrel'));
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('focus',focus);
    refresh.current=update;
    openAction.current=open;
    saveAction.current=save;
    reloadAction.current=reload;
    return ()=>{
      disposed=true;
      observer.disconnect();
      window.removeEventListener('keydown',shortcut);
      window.removeEventListener('focus',focus);
      instance.dispose();
      for(const tab of opened.values())tab.model.dispose();
      opened.clear();current.current=null;editor.current=null;
    };
  },[]);
  useEffect(()=>{if(props.request)openAction.current(props.request.path,props.request.line);},[props.request]);
  useEffect(()=>{reloadAction.current();},[props.revision]);
  const all=view.files;
  const tab=all.find(t=>t.path===view.active);
  const close=(path:string)=>{
    const target=tabs.current.get(path);
    if(!target||target.saving||dirty(target)&&!confirm('Закрыть '+target.path+' без сохранения?'))return;
    tabs.current.delete(target.path);
    if(target===current.current)openAction.current(Array.from(tabs.current.keys()).at(-1)||'');
    target.model.dispose();
    refresh.current();
  };
  return <section ref={surface} className="studio-center" aria-label="Редактор проекта">
    <div className="studio-tabs">
      <div className="file-tabs">
        {all.map(t=><div key={t.path} className={t===tab?'active':''}>
          <button type="button" className="file-tab" title={t.path} onClick={()=>openAction.current(t.path)}>
            <FileCode2 size={15}/>{projectName(t.path)}{t.dirty&&<i aria-label="Есть несохранённые изменения"/>}
          </button>
          <button title={'Закрыть '+t.path} onClick={()=>close(t.path)}><X size={14}/></button>
        </div>)}
      </div>
      <button title="Сохранить (Ctrl+S)" disabled={!tab||!tab.dirty||tab.saving} onClick={()=>saveAction.current()}><Save size={16}/></button>
      <button title="Терминал PowerShell" aria-pressed={terminal==='open'} onClick={()=>{
        props.onTerminal(true);setTerminal(terminal==='open'?'hidden':'open');
      }}><SquareTerminal size={17}/></button>
    </div>
    {tab && <div className="studio-path"><span title={tab.path}>{tab.path}</span>
      <button title="Указать файл или выделенные строки в чате" onClick={()=>{
        const pick=editor.current?.getSelection();
        props.attach('@"'+tab.path+'"'+(pick&&!pick.isEmpty()?' (строки '+pick.startLineNumber+'–'+(pick.endColumn===1&&pick.endLineNumber>pick.startLineNumber?pick.endLineNumber-1:pick.endLineNumber)+')':''));
      }}>@ В чат</button>
      <button title="Перечитать с диска" onClick={()=>reloadAction.current(true)}><RefreshCw size={14}/></button>
    </div>}
    {(error||tab?.conflict)&&<div role="alert" className="studio-alert">{error||tab?.conflict}
      <button onClick={()=>{if(error)setError('');else reloadAction.current(true);}}>{error?'Закрыть':'Перечитать'}</button>
    </div>}
    <div className="editor-area">
      {!tab&&<div className="editor-placeholder"><Code2 size={36}/><strong>Откройте файл проекта</strong>
        <span>Выберите файл слева, чтобы начать работу</span>
        <button onClick={()=>{setTerminal('open');props.onTerminal(true);}}><SquareTerminal size={16}/>Открыть PowerShell</button>
      </div>}
      <div className="monaco-host" ref={host} hidden={!tab}/>
    </div>
    {tab && <div className="studio-info"><span>{tab.saving?'Сохранение…':tab.dirty?'Изменён':'Сохранён'}</span>
      <span>{position}</span><span>UTF-8</span><Braces size={13}/>{tab.language}</div>}
    {terminal!=='closed'&&<div className="console-dock" hidden={terminal==='hidden'} style={{height}}>
      <div className="console-grip" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&surface.current){
          const rect=surface.current.getBoundingClientRect();
          setHeight(Math.max(120,Math.min(rect.height-190,rect.bottom-e.clientY)));
        }}}/>
      <PowerShell root={props.root} hide={()=>setTerminal('hidden')} close={()=>{props.onTerminal(false);setTerminal('closed');}}/>
    </div>}
  </section>;
}

