// English catalog, area 'privacy': the in-game privacy words: Settings > Farm's Privacy rows, "Delete this farm now" and
// its confirm (ui/privacy.js), and the "This farm was deleted" gate and every gate's privacy link (ui/farm-gate.js).
// The privacy page itself (public/privacy.html) carries both languages in the page.
import game from './privacy-game.js';
export default {
  ...game,
  // ---- the privacy page's script (js/privacy.js; the page's own text is public/privacy.html, in both languages)
  'privacy.page.err.kind': 'Pick what you would like.',
  'privacy.page.err.short': 'A few more words, please: at least {min} characters.',
  'privacy.page.err.long': 'That is over {max} characters. Could you make it a little shorter?',
  'privacy.page.err.contact': 'A contact of up to {max} characters, please.',
  'privacy.page.sending': 'Sending…',
  'privacy.page.send': 'Send my request',
  'privacy.page.err.RATE': 'Lots of requests from this network just now. Please try again a little later.',
  'privacy.page.err.FULL': 'Too many requests today. Please try again tomorrow.',
  'privacy.page.err.BAD': 'Something in the form was not right. Please check it and try again.',
  'privacy.page.err.NET': 'The server did not answer. Your words are still here: try again in a moment.',
};
