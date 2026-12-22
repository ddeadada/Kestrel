import path from 'node:path';
import { buildIndex } from './project.mjs';
import { cleanOutput } from './agent-session.mjs';

const code=/\.(?:[mc]?[jt]sx?|py|go|rs|gd|java|cs|css|scss|vue|svelte|html|c|cpp|h|hpp|rb|php|swift|kt|sql|md)$/i;
const blocked=/(?:^|\/)(?:secrets?|credentials?|tokens?|passwords?|private|keys?|auth[-_]?config)(?:[._/-]|$)|(?:\.min\.|\.generated\.)/i;
const words=text=>text.toLowerCase().match(/[\p{L}\d_$-]{3,}/gu)||[];

export function rankFiles(index,{active,question}){
  const wanted=new Map(Array.from(question.matchAll(/@"([^"\n]+)"(?: \(строки (\d{1,7})[–-](\d{1,7})\))?/g),
    m=>[m[1],m[2]?{start:Number(m[2]),end:Number(m[3])}:null]));
  const focus=index.files.find(f=>f.path===active);
  const terms=new Set(words(question));
  const lower=question.toLowerCase();
  return index.files.flatMap(file=>{
    const name=file.path;
    if(!code.test(name)||blocked.test(name))return [];
    const exact=wanted.has(name)||lower.includes(path.posix.basename(name).toLowerCase());
    const symbol=file.symbols.find(s=>terms.has(s.toLowerCase()));
    const imported=focus?.dependencies.includes(name);
    const usedBy=focus && file.dependencies.includes(active);
    const match=words(path.posix.parse(name).name).some(w=>terms.has(w));
    const score=(wanted.has(name)?250:0)+(name===active?120:0)+(exact?100:0)+(symbol?62:0)+(match?32:0)+(imported?22:0)+(usedBy?17:0);
    if(!score)return [];
    const reason=wanted.get(name)?'Выделение':name===active?'В редакторе':exact?'В запросе':symbol?'Символ '+symbol:match?'По имени':imported?'Импорт':'Зависит от файла';
    return [{path:name,score,reason,symbol,range:wanted.get(name)}];
  }).sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path)).slice(0,3);
}

export async function smartContext(project,options,signal){
  if(typeof options?.question!=='string')throw Error('Нужен текст задачи.');
  const question=options.question.slice(0,8000);
  const selected=rankFiles(await buildIndex(project,signal),{active:options.active,question});
  const parts=[];
  for(const entry of selected){
    signal?.throwIfAborted();
    try{
      const source=project.source(entry.path);
      if(!source || /-----BEGIN [\w ]*PRIVATE KEY-----/.test(source))continue;
      const lines=source.split(/\r?\n/);
      const position=entry.path===options.active && Number.isInteger(options.line)?options.line-1:0;
      const match=entry.symbol?lines.findIndex(line=>line.includes(entry.symbol)):-1;
      const target=entry.range?entry.range.start-1:match>=0?match:position;
      const at=Math.max(0,Math.min(lines.length-1,target));
      const cap=parts.length===0?2400:1200;
      let first=at,last=at,chars=lines[at].length;
      while(chars<cap && last-first<55 && (first>0||last+1<lines.length)){
        const pending=entry.range && last+1<entry.range.end && last<lines.length-1;
        const before=!pending && first>0 && (at-first<last-at || last===lines.length-1);
        const length=lines[before?first-1:last+1].length+1;
        if(chars+length>cap)break;
        chars+=length;
        if(before)first--;else last++;
      }
      const text=cleanOutput(lines.slice(first,last+1).join('\n'),project.root).slice(0,cap);
      if(text.trim())parts.push({path:entry.path,reason:entry.reason,start:first+1,end:last+1,text});
    }catch{ /* skip files that changed or became inaccessible while indexing */ }
  }
  return parts;
}

// Keep recent exchanges verbatim. Bound old tool output without breaking call/response pairs.
export function trimTools(messages,budget=36000){
  let remaining=budget;
  for(let i=messages.length-1;i>=0;i--){
    const m=messages[i];
    if(m.role!=='tool'||typeof m.content!=='string'||m.content.length<600)continue;
    if(remaining<m.content.length)m.content=m.content.slice(0,300)+'\n[… предыдущий вывод сокращён …]\n'+m.content.slice(-180);
    remaining-=m.content.length;
  }
}

