// The UI and the request builder share one list, ordered by increasing effort.
const basic=['low','medium','high'];
const extended=[...basic,'xhigh'];
const full=[...extended,'max'];
const presets={
  'nemotron-35-lightning-or-free':['none','enabled'],
  'nemotron-super-vl-or-free':['none','enabled'],
  'claude-fable-5.2':full,
  'claude-mythos-5.2':full,
  'gpt-6.2-astra':full,
  'gpt-6.2-sol':full,
  'gemini-4-neon':extended,
  'gemini-4-hydrogen':extended,
  'deepseek-v4.1-flash':['none','low','high','max'],
  'gpt-6-luna-free':basic,
  'gpt-6-pro-free':basic,
  'deepseek-free':basic,
  'gpt-6-2-sol-free':basic,
  'gpt-5-3-codex-free':basic,
  'grok-4-7-free':basic,
  'mistral-large-4-free':basic,
  'kimi-k3-1-pro-free':basic,
  'nemotron-3-ultra-free':basic,
  'nemotron-3-5-lightning-free':basic,
};

export function effortLevels(id){
  if(typeof id!=='string')return [];
  if(Object.hasOwn(presets,id))return presets[id];
  if(/^direct:openai:gpt-(?:6(?:\.\d+)?(?:-astra|-sol)?|5\.[2-9](?:-codex|-mini|-nano)?)(?:-\d{4}-\d\d-\d\d)?$/i.test(id))return extended;
  if(/^direct:openai:(?:o[34](?:-mini)?|gpt-5(?:\.1)?(?:-mini|-nano|-codex)?)(?:-\d{4}-\d\d-\d\d)?$/i.test(id))return basic;
  if(/^direct:gemini:gemini-(?:helium|4-(?:neon|hydrogen))$/i.test(id))return extended;
  if(/^direct:gemini:gemini-(?:2\.5|3(?:\.\d+)?)-(?:pro|flash)(?:-|$)/i.test(id))return basic;
  return [];
}

export function effortOptions(route,level){
  const id=route.direct?'direct:'+route.provider+':'+route.model:route.id;
  const manual=effortLevels(id).includes(level);
  if(route.provider==='openrouter'){
    if(manual && level==='enabled')return {reasoning:{enabled:true}};
    if(manual && level==='none')return {reasoning:{enabled:false}};
    if(manual)return {reasoning:{effort:level}};
    if(route.model.endsWith(':free'))return {reasoning:{enabled:false}};
  }
  if(route.provider==='pollinations'&&route.reasoning)return {reasoning_effort:manual?level:'low'};
  if(manual&&route.direct)return {reasoning_effort:level};
  return {};
}
