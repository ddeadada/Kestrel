import { cleanOutput } from './agent-session.mjs';

export const traceTool={type:'function',function:{
  name:'trace_symbol',
  description:'Найти объявления, использования и тесты по имени символа в коде. Возвращает пути и номера строк. Это текстовый поиск, сверяй совпадения через read_file.',
  parameters:{type:'object',properties:{query:{type:'string',description:'Имя функции, класса или переменной без скобок'}},required:['query']}
}};

const sourceFile=/\.(?:[cm]?[jt]sx?|py|go|rs|gd|java|cs|css|scss|vue|svelte|html|c|cpp|h|hpp|rb|php|swift|kt|sql|lua|dart|sh|ps1)$/i;
const testFile=/(?:^|\/)(?:__tests__|tests?|specs?)\/|(?:^|\/)test_|(?:[._-](?:spec|test)|Test)\.[^.]+$/i;
const declared=/(?:\b(?:function|class|type|interface|def|const|let|var|fn|func|struct|enum|trait|record)\s+|\b(?:export|public|private|internal|static|protected)\s+(?:\w+\s+)*|\b(?:async\s+)?function\s*\*\s*)$/;
const word=/[\p{L}\p{N}_$]/u;

// Literal matches only. No user-provided regular expressions or project code run here.
export async function traceSymbol(project,query,signal){
  if(typeof query!=='string'||query.trim().length<2||query.length>100||/[\r\n\0]/.test(query))
    throw Error('Введите от 2 до 100 символов в одну строку.');
  const q=query.trim(),needle=q.toLowerCase(),whole=/^[\p{L}\p{N}_$]+$/u.test(q);
  const inventory=await project.inventory(signal);
  const groups={definition:[],test:[],use:[]};
  const counts={definition:0,test:0,use:0};
  let scanned=0,budget=12*1024*1024,partial=inventory.limited;
  for(const file of inventory.files){
    if(!sourceFile.test(file.path)||/(?:\.min\.|\.generated\.|(?:^|\/)(?:secret|token|key|password|credential)s?[./])/i.test(file.path))continue;
    if(file.size>budget){partial=true;continue;}
    if(scanned%16===0)await new Promise(done=>setImmediate(done));
    signal?.throwIfAborted();
    budget-=file.size;
    let raw;
    try{raw=project.source(file.path);}catch{partial=true;continue;}
    if(raw==null||raw.includes('PRIVATE KEY-----'))continue;
    scanned++;
    const lines=raw.split(/\r?\n/);
    const test=testFile.test(file.path);
    for(let i=0;i<lines.length;i++){
      const line=lines[i],lower=line.toLowerCase();
      let at=lower.indexOf(needle);
      while(whole && at>=0 && (word.test(lower[at-1]||'')||word.test(lower[at+needle.length]||'')))at=lower.indexOf(needle,at+needle.length);
      if(at<0)continue;
      const kind=test?'test':declared.test(line.slice(Math.max(0,at-160),at))?'definition':'use';
      counts[kind]++;
      if(groups[kind].length>=24){partial=true;continue;}
      const clean=cleanOutput(line,project.root);
      const start=Math.max(0,clean.toLowerCase().indexOf(needle)-55);
      groups[kind].push({kind,path:file.path,line:i+1,text:clean.slice(start,start+180).trim()});
    }
  }
  return {scanned,partial,counts,hits:Object.values(groups).flat()};
}

export function traceReport(result){
  const found=['definition','test','use'].flatMap(kind=>result.hits.filter(hit=>hit.kind===kind).slice(0,10));
  return JSON.stringify({...result,partial:result.partial||found.length<result.hits.length,hits:found});
}
