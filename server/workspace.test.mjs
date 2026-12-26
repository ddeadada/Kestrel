import {smartContext,trimTools} from './context.mjs';
import {buildIndex,lookup,verification,projectMemory} from './project.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {workspace,runCommand,childEnv} from './workspace.mjs';
import {session,decide,allowed,Denied,taskChannel,steer,parsePlan,cleanOutput} from './agent-session.mjs';

function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kestrel-test-'));
  const project=workspace(dir);
  const file=path.join(dir,'sample.txt');
  const controls=new AbortController();
  const events=[];
  function agent(mode='review'){
    return session({project,mode,signal:controls.signal,send:event=>events.push(event)});
  }
  t.after(()=>{
    for(const entry of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir,entry));
    fs.rmdirSync(dir);
  });
  return {dir,project,file,agent,events,controls};
}
const args={path:'sample.txt'};
test('Require an explicit project and exclude private paths and links',t=>{
  const {dir,project,file}=fixture(t);
  for(const root of ['',null,'.',path.parse(dir).root]) assert.throws(()=>workspace(root));
  fs.writeFileSync(file,'text');
  fs.writeFileSync(path.join(dir,'.env.local'),'private');
  for(const p of ['../test.txt','.git/config','.env.local','providers.dpapi','users.json','test-provider.json','x.pem','state.json','a:alt']) {
    assert.throws(()=>project.inspect('read_file',{path:p}));
    assert.throws(()=>project.propose('write_file',{path:p,content:'changed'}));
  }
  assert.equal(project.inspect('list_dir',{}),'sample.txt');
  fs.linkSync(file,path.join(dir,'linked.txt'));
  assert.throws(()=>project.inspect('read_file',args));
});
test('File search and ranges preserve line numbers',t=>{
  const {project,file}=fixture(t);
  fs.writeFileSync(file,'first\nSECOND\nthird');
  assert.match(project.inspect('search_files',{query:'second'}),/sample.txt:2: SECOND/);
  assert.equal(project.inspect('find_files',{query:'txt'}),'sample.txt');
  assert.equal(project.inspect('read_file',{...args,startLine:2,endLine:2}),'2: SECOND');
});
test('Literal replacement, CRLF, duplicate target, undo and stale change',t=>{
  const {project,file}=fixture(t);
  const original='a\r\nb\r\na';
  fs.writeFileSync(file,original);
  assert.throws(()=>project.propose('write_file',{...args,content:'bad'}));
  project.inspect('read_file',args);
  assert.throws(()=>project.propose('edit_file',{...args,target:'a',replacement:'b'}));
  const edit=project.propose('edit_file',{...args,target:'a\nb',replacement:'$&!\nc'});
  project.commit(edit);
  assert.equal(fs.readFileSync(file,'utf8'),'$&!\r\nc\r\na');
  project.commit(edit,true);
  assert.equal(fs.readFileSync(file,'utf8'),original);
  fs.writeFileSync(file,'manual');
  assert.throws(()=>project.commit(edit),/изменился/);
  assert.throws(()=>project.propose('write_file',{...args,content:'stale'}),/изменился/);
  assert.equal(fs.readFileSync(file,'utf8'),'manual');
});
test('Read-only mode denies mutating tools even when extra permissions are enabled',async t=>{
  const {agent,file}=fixture(t);
  for(const name of ['run_command','delete_file','edit_file','write_file','gui_action','verify_project','fetch_url','capture_screen'])assert.equal(allowed(name,'read',true,true),false);
  assert.equal(allowed('web_search','read',false,true),false);
  assert.equal(allowed('list_windows','review',false,false),false);
  await assert.rejects(agent('read')('write_file',{...args,content:'test'}));
  assert.equal(fs.existsSync(file),false);
});
test('Review requires one decision per action and autowrite still asks before deleting',async t=>{
  const {agent,file,events,project}=fixture(t);
  const pending=agent()('write_file',{...args,content:''});
  const {id}=events[0].request;
  assert.equal(fs.existsSync(file),false);
  assert.equal(decide(id,'yes'),false);
  assert.equal(decide(id,true),true);
  assert.equal(decide(id,true),false);
  await pending;
  assert.equal(fs.readFileSync(file,'utf8'),'');
  const mark=events.at(-1).edit;
  project.commit(mark,true);
  assert.equal(fs.existsSync(file),false);
  const auto=agent('auto');
  await auto('write_file',{...args,content:'created'});
  const deletion=auto('delete_file',args);
  assert.equal(fs.existsSync(file),true);
  decide(events.at(-1).request.id,true);
  await deletion;
  assert.equal(fs.existsSync(file),false);
  project.commit(events.at(-1).edit,true);
  assert.equal(fs.readFileSync(file,'utf8'),'created');
});
test('Decline, duplicate request and cancellation cannot write a file',async t=>{
  const {agent,events,file,controls}=fixture(t);
  const invoke=agent();
  const request={...args,content:'new'};
  const first=invoke('write_file',request);
  decide(events.at(-1).request.id,false);
  await assert.rejects(first,/отклонил/);
  await assert.rejects(invoke('write_file',request),/отклонено/);
  const second=invoke('write_file',{...args,content:'different'});
  const {id}=events.at(-1).request;
  controls.abort();
  await assert.rejects(second,{name:'AbortError'});
  assert.equal(decide(id,true),false);
  assert.equal(fs.existsSync(file),false);
});
test('Test detection, command approval and exit codes',async t=>{
  const {dir,project,agent,events,controls}=fixture(t);
  fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({scripts:{build:'echo build',test:'echo test'}}));
  assert.deepEqual(project.checks(),['npm.cmd run test','npm.cmd run build']);
  assert.ok(!('OPENROUTER_API_KEY' in childEnv()));
  const command=agent('auto')('verify_project',{command:'node --version'});
  assert.equal(events.at(-1).request.detail,'node --version');
  decide(events.at(-1).request.id,true);
  assert.match(await command,/v\d+\./);
  await assert.rejects(runCommand('node -e "process.exit(7)"',dir,controls.signal),/Код выхода 7/);
});
test('Cancel an active command',async t=>{
  const {dir,controls}=fixture(t);
  const started=Date.now();
  const job=runCommand('node -e "setTimeout(()=>{},10000)"',dir,controls.signal);
  setTimeout(()=>controls.abort(),900);
  await assert.rejects(job,{name:'AbortError'});
  assert.ok(Date.now()-started<5000,'Cancellation must terminate the child process');
});


test('File picker returns relative paths only and respects excluded files',t=>{
  const {dir,file,project}=fixture(t);
  fs.writeFileSync(file,'invisible content');
  fs.writeFileSync(path.join(dir,'.env'),'private');
  fs.writeFileSync(path.join(dir,'sample-2.txt'),'other');
  const files=project.browse('.','SAMPLE');
  assert.equal(files.entries.length,2);
  assert(!JSON.stringify(files).includes('content'));
  assert.equal(project.browse('.','env').entries.length,0);
  assert.throws(()=>project.browse('..',''));
});
test('Reject wholesale replacement after partial or oversized reads',t=>{
  const {file,project}=fixture(t);
  fs.writeFileSync(file,'first\r\nsecond');
  project.inspect('read_file',{...args,endLine:1});
  assert.throws(()=>project.propose('write_file',{...args,content:'first'}),/часть/);
  project.inspect('read_file',args);
  assert.equal(project.propose('write_file',{...args,content:'one\ntwo'}).after,'one\r\ntwo');
  fs.writeFileSync(file,'header\n'+'L'.repeat(15000));
  project.inspect('read_file',args);
  assert.throws(()=>project.propose('write_file',{...args,content:'short'}),/часть/);
  const edit=project.propose('edit_file',{...args,target:'header',replacement:'title'});
  assert.equal(edit.after.length,15006);
});
test('A requested revision does not approve any edit',async t=>{
  const {file,events,agent}=fixture(t);
  const job=agent()('write_file',{...args,content:'version one'});
  const {id}=events[0].request;
  assert.equal(decide(id,true,'change it'),false);
  assert.equal(decide(id,false,'x'.repeat(2001)),false);
  assert.equal(decide(id,false,'version two'),true);
  await assert.rejects(job,e=>e instanceof Denied && e.note==='version two');
  assert(!fs.existsSync(file));
});
test('Only a live job sees its corrections and each is delivered once',t=>{
  const {events,controls}=fixture(t);
  const channel=taskChannel({signal:controls.signal,send:e=>events.push(e)});
  const id=events[0].id;
  channel.setWaiting(true);
  assert.equal(steer(id,'wrong time'),false);
  channel.setWaiting(false);
  assert.equal(steer('not-a-task','negative'),false);
  assert.equal(steer(id,'  '),false);
  assert.equal(steer(id,'new instruction'),true);
  const messages=[];
  channel.flush(messages);
  channel.flush(messages);
  assert.equal(messages.length,1);
  assert.equal(messages[0].role,'user');
  assert.match(messages[0].content,/new instruction/);
  controls.abort();
  assert.equal(steer(id,'late'),false);
});
test('Plans must use a real stage number and bounded nonempty labels',()=>{
  const plan={items:['read','test'],current:2};
  assert.deepEqual(parsePlan(plan),plan);
  for(const current of [-1,0,3,1.3,'2'])assert.throws(()=>parsePlan({...plan,current}));
  assert.throws(()=>parsePlan({items:['one','  '],current:1}));
});
test('Clean terminal output before previewing it or returning it to the model',()=>{
  const log=cleanOutput('\x1b[31mTOKEN=fake-test-value\x1b[0m\nAuthorization: Bearer fake-key-here\n/work/file','/work');
  assert(!log.includes('fake'));
  assert(!log.includes('\x1b'));
  assert(log.includes('./file'));
});
test('Avoid writing back hidden sections of a file',t=>{
  const {project,file}=fixture(t);
  fs.writeFileSync(file,'token=example-value\nsample');
  project.inspect('read_file',args);
  project.restrictReplacement(args.path);
  assert.throws(()=>project.propose('write_file',{...args,content:'token=[скрыто]'}));
  assert.equal(project.propose('edit_file',{...args,target:'sample',replacement:'done'}).after,'token=example-value\ndone');
});

test('Index resolves local imports, resolves reverse dependencies and refreshes changed symbols',async t=>{
  const {dir,project}=fixture(t);
  const a=path.join(dir,'price.ts');
  fs.writeFileSync(a,'export function total(){}');
  fs.writeFileSync(path.join(dir,'cart.ts'),"import {total} from './price.js';");
  fs.writeFileSync(path.join(dir,'.env'),'not included');
  const first=await buildIndex(project);
  assert.equal(first.files.length,2);
  assert.deepEqual(JSON.parse(lookup(first,'total')).files[0].usedBy,['cart.ts']);
  assert.throws(()=>project.propose('write_file',{path:'price.ts',content:'new'}),/прочитайте/);
  fs.writeFileSync(a,'export function newPrice(){}');
  const next=await buildIndex(project);
  assert.equal(JSON.parse(lookup(next,'total')).matches,0);
  assert.equal(JSON.parse(lookup(next,'newPrice')).matches,1);
});
test('Memory is scoped to user and project, supports conflict checks and deletion',t=>{
  const {dir,project}=fixture(t);
  const store=projectMemory(dir,dir,'alice');
  const {version}=store.load();
  store.save('test first',version);
  assert.equal(projectMemory(dir,dir,'alice').load().note,'test first');
  assert.equal(projectMemory(dir,dir,'bob').load().note,'');
  assert.equal(projectMemory(dir,dir+'/other','alice').load().note,'');
  assert.equal(project.browse('.','').entries.length,0);
  assert.throws(()=>store.save('stale',version),/изменилась/);
  assert.equal(store.save('',store.load().version).note,'');
});
test('Checkpoint preflight prevents partial rollback after an external modification',t=>{
  const {project,file,dir}=fixture(t);
  const second=path.join(dir,'other.txt');
  const edits=['sample.txt','other.txt'].map(path=>project.propose('write_file',{path,content:'one'}));
  for(const edit of edits)project.commit(edit);
  fs.writeFileSync(file,'manual');
  assert.throws(()=>project.restore(edits,true),/не совпадает/);
  assert.equal(fs.readFileSync(file,'utf8'),'manual');
  assert.equal(fs.readFileSync(second,'utf8'),'one');
});
test('Checkpoint handles several edits on the same path and an empty deleted file',t=>{
  const {project,file,dir}=fixture(t);
  const other=path.join(dir,'empty.txt');
  fs.writeFileSync(other,'');
  const edits=[];
  function change(name,params){
    const edit=project.propose(name,params);
    project.commit(edit);
    edits.push(edit);
  }
  change('write_file',{...args,content:'first'});
  change('delete_file',{path:'empty.txt'});
  change('edit_file',{...args,target:'first',replacement:'final'});
  assert.equal(project.restore(edits,true).files,2);
  assert.equal(fs.existsSync(file),false);
  assert.equal(fs.readFileSync(other,'utf8'),'');
  assert.equal(project.restore(edits,false).files,2);
  assert.equal(fs.readFileSync(file,'utf8'),'final');
  assert.equal(fs.existsSync(other),false);
});
test('Verification is bounded and never schedules a declined check again',()=>{
  const project={checks:()=>['npm.cmd run test']};
  const guard=verification(true);
  assert.equal(guard.next(project),undefined);
  guard.record('edit_file',{},'done');
  assert.deepEqual(guard.next(project),{args:{}});
  for(let n=1;n<=2;n++){
    guard.record('verify_project',{},'error');
    assert.deepEqual(guard.next(project),{repair:n});
    guard.record('edit_file',{},'done');
    assert.deepEqual(guard.next(project),{args:{}});
  }
  guard.record('verify_project',{},'error');
  assert.equal(guard.next(project),undefined);
  const other=verification(true);
  other.record('edit_file',{},'done');
  other.record('verify_project',{},'skipped');
  other.record('edit_file',{},'done');
  assert.equal(other.next(project),undefined);
});
test('No fallback verification in read mode or after completed checks',()=>{
  const project={checks:()=>['node check.cjs']};
  for(const enabled of [false,true]){
    const guard=verification(enabled);
    guard.record('edit_file',{},'done');
    if(!enabled)assert.equal(guard.next(project),undefined);
    guard.record('run_command',{command:'node check.cjs'},'done');
    assert.equal(guard.next(project),undefined);
  }
});




test('context follows explicit ranges, active code and imports while hiding private files',async t=>{
  const {dir,project}=fixture(t);
  const write=(file,data)=>fs.writeFileSync(path.join(dir,file),data);
  write('store.ts',Array.from({length:300},(_,i)=>'// line '+(i+1)).join('\n'));
  write('cart.ts',"import {discount} from './discount'\nconst token = 'dummy-value-54321'");
  write('discount.ts','export function discount() {return 0.9}');
  write('secrets.ts','private example');
  write('.env','test');
  const parts=await smartContext(project,{active:'cart.ts',line:1,question:'@"store.ts" (строки 243–245) @"secrets.ts" @".env"'});
  assert.deepEqual(parts.map(f=>f.path),['store.ts','cart.ts','discount.ts']);
  assert.ok(parts[0].start<=243 && parts[0].end>=245);
  assert.match(parts[0].text,/line 245/);
  assert.doesNotMatch(parts[1].text,/dummy-value/);
  assert.match(parts[1].text,/скрыто/);
  assert.equal((await smartContext(project,{question:'привет'})).length,0);
});

test('context bounds, cursor location and tool call history',async t=>{
  const {dir,project}=fixture(t);
  for(const name of ['alpha','beta','gamma','delta']){
    fs.writeFileSync(path.join(dir,name+'.js'), ('// '+name.repeat(64)+'\n').repeat(150));
  }
  const parts=await smartContext(project,{active:'alpha.js',line:115,question:'beta gamma delta'});
  assert.equal(parts.length,3);
  assert.ok(parts[0].start<=115 && parts[0].end>=115);
  assert.ok(parts.reduce((n,part)=>n+part.text.length,0)<=4800);
  const messages=[{role:'tool',tool_call_id:'a',content:'x'.repeat(31000)},{role:'user',content:'keep'},{role:'tool',content:'y'.repeat(10000)}];
  trimTools(messages);
  assert.equal(messages[0].tool_call_id,'a');
  assert.match(messages[0].content,/сокращён/);
  assert.equal(messages[1].content,'keep');
  assert.equal(messages[2].content.length,10000);
});


test('reasoning effort follows the model across chat and agent requests',async()=>{
  const {effortLevels,effortOptions}=await import('./effort.mjs');
  const router={provider:'openrouter',model:'test:free',id:'nemotron-35-lightning-or-free'};
  assert.deepEqual(effortOptions(router,'auto'),{reasoning:{enabled:false}});
  assert.deepEqual(effortOptions(router,'enabled'),{reasoning:{enabled:true}});
  assert.deepEqual(effortOptions(router,'invalid'),{reasoning:{enabled:false}});
  const gpt={provider:'openrouter',id:'gpt-6.2-astra',model:'openai/gpt-6.2-astra'};
  assert.deepEqual(effortOptions(gpt,'high'),{reasoning:{effort:'high'}});
  assert.deepEqual(effortOptions(gpt,'max'),{reasoning:{effort:'max'}});
  assert.deepEqual(effortOptions({id:'deepseek-free',provider:'pollinations',reasoning:true},'medium'),{reasoning_effort:'medium'});
  assert.deepEqual(effortOptions({provider:'openai',direct:true,model:'gpt-5'},'low'),{reasoning_effort:'low'});
  assert.deepEqual(effortOptions({provider:'openai',direct:true,model:'gpt-4o'},'high'),{});
  assert.deepEqual(effortOptions({provider:'ollama'},'high'),{});
  assert.equal(effortLevels('direct:openai:gpt-6.3-astra').at(-1),'xhigh');
  assert.equal(effortLevels('gemini-4-neon').at(-1),'xhigh');
  assert.deepEqual(effortLevels('unknown'),[]);
});

test('trace_symbol groups references, matches whole identifiers and excludes private content',async t=>{
  const {traceSymbol,traceReport}=await import('./references.mjs');
  const {project,dir}=fixture(t);
  const write=(file,body)=>fs.writeFileSync(path.join(dir,file),body);
  write('math.js','export function total(value) { return value; }');
  write('main.ts','subtotal(3)\nconst token = "dummy-example"; total(3);');
  write('main.spec.ts','expect(total(2)).toBe(2)');
  write('.env','total');
  write('secrets.ts','total');
  const data=await traceSymbol(project,'total');
  assert.deepEqual(data.counts,{definition:1,test:1,use:1});
  assert.equal(data.hits.find(h=>h.kind==='use').line,2);
  assert.doesNotMatch(traceReport(data),/dummy-example/);
  write('main.ts','other(3);');
  assert.equal((await traceSymbol(project,'TOTAL')).counts.use,0);
  await assert.rejects(traceSymbol(project,'x'));
  await assert.rejects(traceSymbol(project,'total',AbortSignal.abort()));
});

test('trace_symbol bounds repetitive matches and supports non-Latin names',async t=>{
  const {traceSymbol,traceReport}=await import('./references.mjs');
  const {dir,project}=fixture(t);
  fs.writeFileSync(path.join(dir,'sample.py'),'def сумма():\n'+'  сумма()\n'.repeat(90));
  const result=await traceSymbol(project,'сумма');
  assert.equal(result.counts.use,90);
  assert.equal(result.partial,true);
  assert.equal(JSON.parse(traceReport(result)).hits.length,11);
});
