// js/i18n.js — 画面の ことば（日本語・英語）
const T = {
  title: ['みなもヨガ', 'Minamo Yoga'], tag: ['湖の上で、ゆっくりほどける', 'Slowly unwind on a quiet lake'],
  range: ['{a}〜{b}分', '{a}–{b} min'], mins: ['{n}分', '{n} min'], time: ['時間', 'Time'], style: ['すすめ方', 'Style'], more: ['ポーズを多めに', 'More poses'], long: ['1つを長めに', 'Longer holds'],
  focus: ['中心にする所', 'Focus'], poses: ['ポーズ', 'Poses'], chips: ['さわって、足す・はずす', 'Tap to add or remove'], reset: ['おまかせに戻す', 'Reset'], begin: ['はじめる', 'Begin'], est: ['約{n}分', 'About {n} min'], count: ['{n}ポーズ', '{n} poses'], short: ['このポーズだと、約{n}分です', 'With these poses: about {n} min'],
  sitAny: ['光の輪に合わせて、ゆっくり呼吸するだけです。', 'Simply breathe along with the ring of light.'],
  left: ['あと約{n}分', '~{n} min left'], leftLast: ['もうすぐ、おわります', 'Almost there'],
  practice: ['ポーズをひとつずつ', 'One pose at a time'], stay: ['ただ、ながめる', 'Just be here'], settings: ['設定', 'Settings'], back: ['もどる', 'Back'], close: ['とじる', 'Close'],
  pause: ['ひと休み', 'Pause'], resume: ['つづける', 'Resume'], next: ['つぎへ', 'Next'], end: ['おわる', 'End'], prev: ['まえへ', 'Previous'],
  inhale: ['吸う', 'in'], exhale: ['吐く', 'out'], turnL: ['左から見る', 'From the left'], turnR: ['右から見る', 'From the right'], front: ['正面', 'Front'],
  voice: ['声', 'Voice'], music: ['音楽', 'Music'], nature: ['自然の音', 'Nature'], caps: ['字幕', 'Subtitles'], capOff: ['なし', 'Off'], capOn: ['あり', 'On'], capBoth: ['日英', 'Both'],
  breathS: ['呼吸の音', 'Breath sound'], palms: ['手の灯り', 'Palm lights'], on: ['オン', 'On'], off: ['オフ', 'Off'], sky: ['景色', 'Scenery'], auto: ['おまかせ', 'Auto'], dawn: ['夜明け', 'Dawn'], day: ['昼', 'Day'], dusk: ['夕暮れ', 'Dusk'], night: ['夜', 'Night'],
  recenter: ['正面を合わせる', 'Re-center'], lang: ['ことば', 'Language'],
  done: ['おつかれさまでした', 'Beautifully done'], bloom: ['睡蓮が、ひとつ咲きました', 'A water lily has opened for you'], total: ['これまでに {n} 回・{m} 分', 'Sessions so far: {n}  ·  {m} min'], menu: ['メニューへ', 'Menu'], linger: ['もう少し、ここにいる', 'Stay a little longer'],
  stayName: ['ただ、ここにいる', 'Just Being Here'], stayHint: ['何もしなくて大丈夫', 'Nothing to do'],
};
export const i18n = { lang: 'ja', get i() { return this.lang === 'en' ? 1 : 0; }, t(k, v) { let s = T[k][this.i]; if (v) for (const n in v) s = s.replace(`{${n}}`, v[n]); return s; }, p(a) { return a[this.i]; } };
export const t = (k, v) => i18n.t(k, v), pick = (a) => i18n.p(a);
