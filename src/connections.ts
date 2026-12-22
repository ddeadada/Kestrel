import { useEffect, useState } from 'react';
import type { AIModel } from './types';

export const services = [
  { id:'openai', name:'OpenAI', label:'GPT', sample:'gpt-4.1-mini' },
  { id:'anthropic', name:'Anthropic', label:'Claude', sample:'claude-sonnet-4-6' },
  { id:'gemini', name:'Google', label:'Gemini', sample:'gemini-helium' },
  { id:'deepseek', name:'DeepSeek', label:'DeepSeek', sample:'deepseek-chat' },
  { id:'openrouter', name:'OpenRouter', label:'OpenRouter', sample:'' },
  { id:'pollinations', name:'Pollinations', label:'Pollinations', sample:'' },
] as const;
export type Service = typeof services[number];
export type Options = {protected:boolean; failed:boolean; providers:Record<string,{mask:string;models:string[];personal:boolean}>};
export function directModels(options?: Options): AIModel[] {
  return services.flatMap(({id,name}) => {
    if (name==='OpenRouter' || name==='Pollinations') return [];
    return (options?.providers[id]?.models ?? []).map((model): AIModel=>({
      id:'direct:'+id+':'+model, name:model, provider:name, category:'direct',
      contextWindow:'свой ключ', inputPricePer1M:0, outputPricePer1M:0,
      fixedTemperature:id!=='deepseek', avgLatencySec:0, description:'Прямое подключение к '+name,
    }));
  });
}
export function useConnections() {
  const [options,setOptions]=useState<Options>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let controller:AbortController;
    function load(){
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      fetch('/api/settings/keys',{signal,cache:'no-store'}).then(async r=>{
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!data.providers) throw Error();
        if (!signal.aborted) { setOptions(data); setError(''); }
      }).catch(()=>{if(!signal.aborted)setError('Не удалось получить настройки. Перезапустите Kestrel.');});
    }
    load();
    window.addEventListener('providers-changed',load);
    return ()=>{window.removeEventListener('providers-changed',load);controller.abort();};
  },[]);
  return {options, error, models:directModels(options)};
}
