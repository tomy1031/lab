// てのひら王国 — できごと（確率で 起きる イベント）
//
// The kingdom "rolls the dice" about every 10 seconds of kingdom time. Every event in the table below has
// its own chance per roll (`odds`: 1 in N), so the same events come at different moments every day, and
// the rare ones may take many days to show up — or never. The last one is the namesake: 1 in 8,000,000,000.
//
//   ev(id, icon, name, odds, { calm, night, can, run })
//     odds   N (1 in N per roll), or (state) => N. 0 / Infinity = cannot happen now.
//     calm   a trouble: only while no prayer is waiting (one trouble at a time)
//     night  only after sunset
//     can    (state) => boolean, extra condition
//     good   luck: its chance is multiplied by the kingdom's luck, which grows with every prayer you answer
//     run    () => false when it could not happen after all (then nothing is recorded)
//
// main.js hands in `api` (the things an event may do). Nothing here touches three.js directly.

export function createFate(api) {
  const { state: s, rand, pick, log, gain, puff } = api;
  const E = [];
  const ev = (id, icon, name, odds, o = {}) => E.push({ id, icon, name, odds, ...o });
  const people = (n) => Math.max(1, Math.round(n));

  // ── troubles: a villager prays, you may help (or not)
  ev('fox', '🦊', 'キツネの コンタが パンを ねらう', 30, { calm: true, can: () => s.chapter >= 4 && s.food >= 3, run: () => api.spawnIntruder('fox') });
  ev('hang', '🆘', '村人が がけから おちそうに なる', 35, { calm: true, can: () => s.chapter >= 2, run: () => api.startHang() });
  ev('quake', '🫨', 'じしん', 35, { calm: true, can: () => s.quakeMode === 'auto' && s.chapter >= 2 && s.quakeCool <= 0, run: () => api.quake(0.8) });
  ev('spy', '🥷', 'スパイが しのびこむ', 75, { calm: true, can: () => s.chapter >= 6 && api.count('market') > 0, run: () => api.spawnIntruder('spy') });
  ev('drought', '☀️', '日でり', 90, { calm: true, can: () => s.chapter >= 2, run: () => api.startDrought() });
  ev('fire', '🔥', 'かじ', 110, { calm: true, can: () => s.chapter >= 3, run: () => api.startFire() });
  ev('wind', '🌪️', 'つむじ風', 180, { calm: true, can: () => s.chapter >= 2, run: () => api.whirlwind() });

  // ── everyday luck
  ev('star', '🌠', '流れ星', 20, { night: true, run: () => { api.shootingStar(); gain({ faith: 2, happy: 1 }); log('🌠 流れ星。みんなで ねがいごと'); } });
  ev('baby', '👶', '赤ちゃんが 生まれる', () => (api.room() > 0 && s.pop >= 4 ? (s.happy >= 60 ? 9 : 25) : 0),
    { run: () => { api.addPeople(1, 'baby'); gain({ happy: 2 }); log('👶 赤ちゃんが 生まれた！'); } });
  ev('settlers', '🧳', '移住の 一家が やって くる', () => (s.happy >= 50 ? 16 : 60), { can: () => s.chapter >= 2,
    run: () => {
      const room = api.room();
      if (room <= 0) { log('🧳 移住の 一家が 来たが、家が なくて 帰った'); api.kingSay('家が たりんのう…'); return; }
      const n = Math.min(room, pick([2, 2, 3, 4])); api.boatIn(n); log(`⛵ 移住の 一家 ${n} 人が ひっこして きた`);
    } });
  ev('rain', '🌦️', '通り雨', 60, { run: () => api.rain() });
  ev('merchant', '⛵', '旅の 商人の 船', 60, { can: () => s.chapter >= 2, run: () => api.merchant() });
  ev('boast', '📣', 'トナリ王の じまん', 75, { can: () => !!s.rival, run: () => api.boast() });
  ev('birds', '🕊️', 'わたり鳥の むれ', 60, { run: () => { api.birds(); gain({ happy: 1 }); log('🕊️ わたり鳥の むれが 通った'); } });
  ev('fish', '🎣', '大漁', 110, { run: () => { api.fish(); const n = people(4 + s.pop / 8); gain({ food: n }); puff(`🐟 +${n}`, api.shore(), 1.6, 2, 1.8, 'g'); log(`🎣 大漁！ 🍞+${n}`); } });
  ev('harvest', '🌾', '大豊作', 130, { can: () => api.count('windmill') > 0 && !s.drought,
    run: () => { api.ripe(); const n = people(6 + s.pop / 4); gain({ food: n, happy: 2 }); puff(`🌾 +${n}`, api.wheatPos(), 1.7, 2, 2, 'g'); log(`🌾 大豊作！ 🍞+${n}`); } });
  ev('mice', '🐀', 'ねずみが パンを かじる', 150, { can: () => s.food > 12, run: () => { const n = people(3 + s.pop / 6); gain({ food: -n }); log(`🐀 ねずみに パンを ${n} こ かじられた`); api.someoneSay('🐀 こら〜！', 'a'); } });
  ev('ghost', '👻', 'おばけが 出る', 150, { night: true, run: () => api.ghost() });
  ev('rainbow', '🌈', 'にじが かかる', 180, { run: () => { api.rainbow(); gain({ happy: 6 }); log('🌈 にじが かかった。みんな 手を とめて 見上げる'); } });
  ev('gift', '🎁', 'トナリアから おくりもの', 180, { can: () => s.friends, run: () => { gain({ food: 4, gold: 2 }); log('🎁 トナリアから おくりものが とどいた 🍞+4 💰+2'); api.rivalSay('この あいだの おれいじゃ'); } });
  ev('wedding', '💍', 'けっこん式', 220, { can: () => s.pop >= 6 && s.festival <= 0, run: () => { api.festival(14); gain({ happy: 5 }); log('💍 けっこん式！ 国じゅうで おいわい'); } });
  ev('lamb', '🐑', 'ヒツジの 赤ちゃん', 300, { can: () => api.animalCount() < 6, run: () => { api.addSheep(); log('🐑 ヒツジの 赤ちゃんが 生まれた'); } });
  ev('mushroom', '🍄', 'ふしぎな きのこ', 300, { run: () => { gain({ happy: 4 }); api.dance(3); log('🍄 ふしぎな きのこを 食べて、なぜか おどりだす'); } });
  ev('circus', '🎪', '旅の サーカス', 360, { can: () => s.pop >= 10 && s.gold >= 3 && s.festival <= 0, run: () => { gain({ gold: -3, happy: 8 }); api.circus(); api.festival(24); log('🎪 旅の サーカスが 来た！ 💰-3'); } });
  ev('cold', '🤧', 'かぜが はやる', 360, { can: () => s.pop >= 8 && !(s.sickT > 0), run: () => { s.sickT = 45; gain({ happy: -3 }); log('🤧 かぜが はやって、みんな ちょっと のろのろ'); api.someoneSay('🤧 はっくしょん！', 'a'); } });
  ev('birthday', '🎂', '王さまの たんじょう日', 400, { can: () => s.festival <= 0, run: () => { api.kingSay('きょうは わしの たんじょう日じゃ！'); api.festival(18); gain({ happy: 4 }); log('🎂 王さまの たんじょう日。きょうは おいわい'); } });
  ev('balloon', '🎈', '気球の おとしもの', 500, { run: () => api.balloon() });
  ev('goldvein', '⛏️', '金の 鉱脈が 見つかる', 600, { run: () => { api.goldRain(); const n = people(12 + s.pop / 4); gain({ gold: n }); log(`⛏️ 金の 鉱脈を 見つけた！ 💰+${n}`); api.kingSay('金じゃ！ 金が 出たぞ！'); } });

  // ── the land itself
  ev('wave', '🌊', '大波が 岸を けずる', 110, { calm: true, can: () => s.land >= 0 && s.chapter >= 4 && !(s.bites && s.bites.length), run: () => api.bigWave() });
  ev('rise', '🌋', '島が もり上がる', 700, { can: () => api.canGrow(), run: () => api.growLand(1, 'rise') });

  // ── rare
  ev('starfall', '🌌', '流星群', 400, { night: true, run: () => { api.shootingStar(true); gain({ faith: 8, happy: 8 }); log('🌌 ほしが つぎつぎと ふって くる…'); } });
  ev('ruins', '🗿', '古い いせきが 見つかる', 1200, { run: () => { api.addMonument(); gain({ gold: 10, faith: 5 }); log('🗿 畑から 古い いせきが 出て きた 💰+10 ✨+5'); } });
  ev('wizard', '🧙', '旅の まほうつかい', 2000, { run: () => api.wizard() });
  ev('whale', '🐋', '空とぶ くじら', 3000, { run: () => api.whale() });
  ev('dragon', '🐉', 'りゅうが 空を とぶ', 5000, { run: () => api.dragon() });
  ev('meteor', '☄️', 'いんせきが おちる', 8000, { run: () => api.meteor() });
  ev('unicorn', '🦄', 'ユニコーンが あらわれる', 30000, { run: () => api.unicorn() });
  ev('ufo', '🛸', 'UFO が ヒツジを つれて いく', 100000, { run: () => api.ufo() });
  ev('miracle', '🌟', '80億分の 1 の きせき', 8e9, { run: () => api.miracle() });

  // ── conditional
  ev('rivalGrow', '🏗️', 'トナリアに 新しい 建物', () => (s.rival && s.storyIdx >= 5 ? (api.ourScore() > api.rivalScore() + 15 ? 40 : 240) : 0), { run: () => api.rivalGrow() });
  ev('leave', '🥀', 'はらぺこで 国を 出る 一家', 6, { can: () => s.food === 0 && s.happy < 40 && s.pop > 4, run: () => { api.removePeople(1); log('🥀 はらぺこに たえかねて、ひとりが 国を 出て いった'); } });

  // the ones worth wishing for
  for (const e of E) e.good = /^(star|starfall|birds|merchant|fish|harvest|rainbow|gift|wedding|lamb|circus|birthday|balloon|goldvein|rise|ruins|wizard|whale|dragon|meteor|unicorn|ufo|miracle)$/.test(e.id);
  const byId = Object.fromEntries(E.map((e) => [e.id, e]));
  const oddsOf = (e) => { const n = typeof e.odds === 'function' ? e.odds(s) : e.odds; return n > 0 && isFinite(n) ? n : 0; };
  const fmtOdds = (n) => (n >= 1e8 ? `${Math.round(n / 1e8)}億回に 1回` : n >= 1e4 ? `${+(n / 1e4).toFixed(1)}万回に 1回` : `${Math.round(n).toLocaleString('ja-JP')}回に 1回`);
  // the odds printed in the book: the usual value for events whose odds move with the kingdom
  const bookOdds = { baby: 9, settlers: 16, rivalGrow: 40 };
  const fate = { rollT: 8, holdT: 0, rolls: 0, last: null, lastT: 0 };

  function happen(e, n) {
    if (e.run() === false) return false;
    s.seen[e.id] = (s.seen[e.id] || 0) + 1; s.today[e.id] = (s.today[e.id] || 0) + 1;
    const first = s.seen[e.id] === 1, text = `${e.icon} ${e.name}`, odds = fmtOdds(n || bookOdds[e.id] || oddsOf(e) || 1);
    fate.last = { id: e.id, text, odds }; fate.lastT = 12; fate.holdT = 5;
    if (n >= 150 || first) api.chron(`${text}（${odds}）`);
    if (n >= 1000) api.banner(`🎲 ${odds}！ ${text}`);
    else if (n >= 150) log(`🎲 めずらしい できごと（${odds}）`);
    api.dirty();
    return true;
  }
  function roll() {
    fate.rolls++;
    const night = api.night(), calm = api.calm(), luck = api.luck();
    for (const e of [...E].sort(() => Math.random() - 0.5)) {
      const n = oddsOf(e);
      if (!n || Math.random() * n >= (e.good ? luck : 1)) continue;
      if ((e.calm && !calm) || (e.night && !night) || (e.can && !e.can(s))) continue;
      if (happen(e, n)) return;
    }
  }
  // dt: kingdom seconds (already scaled by the day's pace)
  fate.tick = (dt) => {
    if (fate.lastT > 0) { fate.lastT -= dt; if (fate.lastT <= 0) api.dirty(); }
    if (fate.holdT > 0) { fate.holdT -= dt; return; }
    fate.rollT -= dt;
    if (fate.rollT <= 0) { fate.rollT = rand(6, 14); roll(); }
  };
  fate.fire = (id) => { const e = byId[id]; return !!e && happen(e, bookOdds[id] || oddsOf(e) || 1); };
  fate.events = E;
  fate.list = () => E.map((e) => { const n = bookOdds[e.id] || (typeof e.odds === 'function' ? 0 : e.odds); return { id: e.id, icon: e.icon, name: e.name, n, odds: n ? fmtOdds(n) : 'ときどき', seen: s.seen[e.id] || 0 }; })
    .sort((a, b) => a.n - b.n);
  fate.fmtOdds = fmtOdds;
  return fate;
}
