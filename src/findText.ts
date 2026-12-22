export const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е');

// Match rendered text so removing Markdown delimiters doesn't offset the highlight.
export function revealText(message: HTMLElement, query: string) {
  const region = message.querySelector('.msg-body, .msg-user-text') || message;
  const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
  const fragments: { node: Node; start: number; end: number }[] = [];
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = text.length;
    text += node.textContent;
    fragments.push({ node, start, end: text.length });
  }
  const pos = normalize(text).indexOf(query);
  const first = fragments.find(item => item.end > pos);
  const last = fragments.find(item => item.end >= pos + query.length);
  if (!first || !last || pos < 0 || !query) {
    message.scrollIntoView({ block: 'start' });
    message.classList.add('matched-message');
    return () => message.classList.remove('matched-message');
  }
  const range = new Range();
  range.setStart(first.node, pos - first.start);
  range.setEnd(last.node, pos + query.length - last.start);
  const pane = message.closest('.chat-scroll');
  const box = range.getBoundingClientRect();
  if (pane) pane.scrollTop += box.top - pane.getBoundingClientRect().top - pane.clientHeight / 3;
  const pre = first.node.parentElement?.closest('pre, .answer-table');
  if (pre) pre.scrollLeft += box.left - pre.getBoundingClientRect().left - 40;
  if (typeof Highlight === 'undefined') return () => {};
  CSS.highlights.set('search-hit', new Highlight(range));
  return () => { CSS.highlights.delete('search-hit'); };
}
