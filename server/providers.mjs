import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const endpoints = {
  openai: ['OpenAI', 'https://api.openai.com/v1', 'OPENAI_API_KEY'],
  anthropic: ['Anthropic', 'https://api.anthropic.com/v1', 'ANTHROPIC_API_KEY'],
  gemini: ['Google', 'https://generativelanguage.googleapis.com/v1beta/openai', 'GEMINI_API_KEY'],
  deepseek: ['DeepSeek', 'https://api.deepseek.com', 'DEEPSEEK_API_KEY'],
  openrouter: ['OpenRouter', null, 'OPENROUTER_API_KEY'],
  pollinations: ['Pollinations', null, 'POLLINATIONS_API_KEY'],
};
const validModel = id => typeof id === 'string' && /^[a-z0-9][a-z0-9._/-]{0,119}$/i.test(id) && !id.includes('..') && !/^sk-|^AIza/i.test(id);
const validKey = key => typeof key === 'string' && /^[\x21-\x7e]{8,1024}$/.test(key);

// Windows DPAPI binds the file to the signed-in user. Secrets travel over stdin only.
function protect(bytes, reading = false) {
  const operation = reading ? 'Unprotect' : 'Protect';
  const script = "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; " +
    '$inputBytes=[Convert]::FromBase64String([Console]::In.ReadToEnd()); ' +
    '$result=[Security.Cryptography.ProtectedData]::'+operation+'($inputBytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); ' +
    '[Console]::Out.Write([Convert]::ToBase64String($result))';
  const result = spawnSync(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoLogo','-NoProfile','-NonInteractive','-Command',script],
    { input: bytes.toString('base64'), encoding:'utf8', windowsHide:true, timeout:10000 });
  if (result.status !== 0 || !result.stdout) throw Error('Windows не удалось открыть защищённое хранилище.');
  return Buffer.from(result.stdout,'base64');
}

export function connections(folder, preset = '') {
  const windows = process.platform === 'win32';
  const file = path.join(folder, windows ? 'providers.dpapi' : 'providers.json');
  let saved = {};
  let failed = false;
  if (fs.existsSync(file)) {
    try {
      const bytes = fs.readFileSync(file);
      saved = JSON.parse((windows ? protect(bytes,true) : bytes).toString('utf8'));
    } catch { failed = true; }
  }
  const key = id => saved[id]?.key ?? (process.env[endpoints[id][2]] || (id === 'openrouter' ? preset : ''));
  function route(id) {
    const [,provider,model] = id.split(':');
    if (!Object.hasOwn(endpoints,provider) || !endpoints[provider][1] || !validModel(model)) return null;
    const [name,base] = endpoints[provider];
    return { provider, model, direct:true, fixedTemperature:provider !== 'deepseek', name, base };
  }
  function status() {
    return {
      protected:windows, failed,
      providers:Object.fromEntries(Object.keys(endpoints).map(id => [id, {
        personal:Boolean(saved[id]?.key),
        mask:key(id) ? '••••••••' + key(id).slice(-4) : '',
        models:key(id) ? saved[id]?.models || [] : [],
      }])),
    };
  }
  function save({provider, token, models, remove}) {
    if (failed) throw Error('Не удалось открыть хранилище. Старые ключи сохранены.');
    if (!Object.hasOwn(endpoints,provider)) throw Error('Неизвестный провайдер.');
    const next = {key:'',models:[]};
    if (!remove) {
      next.key = token || key(provider);
      if (!validKey(next.key)) throw Error('Проверьте ключ. Пробелы и переносы строк недопустимы.');
      if (endpoints[provider][1]) {
        if (!Array.isArray(models) || !models.length || models.length>20 || !models.every(validModel)) {
          throw Error('Укажите от 1 до 20 идентификаторов моделей через запятую.');
        }
        next.models = [...new Set(models)];
      }
    }
    const updated = {...saved, [provider]:next};
    const bytes = Buffer.from(JSON.stringify(updated));
    const temp = file + '.' + crypto.randomUUID();
    try {
      fs.writeFileSync(temp, windows ? protect(bytes) : bytes, {mode:0o600,flag:'wx'});
      fs.renameSync(temp,file);
    } catch { throw Error('Не удалось сохранить подключение. Проверьте права на запись.'); }
    finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
    saved = updated;
    return status();
  }
  async function discover({provider,token}) {
    if (!Object.hasOwn(endpoints,provider) || !endpoints[provider][1]) throw Error('Выберите прямое подключение.');
    const secret = token || key(provider);
    if (!validKey(secret)) throw Error('Введите ключ провайдера.');
    const headers = provider==='anthropic'
      ? {'x-api-key':secret,'anthropic-version':'2023-06-01'}
      : {Authorization:'Bearer '+secret};
    let response;
    try {
      response = await fetch(endpoints[provider][1]+'/models',{headers,redirect:'error',signal:AbortSignal.timeout(10000)});
    } catch { throw Error('Нет соединения с провайдером. ID модели можно указать вручную.'); }
    if (!response.ok) {
      await response.body?.cancel();
      if ([401,403].includes(response.status)) throw Error('Нет доступа к списку моделей. Проверьте ключ и разрешения.');
      throw Error('Список недоступен ('+response.status+'). Укажите ID вручную.');
    }
    const json = await response.json();
    const ids = (json.data || []).map(m=>m.id?.replace(/^models\//,'')).filter(id=>validModel(id) &&
      !/embed|moderation|dall-e|whisper|tts|realtime|audio|imagen|veo-|image-|transcribe|sora-/i.test(id));
    if (!ids.length) throw Error('Подходящих моделей не найдено. Укажите ID вручную.');
    return {ids:[...new Set(ids)].sort()};
  }
  return {key, route, status, save, discover};
}
