// Mimi and the little pictures, drawn for this app.
// Mimi is a price tag that grew ears: the hole for the string sits on the forehead, the hem is a torn-off receipt.

const INK = '#5b2a45';
const EYES = {
  smile: '<circle cx="74" cy="124" r="7"/><circle cx="126" cy="124" r="7"/><g fill="#fff"><circle cx="76.5" cy="121.5" r="2.4"/><circle cx="128.5" cy="121.5" r="2.4"/></g>',
  listen: '<circle cx="74" cy="122" r="9"/><circle cx="126" cy="122" r="9"/><g fill="#fff"><circle cx="77.5" cy="118.5" r="3.2"/><circle cx="129.5" cy="118.5" r="3.2"/></g>',
  write: '<path d="M65 126q9 7 18 0M117 126q9 7 18 0" fill="none" stroke="#5b2a45" stroke-width="5" stroke-linecap="round"/>',
  happy: '<path d="M64 127q10-13 20 0M116 127q10-13 20 0" fill="none" stroke="#5b2a45" stroke-width="5" stroke-linecap="round"/>',
  sleep: '<path d="M65 124h18M117 124h18" fill="none" stroke="#5b2a45" stroke-width="5" stroke-linecap="round"/>',
  worry: '<circle cx="74" cy="126" r="6.5"/><circle cx="126" cy="126" r="6.5"/><path d="M62 112l14-5M138 112l-14-5" fill="none" stroke="#5b2a45" stroke-width="4" stroke-linecap="round"/>',
};
const MOUTH = {
  smile: 'M92 137q4 6 8 0q4 6 8 0', listen: 'M95 139a5 4 0 1 0 10 0a5 4 0 1 0-10 0', write: 'M95 139h10', happy: 'M90 135q10 14 20 0z', sleep: 'M96 139q4 4 8 0', worry: 'M92 142q4-5 8 0q4-5 8 0',
};
const BODY = 'M62 56H138Q147 56 152 63L171 90Q176 97 176 106V188q-12.670 15-25.330 0q-12.670 15-25.340 0q-12.660 15-25.330 0q-12.670 15-25.330 0q-12.670 15-25.340 0q-12.660 15-25.330 0V106Q24 97 29 90L48 63Q53 56 62 56Z';
const EAR_L = 'M50 74C26 58 18 20 36 12C56 4 80 30 84 62Z';
const EAR_R = 'M150 74C174 58 182 20 164 12C144 4 120 30 116 62Z';

export function mimi(mood = 'smile') {
  const eyes = EYES[mood] || EYES.smile, mouth = MOUTH[mood] || MOUTH.smile;
  return `<svg class="mimi mimi-${mood}" viewBox="0 0 200 212" aria-hidden="true">
<g fill="#fff" stroke="#fff" stroke-width="16" stroke-linejoin="round"><path d="${EAR_L}"/><path d="${EAR_R}"/><path d="${BODY}"/></g>
<g class="ear l"><path d="${EAR_L}" fill="#cdb7f6" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M50 62C36 50 31 26 40 22C51 18 66 36 71 56Z" fill="#ffd76e"/></g>
<g class="ear r"><path d="${EAR_R}" fill="#cdb7f6" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M150 62C164 50 169 26 160 22C149 18 134 36 129 56Z" fill="#ffd76e"/></g>
<path d="${BODY}" fill="#cdb7f6" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M62 160h34M62 172h54" stroke="#a98be6" stroke-width="5" stroke-linecap="round"/><path d="M134 176c-9-7-12-10-12-14.500a6 6 0 0 1 12-2a6 6 0 0 1 12 2c0 4.5-3 7.5-12 14.500z" fill="#ff8fb0"/>
<circle cx="100" cy="76" r="8" fill="#fff" stroke="${INK}" stroke-width="4"/><path class="string" d="M100 76C88 52 84 34 97 30C111 27 112 50 100 76" fill="none" stroke="#e0507f" stroke-width="4" stroke-linecap="round"/>
<g fill="#ffa9c0"><ellipse cx="54" cy="140" rx="10" ry="6.5"/><ellipse cx="146" cy="140" rx="10" ry="6.5"/></g>
<g class="eyes" fill="${INK}">${eyes}</g><path d="${mouth}" fill="${mood === 'happy' ? '#e0507f' : 'none'}" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
${mood === 'write' ? `<g transform="rotate(38 168 156)"><rect x="162" y="118" width="13" height="50" rx="3" fill="#ffd76e" stroke="${INK}" stroke-width="4"/><path d="M162 168l6.5 14l6.5-14z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>` : ''}
${mood === 'sleep' ? '<g fill="none" stroke="#a98be6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path class="z z1" d="M150 46h14l-14 16h14"/><path class="z z2" d="M174 18h11l-11 13h11"/></g>' : ''}</svg>`;
}

const I = (body, extra = '') => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${body}</svg>`;
export const icon = {
  mic: I('<rect x="8.5" y="2.8" width="7" height="11.4" rx="3.5"/><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500v3"/>'),
  cam: I('<path d="M4.5 7.500h3l1.6-2.600h5.800l1.6 2.600h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.500z"/><circle cx="12" cy="13.2" r="3.7"/>'),
  stop: I('<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor"/>'),
  gear: I('<path d="M12 3.200l1.5 2.5 2.9-.5.9 2.8 2.8 1-.6 2.900L21.3 14l-2 2.1.9 2.8-2.8 1-1.4 2.600L12 21.200l-4 1.3-1.4-2.6-2.8-1 .9-2.8-2-2.1 1.8-2.1-.6-2.9 2.8-1 .9-2.8 2.9.5z" transform="translate(0 -.6) scale(1 .98)"/><circle cx="12" cy="12.3" r="3"/>'),
  sound: I('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.500a7.6 7.6 0 0 1 0 11"/>'),
  mute: I('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
  sheet: I('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.300h17M3.5 14.700h17M9.5 9.300V20"/>'),
  box: I('<path d="M4 9.500h16V19a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 19zM3 6.500h18v3H3zM12 6.500v14"/><path d="M12 6.300C10 2.8 6.3 2.6 6.8 4.800c.3 1.3 2.7 1.6 5.2 1.500c2.5.1 4.9-.2 5.2-1.500C17.7 2.6 14 2.8 12 6.300z"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  minus: I('<path d="M5 12h14"/>'),
  trash: I('<path d="M4.5 7h15M9.5 7V4.500h5V7M6.5 7l.9 12.200a1.5 1.5 0 0 0 1.5 1.300h6.200a1.5 1.5 0 0 0 1.5-1.300L17.5 7M10 11v5.500M14 11v5.5"/>'),
  close: I('<path d="M6.5 6.500l11 11M17.5 6.500l-11 11"/>'),
  check: I('<path d="M5 12.500l4.7 4.700L19.5 7.5"/>'),
  save: I('<path d="M12 3.500v11M7.5 10.500l4.5 4.5 4.5-4.500M4.5 16v3A1.5 1.5 0 0 0 6 20.500h12a1.5 1.5 0 0 0 1.5-1.500v-3"/>'),
  share: I('<path d="M12 14.500V3.500M8 7l4-4 4 4M7 10.500H6A1.5 1.5 0 0 0 4.5 12v7A1.5 1.5 0 0 0 6 20.500h12a1.5 1.5 0 0 0 1.5-1.500v-7a1.5 1.5 0 0 0-1.5-1.500h-1"/>'),
  open: I('<path d="M3.5 18.500V6A1.5 1.5 0 0 1 5 4.500h4l2 2.500h7.500A1.5 1.5 0 0 1 20 8.500V10M3.5 18.500l2.6-7.300A1.8 1.8 0 0 1 7.8 10h12.400a1 1 0 0 1 .9 1.300l-2.3 7.200a1.5 1.5 0 0 1-1.4 1H4.500a1 1 0 0 1-1-1z"/>'),
  fresh: I('<path d="M12 3.500l1.9 5.1 5.1 1.9-5.1 1.900L12 17.500l-1.9-5.100L5 10.500l5.1-1.900zM18.5 15.500l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>'),
  list: I('<path d="M9 6.500h11M9 12h11M9 17.500h11"/><g fill="currentColor" stroke="none"><circle cx="4.8" cy="6.5" r="1.7"/><circle cx="4.8" cy="12" r="1.7"/><circle cx="4.8" cy="17.5" r="1.7"/></g>'),
  back: I('<path d="M8.500 4.500L4 9l4.500 4.500M4 9h10.500a5.300 5.300 0 0 1 0 10.600H9"/>'),
  again: I('<path d="M15.500 4.500L20 9l-4.500 4.500M20 9H9.500a5.300 5.300 0 0 0 0 10.600H15"/>'),
  heart: I('<path d="M12 20C5.5 15.3 3.5 12.3 3.5 9a4.5 4.5 0 0 1 8.5-2a4.5 4.5 0 0 1 8.5 2c0 3.3-2 6.3-8.5 11z"/>'),
  eye: I('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
};
