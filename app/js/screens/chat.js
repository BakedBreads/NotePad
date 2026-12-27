// Talking with Bao.
import { button, h, icon, mark, onJelly, roundButton } from '../dom.js';
import { placeName, say, t } from '../i18n.js';
import { createBao } from '../world/bao.js';
import { namesOf, top } from './parts.js';

export function chatScreen({ chat, place, question = '', onOpen, onPlug, onClose }) {
  const bao = createBao({ size: 54, mood: 'talk' });
  const lines = h('div', { class: 'lines', role: 'log', 'aria-live': 'polite' });
  const box = h('textarea', { class: 'field', rows: '1', placeholder: t('chat.hint'), 'aria-label': t('chat.hint'), dir: 'auto', enterkeyhint: 'send' });
  const down = () => { lines.scrollTop = lines.scrollHeight; };
  const add = (who, ...inside) => { const line = h('div', { class: `say ${who}`, dir: 'auto' }, inside); lines.append(line); down(); return line; };
  let busy;
  let offered = false; // the offer to plug in an AI comes once in a conversation, not under every answer

  /** What the list says, as rows with their marks. */
  const facts = (list) => list.map((fact) => h('div', { class: 'row' }, mark(fact.status), h('div', {}, h('p', { class: 'row-name' }, namesOf({ english: fact.name.replace(/^E\d+\w*, /, '') })[0], /^E\d/.test(fact.name) ? ` (${fact.name.split(',')[0]})` : ''), h('p', { class: 'row-why' }, `${t({ ok: 'halal', note: 'note' }[fact.status] ?? fact.status)}. ${say(fact.why)}`))));
  const quick = () => h('div', { class: 'quick' }, [t('chat.q1'), t('chat.q2'), t('chat.q3'), t('chat.q4', { place: placeName(place) })].map((words) => button(words, () => send(words), { kind: 'foam' })));
  const doors = { tips: (open) => button(t('tips.title', { place: placeName(open.place) }), () => onOpen(open), { icon: 'pin', kind: 'foam' }), snacks: (open) => button(t('snack.title'), () => onOpen(open), { icon: 'search', kind: 'foam' }), scan: (open) => button(t('scan'), () => onOpen(open), { icon: 'barcode', kind: 'foam' }) };

  async function send(words) {
    const text = words.trim();
    if (!text || busy) return;
    box.value = '';
    lines.querySelector('.quick')?.remove();
    add('me', text);
    const reply = add('bao-says', h('span', { class: 'dots', role: 'img', 'aria-label': t('chat.think') }, h('i'), h('i'), h('i')));
    bao.setMood('think');
    busy = new AbortController();
    const live = h('p', {});
    const answer = await chat.ask(text, { signal: busy.signal, onText: (so) => { if (!live.isConnected) { reply.replaceChildren(live); bao.setMood('talk'); bao.talk(true); } live.textContent = so; down(); } });
    busy = undefined;
    if (!reply.isConnected) return;
    const worst = answer.facts.some(({ status }) => status === 'haram') ? 'haram' : answer.facts.some(({ status }) => status === 'doubtful') ? 'doubtful' : answer.facts.length ? 'halal' : 'talk';
    bao.talk(false);
    bao.setMood(worst);
    const offer = !chat.plugged && !offered;
    offered = true;
    reply.replaceChildren(...[
      answer.problem && h('p', {}, `${say(answer.problem.message)} ${answer.facts.length || answer.text ? t('chat.fail') : ''}`),
      answer.text && h('p', {}, answer.text), ...facts(answer.facts),
      answer.open && doors[answer.open.screen]?.(answer.open),
      answer.problem?.action?.href && button(t(answer.problem.action.label), undefined, { href: answer.problem.action.href, icon: 'external', kind: 'foam' }),
      h('p', { class: 'by' }, answer.by === 'list' ? t(offer ? 'chat.plug' : 'chat.list') : `${t('chat.ai', { x: answer.by })}. ${t('chat.scholar')}`),
      (offer || ['bad-key', 'money', 'region'].includes(answer.problem?.kind)) && button(t('chat.plugButton'), onPlug, { icon: 'plug', kind: 'tea' }),
    ].filter(Boolean));
    down();
  }

  box.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); send(box.value); } });
  box.addEventListener('input', () => { box.style.height = 'auto'; box.style.height = `${Math.min(130, box.scrollHeight + 6)}px`; });
  bao.node.addEventListener('pointerdown', (event) => { bao.poke(event.clientX, event.clientY); bao.land(0.6); });
  const node = h('section', { class: 'screen chat' }, top([bao.node, h('h1', { tabindex: '-1', style: { 'font-size': '24px', 'font-weight': '800' } }, 'Bao')], onClose, roundButton(t('chat.new'), 'again', () => { chat.forget(); busy?.abort(); offered = false; lines.replaceChildren(); start(); })),
    lines, h('form', { class: 'write', onsubmit: (event) => { event.preventDefault(); send(box.value); } }, box, onJelly(h('button', { type: 'submit', class: 'round', 'aria-label': t('chat.send') }, h('span', { class: 'on' }, icon('send'))), 'main')));
  function start() { add('bao-says', h('p', {}, t('chat.hi')), quick()); }
  start();

  // The keyboard covers the page on some phones, so the page follows what is left of the screen.
  const fit = () => { if (!node.isConnected) { window.visualViewport?.removeEventListener('resize', fit); return; } node.style.bottom = `${Math.max(0, window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop)}px`; down(); };
  window.visualViewport?.addEventListener('resize', fit);
  return { node, bao, focus: node.querySelector('h1'), level: 'page', shown() { if (question) send(question); }, leave() { busy?.abort(); } };
}
