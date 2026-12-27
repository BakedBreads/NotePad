// Where people can write to. Empty until the owner has said which address may
// be shown to everyone. Then the app shows "Send an email" in the settings.
export const MAIL = '';
export const VERSION = '2.0';

/** A mail to the support address with what helps to find a problem. Nothing is sent before the person taps "Send". */
export function mailLink({ about = '', language = '', place = '' } = {}) {
  if (!MAIL) return '';
  const facts = [`Version ${VERSION}`, language, place, navigator.userAgent, about].filter(Boolean).join('\n');
  return `mailto:${MAIL}?subject=${encodeURIComponent('Is this halal?')}&body=${encodeURIComponent(`\n\n\n---\n${facts}`)}`;
}
