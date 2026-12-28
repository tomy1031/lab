// Runner: plays one scenario variant — NPC lines (pre-generated voices), the learner's spoken
// answers (Gemini Live judges them and picks the branch), retries/hints, off-script replies in the
// NPC's own Live voice, optional free talk, and the closing report. Without Gemini Live the Ear listens instead
// (audio/ear.js): recognised words are compared with the example answers (hear.js); where nothing can recognise
// them, an answer opens only after a voice was heard, and the learner compares both voices by ear.
import { LiveBrain } from './brain.js';
import { turnNote, freeTalkNote, endNote, offlineJudge, offlineReport, offlineInterviewReport } from './judge.js';
import { LIVE_MODELS, THINKING_MODEL } from './live.js';
import { resolveCharacter } from '../content/lines.js';
import { voiceUrl } from '../content/index.js';
import { UTILITY_LINES } from '../content/cast.js';
import { judgeSpoken, readingsFrom, readableKana } from './hear.js';
import { misfitsFor } from './misfit.js';
import { voiceNeed } from '../audio/ear.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/** The first word of each example, and how much is still to come: 「はじめまして。 ・・・・」 */
export function firstWords(list) {
  const out = new Map();
  for (const x of list) {
    let first = x.match(/^[^\s、。！？]+[、。！？]?/u)?.[0] || x;
    if (first.replace(/[、。！？]/gu, '').length > x.replace(/[\s、。！？]/gu, '').length * 0.6) first = `${[...x].slice(0, 2).join('')}…`;
    out.set(first, Math.max(out.get(first) || 0, [...x].length - [...first].length));
  }
  return [...out].map(([first, rest]) => ({ first, rest }));
}

export class Runner {
  constructor(o) {
    Object.assign(this, o); // lesson, variant, stage, bubble, turn, toast, sound, mic, ear, voice, settings, apiKey, onDone, log, events
    this.chars = Object.fromEntries(this.variant.characters.map((c) => { const r = resolveCharacter(c); return [r.id, r]; }));
    this.main = resolveCharacter(this.variant.characters[0]);
    this.nodes = Object.fromEntries(this.variant.nodes.map((n) => [n.id, n]));
    // job interviews (ITビジネス編 Story C): every answer and the final evaluation are judged against an
    // interviewer's rubric on Gemini Live
    this.interview = this.lesson.format === 'interview';
    this.turns = [];
    this.k = 0;
    this.brain = null;
    this.cur = null;
    this.stopped = false;
    this.npcBusy = false;
    this.log = o.log || (() => {});
    // 'practice' = れんしゅう: hints, and answer examples after a moment to think. 'real' = ほんばん: no examples, no hints.
    this.mode = o.mode === 'real' && o.apiKey ? 'real' : 'practice';
    this.misfits = shuffle(misfitsFor(this.variant)); // set phrases that do not belong here, one per use
    this.voice.onChange = () => { if (this.cur) this.promptCard(); else if (this.fb) this.turn.set({ playing: this.voice.playing }); };
  }

  get live() { return !!this.brain?.live; }

  /** Tell the guide (ネクマックス) what is happening: listen, judged, hint, npc. */
  emit(ev) { try { this.events?.({ exam: this.mode === 'real', ...ev }); } catch (e) { this.log('navi', String(e)); } }

  // ------------------------------------------------------------- lifecycle
  async begin() {
    this.mic.onChunk = (b64) => { if (this.mic.sending && this.brain?.live) this.brain.audio(b64); };
    if (this.apiKey) {
      this.toast.show('Gemini Live に つないで います… Connecting', 0);
      this.brain = new LiveBrain({
        apiKey: this.apiKey,
        lesson: this.lesson,
        variant: this.variant,
        character: this.main,
        learnerName: this.settings.name,
        silenceMs: this.settings.slowSpeaker ? 1800 : this.interview ? 1600 : 1300,
        model: this.settings.model || undefined,
        // Live's own Extended Thinking model cannot return verdicts yet (its function calls fail): opt-in only
        models: this.interview && this.settings.liveThinking ? [THINKING_MODEL, ...LIVE_MODELS] : undefined,
        thinkingLevel: this.settings.thinkingLevel || 'MEDIUM',
        trace: (window.KT && (window.KT.trace = [])) || undefined,
        on: {
          status: (s, d) => this.log('live', s, d),
          heard: (t) => this.onHeard(t),
          judge: (r) => this.onJudge(r),
          npcAudio: (b64) => this.onLiveAudio(b64),
          npcText: (t) => this.onLiveText(t),
          npcDone: () => this.onLiveDone(),
          error: (reason) => this.onLiveError(reason),
        },
      });
      const ok = await this.brain.connect();
      this.toast.show(ok ? `Gemini Live ✓ (${this.brain.model})` : `Gemini Live: ${this.liveErrorText(this.brain.lastError || 'offline')} — offline practice`, 3000);
      if (!ok) this.brain = null;
    }
    if (this.mode === 'real' && !this.brain) {
      // ほんばん needs Gemini Live to judge free answers; without it, fall back to れんしゅう
      this.mode = 'practice';
      this.toast.show('ほんばんは Gemini に つながらないので、れんしゅうに します', 4000);
    }
    if (this.variant.call) {
      this.toast.show('📞 でんわ です · The phone is ringing', 3000);
      await this.sound.ring(2);
    }
    if (this.variant.entrance === 'knock') {
      this.toast.show('コン、コン、コン · You knock on the door', 2600);
      await this.sound.knock(3);
    }
    await this.go(this.variant.start);
  }

  stop() {
    this.stopped = true;
    this.closeMic();
    this.brain?.close();
    this.brain = null;
    this.stopTimers();
    this.voice.onChange = null; this.voice.stop();
    this.fb?.next();
    for (const p of this.stage.people.values()) p.speaker?.stop();
    this.bubble.hide();
    this.turn.hide();
  }

  liveErrorText(reason) {
    return {
      badKey: 'API key was rejected', rateLimited: 'quota used up for now', modelNotFound: 'no Live model available', network: 'network error', timeout: 'no answer', noKey: 'no API key',
    }[reason] || reason;
  }

  onLiveError(reason) { if (this.brain) this.brain.lastError = reason; }

  // ----------------------------------------------------------------- script
  async go(id) {
    let nodeId = id;
    while (nodeId && !this.stopped) {
      const node = this.nodes[nodeId];
      if (!node) break;
      if (node.learner) await this.stage.learner(node.learner); // interviews: walk to the chair, sit, stand
      if (node.focus) this.stage.focus(node.focus);
      this.lastSay = node.say || [];
      await this.say(this.lastSay);
      if (this.stopped) return;
      if (node.end) break;
      if (node.listen) nodeId = await this.listen(node);
      else if (node.nextRandom) nodeId = pick(node.nextRandom);
      else nodeId = node.next;
    }
    if (this.stopped) return;
    if (this.variant.freeTalk && this.live) await this.freeTalk();
    await this.finish();
  }

  /** Speak scripted lines (picking one of the alternatives). */
  async say(lines, { remember = true } = {}) {
    this.npcBusy = true;
    if (lines.length) this.emit({ type: 'npc' });
    this.closeMic();
    this.turn.set({ mode: 'npc', promptEn: 'Listen…', mic: this.mic.state, settings: this.settings });
    const spoken = [];
    for (const [i, line] of lines.entries()) {
      if (this.stopped) break;
      const node = this.variant.nodes.find((n) => n.say === lines);
      const altIdx = line.alts?.length ? Math.floor(Math.random() * (line.alts.length + 1)) - 1 : -1;
      const chosen = altIdx >= 0 ? { ...line, ...line.alts[altIdx] } : line;
      const lineId = node ? `${this.variant.id}/${node.id}_${i}${altIdx >= 0 ? `_a${altIdx}` : ''}` : null;
      await this.speakLine(line.who, chosen, lineId, line.gesture, line.target);
      spoken.push({ name: this.chars[line.who]?.nameJa, ja: chosen.ja, en: chosen.en });
      await sleep(220);
    }
    if (remember) this.lastSpoken = spoken.length ? spoken : this.lastSpoken || [];
    this.npcBusy = false;
    return spoken;
  }

  /** One line: bubble + gesture + voice (pre-generated → speech synthesis → silent reading time). */
  async speakLine(who, line, lineId, gesture, target) {
    const entry = this.stage.people.get(who);
    const char = this.chars[who] || entry?.char;
    this.stage.ensureSpeakers();
    this.stage.setSpeaking(who);
    if (gesture && entry?.person) entry.person.gesture(gesture, { target: target ? this.stage.propPosition(target) : null });
    this.bubble.show({ name: char?.nameJa || who, id: who, line, settings: this.settings });
    this.placeBubble(who);
    const url = lineId ? voiceUrl(lineId) : null;
    const t0 = performance.now();
    const est = Math.max(1.2, [...(line.kana || line.ja)].length * 0.14) * 1000;
    const tick = setInterval(() => { this.placeBubble(who); this.bubble.setProgress((performance.now() - t0) / (est * 0.85)); }, 50);
    try {
      if (url && entry?.speaker) await entry.speaker.playUrl(url, this.settings.rate || 1);
      else await this.synth(line, est, who);
    } catch (e) {
      this.log('audio', String(e));
      await this.synth(line, est, who);
    }
    clearInterval(tick);
    this.bubble.setProgress(1);
    this.stage.setSpeaking(null);
  }

  /** Browser speech synthesis if available (lines not recorded yet), otherwise reading time. */
  synth(line, est, who) {
    return new Promise((resolve) => {
      const voices = window.speechSynthesis?.getVoices?.() || [];
      const ja = voices.find((v) => v.lang?.startsWith('ja'));
      this.stage.fakeTalk(who, est);
      if (!ja || this.settings.noSynth) { setTimeout(resolve, est + 400); return; }
      const u = new SpeechSynthesisUtterance(line.ja);
      u.voice = ja; u.lang = 'ja-JP'; u.rate = (this.settings.rate || 1) * 0.95;
      const done = () => { clearTimeout(guard); this.stage.fakeTalk(who, 0); resolve(); };
      const guard = setTimeout(done, est * 2.5 + 1500);
      u.onend = done; u.onerror = done;
      window.speechSynthesis.speak(u);
    });
  }

  placeBubble(who) {
    const head = this.stage.app.headPosition();
    const entry = this.stage.people.get(who);
    if (entry?.person) this.bubble.follow(entry.person.topWorld(), head);
    else {
      const dir = this.stage.app.camera.getWorldDirection(head.clone()).setY(0).normalize();
      const p = head.clone().addScaledVector(dir, 1.25); p.y += 0.22;
      this.bubble.follow(p, head);
    }
  }

  async playUtility(key, who = this.main.id) {
    const u = UTILITY_LINES[key];
    if (!u) return;
    await this.speakLine(who, u, `_cast/${who}_${key}`);
  }

  // ----------------------------------------------------------------- listen
  openMic() {
    if (!this.live) { this.openEar(); return; }
    if (this.mic.state !== 'on') return;
    this.mic.sending = true;
    this.sound.blip('listen');
  }

  closeMic() {
    if (this.mic.sending) { this.mic.sending = false; this.brain?.micPause(); }
    this.ear.close();
  }

  /** Practice without Gemini Live: wait for the learner's voice (or, with no microphone, for 「よんだよ」). */
  openEar() {
    const c = this.cur;
    if (!c || c.free || this.npcBusy || this.voice.playing || this.stopped) return;
    const mode = this.ear.mode;
    if (mode !== 'read') {
      if (mode !== 'push') this.sound.blip('listen');
      const shortest = Math.min(...c.li.branches.map((b) => [...(b.exampleJa || '')].length));
      this.ear.open({
        partial: (t) => { c.talking = true; c.heard = this.readable(t); c.notice = null; this.promptCard(); },
        speech: (guesses) => { if (this.cur === c) this.onSpeech(guesses); },
        voice: ({ unsure }) => { if (this.cur === c) this.onVoice(unsure); },
        short: (alone) => { c.talking = false; if (alone) this.promptCard({ notice: 'もう すこし ながく いって みて！ · A little longer, please' }); },
        idle: () => { c.talking = false; c.heard = ''; c.mayRead = !!c.picked; this.promptCard({ notice: 'きこえなかった。もう いちど おしてね · I heard nothing — press and try again' }); },
        mode: () => { c.talking = false; c.heard = ''; this.openMic(); this.promptCard(); },
      }, { need: voiceNeed('あ'.repeat(shortest)), quiet: this.settings.slowSpeaker ? 1700 : this.interview ? 1500 : 900 });
    }
    this.promptCard();
  }

  /** Readings of the kanji in this scene (names, places) from the lines that carry both. */
  get readings() {
    return (this._readings ||= readingsFrom([...(this.lesson.vocab || []), ...this.variant.nodes.flatMap((n) => n.say || [])]));
  }

  readable(t) { return t && this.settings.display !== 'kanji' ? readableKana(t, this.readings) : t || ''; }

  /** Wait for the learner's answer to a node; resolves with the next node id. */
  listen(node) {
    const li = node.listen;
    return new Promise((resolve) => {
      const c = this.cur = { node, li, attempts: 0, reacts: 0, tries: 0, resolve, showHint: false, choices: null, heard: '', question: this.lastSpoken || [], fold: this.mode === 'practice' };
      this.k += 1;
      this.emit({ type: 'listen', k: this.k, ear: this.live ? (this.mic.state === 'on' ? 'live' : 'read') : this.ear.mode });
      if (this.live) {
        this.brain.setTurn(turnNote({ k: this.k, character: this.main, npcLines: this.lastSpoken || [], listen: li, grammar: this.lesson.grammar }), li.branches.map((b) => b.id));
      }
      if (c.fold) {
        const all = li.branches.map((b) => b.exampleJa).filter(Boolean);
        c.real = all;
        c.misfit = this.pickMisfit(all);
        c.choices = shuffle(c.misfit ? [...all, c.misfit.ja] : all);
        // time to think: longer sentences get a little more
        c.left = c.of = Math.round((4 + Math.min(4, Math.max(...all.map((x) => x.length)) / 14)) * (this.settings.slowSpeaker ? 1.6 : 1));
        this.foldTimer = setInterval(() => { if (c.talking) return; c.left -= 1; if (c.left <= 0) this.unfold(); else this.promptCard(); }, 1000);
      }
      this.promptCard();
      this.openMic();
      this.armIdle();
    });
  }

  /** Now and then one example is a phrase that does not belong here (never at the start, never in interviews). */
  pickMisfit(all) {
    if (this.live || this.interview || this.k < 2 || !this.misfits.length || all.length > 3) return null;
    if ((this.misfitAt && this.k - this.misfitAt < 4) || Math.min(...all.map((x) => x.length)) > 26 || Math.random() < 0.4) return null;
    this.misfitAt = this.k;
    return this.misfits.shift();
  }

  /** Show the example answers (the time to think is over, or 「れいを みる」 was pressed). */
  unfold() {
    clearInterval(this.foldTimer);
    if (!this.cur?.fold) return;
    this.cur.fold = false;
    this.sound.blip('soft');
    this.promptCard();
  }

  promptCard(extra = {}) {
    const c = this.cur; if (!c) return;
    const practice = this.mode === 'practice' && !c.free;
    if ('notice' in extra) c.notice = extra.notice;
    const ear = !this.live ? this.ear.mode : !practice ? null : this.mic.state === 'on' ? 'live' : 'read';
    this.turn.set({
      room: false,
      mode: c.free ? 'free' : 'listen',
      exam: this.mode === 'real',
      promptEn: c.free ? this.variant.freeTalk.topicEn : c.li.promptEn,
      hintJa: c.li?.hintJa,
      showHint: practice && c.showHint,
      fold: practice && c.fold ? { firsts: firstWords(c.real), left: c.left, of: c.of } : null,
      choices: practice && !c.fold ? c.choices : null,
      picked: c.picked || null, out: c.out || null, spoke: !!c.spoke,
      ear, hearing: this.live ? this.mic.sending : ear === 'push' ? this.ear.pushed : this.ear.listening,
      near: c.near || null,
      canSay: !!this.voice.ja, playing: this.voice.playing,
      mayRead: practice && !c.spoke && !!c.picked && (ear === 'read' || !!c.mayRead), mayKeep: practice && !!c.mayKeep,
      heard: c.heard,
      mic: this.mic.state,
      live: this.live, first: this.k === 1,
      notice: c.notice || null,
      note: practice && this.k === 1 && (ear === 'sr' || ear === 'push') ? 'こえを ことばに する ときは、ブラウザの サービスを つかうよ · Your browser’s own speech service turns your voice into words' : null,
      settings: this.settings,
    });
  }

  stopTimers() { clearTimeout(this.idleTimer); clearTimeout(this.readTimer); clearInterval(this.foldTimer); }

  armIdle() {
    clearTimeout(this.idleTimer);
    if (this.cur?.free || this.mode === 'real') return; // ほんばん: no automatic help
    this.idleTimer = setTimeout(() => { const c = this.cur; if (c && !c.showHint && !c.picked && !c.spoke && !c.talking) { c.showHint = true; this.unfold(); this.sound.blip('hint'); this.promptCard(); this.emit({ type: 'hint' }); } }, 16000);
  }

  onHeard(t) {
    if (!this.cur) return;
    this.cur.heard = t;
    this.promptCard();
  }

  /** Turn-card buttons. One press on 「ヒント」/「れいを みる」 shows everything there is. */
  hint() {
    const c = this.cur;
    if (!c || c.free || this.mode === 'real') return;
    c.showHint = true;
    this.unfold();
    this.promptCard();
  }

  async again() {
    if (!this.cur || this.npcBusy) return;
    const c = this.cur;
    c.heard = ''; c.notice = null;
    this.closeMic(); this.voice.stop();
    await this.say(this.lastSay || [], { remember: false });
    if (this.cur !== c || this.stopped) return;
    this.promptCard(); this.openMic();
  }

  skip() {
    const c = this.cur; if (!c || c.free) return;
    this.record({ heard: '', score: 0, correction: c.li.modelAnswers?.[0] || '', tipEn: 'Skipped — here is a model answer.', branch: 'skipped' });
    this.accept(c.li.fallback, { score: 0, heard: '', correction: c.li.modelAnswers?.[0], tipEn: 'Skipped — this is one way to say it.' });
  }

  // ------------------------------------------------- practice: the examples and the learner's voice
  /** An example was pressed: hear it, then say it. If the voice was already heard, this is what was said. */
  press(textJa) {
    const c = this.cur;
    if (!c || c.free || this.npcBusy || c.out === textJa) return;
    if (c.spoke) { this.settle(textJa, 'voice'); return; }
    if (this.live && c.picked === textJa && !this.voice.ja) { this.choose(textJa); return; }
    c.picked = textJa; c.notice = null; c.near = null;
    clearTimeout(this.readTimer);
    // nothing arrives from the microphone: reading aloud and saying so is always a way on
    this.readTimer = setTimeout(() => { if (this.cur === c && !c.spoke && !c.talking) { c.mayRead = true; this.promptCard(); } }, 9000);
    this.sayExample(textJa);
  }

  /** Play the model voice for the picked example, with the ears closed. */
  async sayExample(textJa, slow = false) {
    const c = this.cur;
    if (!this.voice.ja) { this.promptCard(); return; }
    this.closeMic();
    c.modelHeard = textJa;
    const ok = await this.voice.say(textJa, { slow });
    if (this.cur === c && (ok || !this.voice.playing) && !this.npcBusy) this.openMic();
    if (this.cur === c) this.promptCard();
  }

  sayModel(slow) { if (this.cur?.picked && !this.npcBusy) this.sayExample(this.cur.picked, slow); }

  /** 「よんだよ」: no microphone, or it hears nothing. */
  readAloud() { const c = this.cur; if (c?.picked && !this.npcBusy) this.live ? this.choose(c.picked) : this.settle(c.picked, 'read'); }

  /** Phones: the recogniser starts inside the press. */
  push() {
    const c = this.cur; if (!c || this.npcBusy) return;
    this.voice.stop();
    if (!this.ear.listening) this.openEar();
    c.notice = null; c.heard = '';
    this.ear.push();
    this.promptCard();
  }

  /** An example is taken as the answer without the words being checked. by: 'voice' (a voice was heard) | 'read' */
  settle(textJa, by) {
    const c = this.cur; if (!c || c.free) return;
    if (c.misfit?.ja === textJa) { this.onMisfit(); return; }
    const r = { ...offlineJudge(textJa, c.li), by, model: textJa, parts: [{ t: textJa, ok: true }], clip: by === 'voice' ? c.clip : null };
    r.score = Math.min(r.score, 2); // three stars need words that were really recognised
    if (this.live) { r.score = 1; r.tipEn = 'Tapped — next time try saying it out loud!'; }
    this.handle(r);
  }

  choose(textJa) { this.settle(textJa, 'read'); }

  /** The browser recognised words. */
  onSpeech(guesses) {
    const c = this.cur;
    c.talking = false; c.spoke = false; c.clip = this.ear.clip;
    const r = judgeSpoken(guesses, c.li, { misfit: c.fold ? null : c.misfit, readings: this.readings });
    const heard = this.readable(r.heard);
    c.heard = heard; c.near = null;
    this.log('speech', r.kind, r.branch || '', r.sim?.toFixed(2) || '', r.heard);
    if (r.kind === 'nothing') { this.openMic(); return; }
    if (r.kind === 'repeat') { this.again(); return; }
    if (r.kind === 'misfit') { this.onMisfit(); return; }
    if (r.kind === 'dont_know') { this.handle({ ...r, branch: 'dont_know' }); return; }
    if (r.kind === 'english') { c.showHint = true; this.npcRespond('hmm', 'にほんごで いって みよう！ · Try it in Japanese'); return; }
    if (r.kind === 'answer') {
      const alone = c.fold; // said before the examples were shown
      const tipEn = r.missed ? 'The orange part was missing — listen and say the whole sentence next time.' : alone ? 'れいを みないで いえたね！ · You did it without the examples!' : '';
      this.handle({ branch: r.branch, score: r.missed ? Math.min(2, r.score) : r.score, heard, correction: r.missed || r.score < 3 ? r.ja : heard, model: r.ja, parts: r.parts, grammarUsed: c.li.grammar || [], tipEn, source: 'offline', by: 'sr', clip: c.clip });
      return;
    }
    // something else: maybe the recogniser's mistake, maybe the learner's own good answer — the learner decides
    c.tries += 1;
    c.best = r.sim >= 0.3 ? r.branch : null;
    this.unfold();
    if (c.tries >= 3) { this.giveUp(); return; }
    c.near = r.sim >= 0.25 ? { ja: r.ja, parts: r.parts } : null; c.mayKeep = true; c.picked = null;
    const notice = 'れいとは ちがうね。もう いちど いう？ それとも「これで いい」？ · Not like the examples. Say it again, or keep it?';
    if (c.tries === 1) this.npcRespond('again', notice); else { this.promptCard({ notice }); this.openMic(); }
  }

  /** 「これで いい」: the learner stands by their own words. */
  keep() {
    const c = this.cur; if (!c || this.npcBusy) return;
    const b = c.li.branches.find((x) => x.id === c.best);
    const model = b?.exampleJa || c.li.modelAnswers?.[0] || c.li.branches[0].exampleJa;
    const r = { branch: b?.id || 'fallback', score: 1, heard: c.heard, correction: model, model, tipEn: 'Your own words: they are not checked here. Compare them with the example.', source: 'offline', by: 'sr', clip: c.clip };
    this.record(r);
    this.accept(b ? b.next : c.li.fallback, r);
  }

  /** A voice was heard, but not which words. */
  onVoice(unsure) {
    const c = this.cur;
    c.talking = false; c.spoke = true; c.clip = this.ear.clip; c.heard = ''; c.notice = null;
    this.log('voice', `${((c.clip?.length || 0) / 16000).toFixed(1)}s`, unsure ? 'no words' : '');
    if (c.picked) { this.settle(c.picked, 'voice'); return; }
    this.sound.blip('good');
    this.unfold();
    this.promptCard();
  }

  /** The phrase that does not belong here: say when people use it, and go on. No attempt is lost. */
  onMisfit() {
    const c = this.cur; const m = c.misfit;
    c.out = m.ja; c.picked = null; c.spoke = false; c.clip = null; c.heard = ''; c.near = null;
    this.emit({ type: 'misfit' });
    this.stage.people.get(this.mainSpeakerId())?.person?.gesture('think');
    this.npcRespond('hmm', `「${m.ja.replace('。', '')}」は ${m.whyJa} だよ。ほかのは どう？ · ${m.whyEn[0].toUpperCase()}${m.whyEn.slice(1)}. Try another one.`);
  }

  // the feedback card: hear yourself and the model as often as you like, then go on
  hearMine() { if (this.fb?.clip) this.replay(() => this.voice.mine(this.fb.clip)); }
  hearModel(slow) { if (this.fb?.model) this.replay(() => this.voice.say(this.fb.model, { slow })); }
  nextTurn() { this.fb?.next(); }
  async replay(play) {
    const fb = this.fb; fb.manual = true; clearTimeout(fb.timer);
    const ok = await play();
    if (ok !== false && this.fb === fb) fb.arm(7000);
  }

  /** Let the learner hear their line, then wait a moment (or for 「つぎへ」). */
  async compare(c, r, ms) {
    let next; const over = new Promise((res) => { next = res; });
    const fb = this.fb = { clip: r.clip || null, model: r.model || r.correction || '', next, timer: 0 };
    fb.arm = (t) => { clearTimeout(fb.timer); fb.timer = setTimeout(next, t); };
    (async () => {
      const on = () => this.fb === fb && !fb.manual;
      if (this.mode === 'practice' && !this.live) {
        await sleep(450);
        if (on() && r.by === 'voice' && fb.clip) { await this.voice.mine(fb.clip); await sleep(250); }
        // the model once, unless it was just heard and the words were right
        if (on() && fb.model && (r.by === 'voice' ? !!fb.clip : c.modelHeard !== fb.model)) await this.voice.say(fb.model);
      }
      if (on()) fb.arm(ms);
    })();
    await over;
    clearTimeout(fb.timer);
    this.fb = null;
    this.voice.stop();
  }

  /** Verdict from Gemini Live (or from the transcript fallback). Returns what the model may say. */
  onJudge(result) {
    const c = this.cur;
    if (!c || this.npcBusy) return 'nothing';
    if (c.free) return this.onFreeJudge(result);
    let r = result;
    if (r.branch === 'unjudged') r = { ...offlineJudge(r.heard, c.li), source: 'transcript' };
    return this.handle(r);
  }

  handle(r) {
    const c = this.cur;
    const li = c.li;
    // the judge's words did not match the transcript: ask again instead of trusting the branch
    if (r.suspect && li.branches.some((b) => b.id === r.branch)) r = { ...r, branch: 'unclear', score: 0, tipEn: 'I could not catch that clearly — please say it again.' };
    const valid = li.branches.find((b) => b.id === r.branch);
    this.log('judge', r.branch, r.score, r.heard);
    if (valid) {
      this.record(r);
      this.accept(valid.next, r);
      return 'nothing';
    }
    switch (r.branch) {
      case 'repeat':
        this.again();
        return 'nothing';
      case 'dont_know':
        c.attempts += 1; c.showHint = true;
        this.npcRespond('slow');
        return 'nothing';
      case 'english':
        c.attempts += 1; c.showHint = true;
        this.promptCard({ notice: 'Try it in Japanese! 日本語で どうぞ。' });
        this.npcRespond('hmm', 'Try it in Japanese! 日本語で どうぞ。');
        return 'nothing';
      case 'asks_npc':
      case 'off_topic':
        if (this.live && c.reacts < 2) {
          c.reacts += 1;
          this.closeMic();
          this.npcBusy = true;
          this.liveReply = { who: this.main.id, text: '' };
          this.stage.ensureSpeakers();
          this.stage.setSpeaking(this.main.id);
          return 'react';
        }
        c.attempts += 1;
        this.npcRespond('sodesuka');
        return 'nothing';
      case 'unclear':
      default:
        if (!r.heard) return 'nothing'; // noise: keep listening quietly
        c.attempts += 1;
        if (c.attempts >= 3) { this.giveUp(); return 'nothing'; }
        c.showHint = true;
        this.npcRespond('again');
        return 'nothing';
    }
  }

  /** Short NPC utility response, then listen again (or give up after 3 tries). */
  async npcRespond(key, notice) {
    const c = this.cur;
    this.closeMic(); this.voice.stop();
    if (c.attempts >= 3) { this.giveUp(); return; }
    this.unfold(); // whoever is stuck gets to see the examples
    this.npcBusy = true;
    if (notice) this.promptCard({ notice });
    await this.playUtility(key, this.mainSpeakerId());
    if (this.cur !== c || this.stopped) return;
    this.npcBusy = false;
    this.promptCard(notice ? { notice } : {});
    this.openMic();
    this.armIdle();
  }

  mainSpeakerId() { return this.stage.people.has(this.main.id) ? this.main.id : [...this.stage.people.keys()][0]; }

  giveUp() {
    const c = this.cur;
    this.record({ heard: c.heard, score: 0, correction: c.li.modelAnswers?.[0] || '', tipEn: 'Let\'s look at a model answer and keep going.', branch: 'fallback' });
    this.accept(c.li.fallback, { score: 0, heard: c.heard, correction: c.li.modelAnswers?.[0], tipEn: 'Here is a model answer — try it next time!' });
  }

  async accept(next, r) {
    const c = this.cur;
    this.cur = null;
    this.stopTimers();
    this.closeMic(); this.voice.stop();
    this.sound.blip(r.score >= 2 ? 'good' : 'soft');
    const shared = { room: false, canSay: !!this.voice.ja, playing: null, mic: this.mic.state };
    if (this.interview) {
      // ほんばん is a real interview: no feedback in between, everything comes in the evaluation at the end
      if (this.mode === 'real') { this.turn.set({ mode: 'npc', promptEn: '…', mic: this.mic.state }); await sleep(500); c.resolve(next); return; }
      const better = r.betterAnswer || (r.source === 'live' ? r.correction : c.li.modelAnswers?.[0]) || '';
      const said = { voice: `👂 ${r.heard}`, read: `📖 ${r.heard}` }[r.by] || r.heard;
      this.turn.set({
        ...shared, mode: 'feedback',
        feedback: { score: r.score, heard: said, correction: better, tipEn: r.improveEn || r.tipEn || c.li.lookForEn || '', criteriaMet: r.criteriaMet || [], criteriaMissed: r.criteriaMissed || [], interview: true, offline: r.source !== 'live', by: r.by, hasMine: !!r.clip, model: better || r.model || '' },
      });
      await this.compare(c, { ...r, model: better || r.model }, better && better !== r.heard ? 6500 : 3500);
      c.resolve(next);
      return;
    }
    this.turn.set({ ...shared, mode: 'feedback', feedback: { score: r.score, heard: r.heard, correction: r.correction, tipEn: r.tipEn, by: r.by, parts: r.parts || null, hasMine: !!r.clip, model: r.model || r.correction || '' } });
    await this.compare(c, r, r.score >= 2 && r.by !== 'voice' && (!r.correction || r.correction === r.heard) ? 1600 : 3200);
    c.resolve(next);
  }

  record(r) {
    const c = this.cur;
    this.emit({ type: 'judged', score: r.score ?? 0, by: r.by });
    this.turns.push({ by: r.by || r.source || '',
      nodeId: c.node?.id, promptEn: c.free ? 'Free talk' : c.li.promptEn, heard: r.heard || '', score: r.score ?? 0,
      correction: r.correction || '', tipEn: r.tipEn || '', branch: r.branch, grammar: c.li?.grammar || [], grammarUsed: r.grammarUsed || [],
      ...(this.interview && !c.free ? {
        questionJa: (c.question || []).map((l) => l.ja).join(' '), criteria: c.li.criteria || [], criteriaMet: r.criteriaMet || [], criteriaMissed: r.criteriaMissed || [],
        improveEn: r.improveEn || '', betterAnswer: r.betterAnswer || '', pitfallsEn: c.li.pitfallsEn || '', lookForEn: c.li.lookForEn || '', modelAnswer: c.li.modelAnswers?.[0] || '',
      } : {}),
    });
  }

  // ------------------------------------------------------- Live voice replies
  onLiveAudio(b64) {
    const id = this.liveReply?.who || this.main.id;
    const sp = this.stage.people.get(id)?.speaker;
    sp?.pushPcm(b64);
  }

  onLiveText(t) {
    if (!this.liveReply) return;
    this.liveReply.text += t;
    const ch = this.chars[this.liveReply.who];
    if (!this.bubble.data?.live) this.bubble.show({ name: ch?.nameJa || '', id: this.liveReply.who, line: { ja: '', kana: '', en: '' }, settings: { ...this.settings, english: false }, live: true });
    this.bubble.setLiveText(this.liveReply.text);
    this.placeBubble(this.liveReply.who);
  }

  async onLiveDone() {
    const who = this.liveReply?.who || this.main.id;
    const sp = this.stage.people.get(who)?.speaker;
    if (sp) await sp.streamDone();
    this.stage.setSpeaking(null);
    this.liveReply = null;
    this.npcBusy = false;
    if (this.cur) {
      if (this.cur.free) { this.cur.count += 1; if (this.cur.count >= (this.variant.freeTalk.maxTurns || 4)) { this.endFree(); return; } }
      this.promptCard();
      this.openMic();
      this.armIdle();
    }
  }

  // --------------------------------------------------------------- free talk
  async freeTalk() {
    const ft = this.variant.freeTalk;
    await this.speakLine(this.main.id, { ja: ft.openerJa, kana: ft.openerKana || ft.openerJa, en: ft.openerEn }, `${this.variant.id}/free_open`);
    if (!this.live || this.stopped) return;
    await new Promise((resolve) => {
      this.cur = { free: true, count: 0, resolve, li: { grammar: [] }, heard: '' };
      this.k += 1;
      this.brain.setTurn(freeTalkNote({ k: this.k, character: this.main, freeTalk: ft, lessonNo: this.lesson.lesson, course: this.lesson.course }), ['free']);
      this.promptCard();
      this.openMic();
    });
  }

  onFreeJudge(r) {
    const c = this.cur;
    if (!r.heard && r.branch === 'unclear') return 'nothing';
    this.record(r);
    this.turn.set({ mode: 'free', promptEn: r.correction && r.correction !== r.heard ? `✓ ${r.correction}` : this.variant.freeTalk.topicEn, heard: r.heard, mic: this.mic.state });
    this.closeMic();
    this.npcBusy = true;
    this.liveReply = { who: this.main.id, text: '' };
    this.stage.setSpeaking(this.main.id);
    void c;
    return 'chat';
  }

  endFree() {
    const c = this.cur;
    if (!c?.free) return;
    this.cur = null;
    this.closeMic();
    c.resolve();
  }

  // ------------------------------------------------------------------ finish
  async finish() {
    this.closeMic();
    this.turn.hide();
    this.bubble.hide();
    this.toast.show(this.live ? (this.interview ? '面接の 評価を 考えて います… Evaluating your interview' : 'Gemini Live が ふりかえり中… Writing your feedback') : 'まとめ中…', 0);
    let report = null;
    const rubric = this.interview ? this.lesson.rubric || [] : null;
    if (this.interview) {
      // Gemini Live writes the interviewer's evaluation (verdict, a score per criterion, what to improve, a better answer)
      const quick = this.live ? await this.brain.report(endNote({ turns: this.turns, rubric }), 30000) : null;
      const local = offlineInterviewReport(this.turns, rubric);
      if (quick?.interview) report = { ...local, ...quick, model: this.brain?.model || null };
      else if (quick) report = { ...local, ...quick, interview: true, verdict: local.verdict, criteria: local.criteria, improvements: local.improvements, rewrite: local.rewrite, model: this.brain?.model || null };
      else report = local;
    } else if (this.live) report = await this.brain.report(endNote({ turns: this.turns }), 15000);
    if (!report) report = offlineReport(this.turns);
    this.toast.hide();
    const missions = this.variant.missionsEn.map((m) => ({
      text: m.text,
      done: !m.grammar?.length ? this.turns.some((t) => t.score >= 1)
        : this.turns.some((t) => t.score >= 2 && (t.grammar.some((g) => m.grammar.includes(g)) || t.grammarUsed.some((g) => m.grammar.includes(g)))),
    }));
    this.brain?.close();
    this.brain = null;
    this.onDone?.({ report, turns: this.turns, missions });
  }
}
