import type { ChatAttachment } from './types';

export type Draft = { text: string; attachments: ChatAttachment[] };
export const emptyDraft: Draft = { text: '', attachments: [] };

// Attachments stay in RAM. Text belongs to this device, profile and conversation.
function key(userId: string, id: string) {
  return 'kestrel:draft:' + JSON.stringify([userId, id]);
}

export function readDraft(userId: string, id: string): Draft {
  try {
    return { text: localStorage.getItem(key(userId, id)) || '', attachments: [] };
  } catch {
    return emptyDraft;
  }
}

export function writeDraft(userId: string, id: string, text: string) {
  try {
    if (text) localStorage.setItem(key(userId, id), text);
    else localStorage.removeItem(key(userId, id));
    return true;
  } catch {
    return false;
  }
}

export function hasDraft(draft: Draft) {
  return !!(draft.text || draft.attachments.length);
}
