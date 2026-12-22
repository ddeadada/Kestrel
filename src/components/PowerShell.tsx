import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { ChevronDown, Eraser, RotateCcw, SquareTerminal, Trash2 } from 'lucide-react';
import '@xterm/xterm/css/xterm.css';

interface TerminalBridge {
  open:(id:string,root:string,columns:number,rows:number)=>Promise<void>;
  listen:(id:string,fn:(data:string|null,code?:number)=>void)=>()=>void;
  input:(id:string,text:string)=>void;
  resize:(id:string,columns:number,rows:number)=>void;
  close:(id:string)=>void;
}
const bridge=(window as unknown as {kestrelDesktop?:{terminal?:TerminalBridge}}).kestrelDesktop?.terminal;

export function PowerShell({root,close,hide}:{root:string;close:()=>void;hide:()=>void}){
  const host=useRef<HTMLDivElement>(null);
  const terminal=useRef<Terminal|null>(null);
  const [attempt,restart]=useState(0);
  const [ended,setEnded]=useState(false);
  useEffect(()=>{
    if(!bridge||!host.current)return;
    const id=crypto.randomUUID();
    let alive=true,opened=false;
    const term=new Terminal({
      cursorBlink:true,scrollback:4000,fontSize:13,lineHeight:1.26,
      fontFamily:'Consolas, monospace',allowProposedApi:false,
      theme:{background:'#121318',foreground:'#e2e4ed',cursor:'#ffa779',selectionBackground:'#604634'},
    });
    terminal.current=term;
    const fit=new FitAddon();
    term.loadAddon(fit);
    term.open(host.current);
    const resize=()=>{
      if(!alive||!host.current?.offsetWidth)return;
      fit.fit();
      if(opened)bridge.resize(id,term.cols,term.rows);
    };
    const observer=new ResizeObserver(resize);
    observer.observe(host.current);
    const off=bridge.listen(id,(data,code)=>{
      if(!alive)return;
      if(data===null){
        opened=false;
        setEnded(true);
        term.writeln('\r\n[PowerShell завершён · '+code+']');
      }else term.write(data);
    });
    term.onData(data=>{
      if(!alive||!opened)return;
      for(let i=0;i<data.length;i+=32000)bridge.input(id,data.slice(i,i+32000));
    });
    term.attachCustomKeyEventHandler(event=>{
      if(event.type==='keydown' && event.ctrlKey && event.code==='KeyC' && term.hasSelection()){
        void navigator.clipboard.writeText(term.getSelection());
        term.clearSelection();
        return false;
      }
      return true;
    });
    // Avoid starting a second process when React remounts in development.
    const frame=requestAnimationFrame(()=>{
      resize();
      bridge.open(id,root,term.cols,term.rows).then(()=>{
        if(!alive){bridge.close(id);return;}
        opened=true;
        resize();
        term.focus();
      }).catch(e=>{
        if(!alive)return;
        setEnded(true);
        term.writeln('Не удалось запустить PowerShell.\r\n'+String(e.message).slice(0,320));
      });
    });
    return ()=>{
      alive=false;
      cancelAnimationFrame(frame);
      off();
      bridge.close(id);
      observer.disconnect();
      term.dispose();
      terminal.current=null;
    };
  },[root,attempt]);

  return <section className="studio-console" aria-label="Терминал PowerShell">
    <header><SquareTerminal size={15}/> PowerShell
      <span>{ended?'Завершён':''}</span>
      <button title="Очистить вывод" onClick={()=>{terminal.current?.clear();terminal.current?.focus();}}><Eraser size={15}/></button>
      <button title="Перезапустить PowerShell" onClick={()=>{
        if(!ended&&!confirm('Завершить текущую сессию PowerShell и открыть новую?'))return;
        setEnded(false);restart(n=>n+1);
      }}><RotateCcw size={15}/></button>
      <button title="Завершить сеанс" onClick={()=>{if(ended||confirm('Завершить сеанс PowerShell?'))close();}}><Trash2 size={15}/></button>
      <button title="Свернуть терминал" onClick={hide}><ChevronDown size={17}/></button>
    </header>
    <div className="pty-surface" ref={host}>{!bridge && 'Интерактивный PowerShell доступен в Kestrel для Windows.'}</div>
  </section>;
}

