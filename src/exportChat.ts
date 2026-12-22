import type { Conversation } from './types';
import { AI_MODELS } from './data/mockData';

export function exportChat(chat: Conversation) {
  const blocks = ['# ' + chat.title];
  for (const msg of chat.messages) {
    const model = AI_MODELS.find(m => m.id === msg.modelId)?.name ?? msg.modelId ?? 'Kestrel';
    const speaker = msg.role === 'user' ? 'Вы' : model;
    blocks.push('## ' + speaker + ' · ' + msg.createdAt, msg.content);
    if (msg.interrupted) blocks.push('_Неполный ответ_');
    if (msg.failed) blocks.push('_Ответ не получен_');
    if (msg.attachments?.length) blocks.push('Вложения — ' + msg.attachments.map(a => a.name).join(', '));
    if (msg.sources?.length) {
      blocks.push('### Источники', msg.sources.map((s, i) => (i + 1) + '. ' + s.title + ' — ' + s.url).join('\n'));
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([blocks.join('\n\n') + '\n'], { type: 'text/markdown;charset=utf-8' }));
  link.download = (chat.title.replace(/[<>:"/\\|?*]/g, '_').slice(0, 100).trim() || 'Kestrel') + '.md';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
