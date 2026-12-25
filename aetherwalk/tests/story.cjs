// tests/story.cjs — 物語が最初から最後までつながるか：鐘 → 場面 → 桟橋 → 影の王 → 結末。
//   node tests/story.cjs towers   四つの塔の鐘を鳴らし、場面が流れ、ミナの力がもどり、桟橋の場面まで
//   node tests/story.cjs king     対面 → 凪の心臓 → 一騎打ち（途中で倒れてやり直し）→ 結末 → 自由な旅
//   node tests/story.cjs gifts    ミナの四つの力と、島の人びとの会話
// 進行だけを見るので、絵は描かない（描画は smoke と写真で確かめる）。
const { chromium } = require('playwright'); const serve = require('./serve.cjs');
const only = process.argv[2]; const parts = only ? [only] : ['towers', 'king', 'gifts'];
const PRE = `window.G=AW.ctx.game; window.wait=(ms)=>new Promise(r=>setTimeout(r,ms));
 window.until=async(f,sec=15)=>{const t=performance.now(); while(performance.now()-t<sec*1000){ let v; try{v=f();}catch(e){v=null;} if(v) return v; await wait(50);} return null;};
 window.log=[]; window.ck=(ok,m)=>log.push([!!ok,m]); AW.ctx.renderer.render=()=>{}; if(AW.ctx.post) AW.ctx.post.enabled=false; AW.debug.god(true);
 window.seen=[]; window.toasts=[]; AW.ctx.events.on('cine:start',p=>seen.push(p&&p.id)); AW.ctx.events.on('ui:toast',p=>toasts.push(p.text)); AW.ctx.events.on('ui:bark',p=>toasts.push(p.line));
 window.skipScene=async()=>{ if(!await until(()=>G.cine.active,14)) return false; await wait(500); await until(()=>{G.cine.skip(); return !G.cine.active;},10); return !G.cine.active; };
 for(const k in G.quest.props);`;
const RUN = {
  towers: `G.quest.setStage(2); const ids=['meadow','forest','canyon','peaks'];
    for(let i=0;i<4;i++){ const T=G.towers.byId(ids[i]); AW.debug.teleport(T.x+6,T.z+6,0); await wait(400); for(const e of G.enemies.list.slice()) G.enemies.remove(e);
      T.target.onHit({speed:4,type:'slash'}); ck(G.quest.towers[ids[i]], ids[i]+' の鐘が鳴り、塔が目をさました');
      ck(await skipScene(), '塔 '+(i+1)+' つ目の場面が流れて、終わった'); ck(G.quest.flags['st_tower_'+(i+1)], '見たことが記録された'); await wait(1300); }
    ck(G.quest.stage===4,'四つ鳴らすと、桟橋へ向かう段になる（stage='+G.quest.stage+'）'); ck(toasts.filter(x=>/ミナの力/.test(x)).length>=3,'ミナの力の説明が出た');
    AW.debug.teleport(0,148,0); ck(await skipScene(),'桟橋の場面が流れて、終わった'); ck(G.quest.flags.bread,'ハーブパンを受け取った');`,
  king: `G.quest.setStage(4); for(const r of ['meadow','forest','canyon','peaks']) G.quest.towers[r]=true; G.quest.flags.bread=1; AW.debug.teleport(0,-22,0);
    ck(await skipScene(),'影の王との対面の場面'); ck(G.quest.stage===5,'城の段になった'); const B=G.boss; ck(await until(()=>B.active),'凪の心臓が現れた');
    for(const s of B.stones) s.target&&s.target.onHit({damage:99,point:s.pos.clone(),type:'slash'}); ck(await until(()=>B.phase===2),'守りの石を壊すと、凪の領域になる');
    B.gauge=B.goal+1; ck(await until(()=>B.phase===3),'殻がはがれて、芯が出た'); B.heart.target.onHit({damage:9999,point:B.center.clone(),type:'slash'});
    ck(await skipScene(),'影の王が立ち上がる場面'); ck(await until(()=>G.king.active),'一騎打ちが始まった'); await wait(2500); ck(G.king.e&&G.king.e.hp>0,'影の王が動いている（'+(G.king.e&&G.king.e.state)+'）');
    AW.debug.god(false); G.vitals.damage?G.vitals.damage(9999,'test'):0; const died=await until(()=>G.vitals.dead,4); ck(died,'倒れた'); ck(await until(()=>!G.vitals.dead,20),'目をさました'); AW.debug.god(true); await until(()=>!G.king.active,6); ck(!G.king.active,'倒れると一騎打ちはいったん終わる');
    AW.debug.teleport(0,-32,0); ck(await until(()=>G.king.active,8),'島にもどると、一騎打ちの続きができる'); await wait(600);
    const S=[]; for(const f of [0.6,0.3]){ G.king.e.hp=G.king.e.maxHp*f; await wait(700); S.push(G.king.phase);} ck(S[1]>S[0],'体力がへると、戦い方が変わる（'+S+'）');
    for(let i=0;i<40&&G.king.e&&G.king.e.hp>0;i++){ G.king.e.target&&G.king.e.target.onHit({source:'player',itemId:'sword',damage:200,type:'slash',bypassGuard:true,point:G.king.e.pos.clone(),dir:new (G.king.e.pos.constructor)(0,0,1),speed:6}); await wait(120);} ck(!G.king.e||G.king.e.hp<=0,'影の王が剣を下ろした');
    ck(await skipScene(),'結末の場面が流れて、終わった'); ck(await until(()=>G.quest.stage>=6),'自由な旅になった（stage='+G.quest.stage+'）'); ck(!G.king.active&&!B.active,'戦いは残っていない');`,
  gifts: `G.quest.setStage(3); AW.debug.equip&&AW.debug.equip('sword'); AW.debug.teleport(40,380,10); for(const r of ['meadow','forest','canyon','peaks']) G.quest.towers[r]=true; await wait(1500);
    const E=AW.debug.spawnEnemy('blob',3)||AW.debug.spawnEnemy('mossling',3); await wait(300); const e=G.enemies.list.find(x=>x.state!=='dead'); ck(e,'敵が出た'); if(e){ const h=e.hp; AW.ctx.events.emit('arts:hit',{combo:4,finish:true,pos:e.pos.clone()}); ck(await until(()=>e.hp<h||e.state==='dead',6),'連撃の締めに、ミナの旋風が敵へ届く'); }
    for(const x of G.enemies.list.slice()) G.enemies.remove(x); let bad=[],n=0; const D=(await import('/js/game/npcs.data.js')).NPC_DEFS;
    AW.ctx.events.on('npc:talk',p=>{n++; if(!p.line||!p.name) bad.push(p.id);});
    for(const id in D){ const N=G.npcs.byId?G.npcs.byId[id]:G.npcs.list.find(q=>q.id===id); if(!N){bad.push(id+'?');continue;} AW.debug.teleport(N.x+1.2,N.z+1.4,0); await wait(160); const c=n; G.npcs.talk(id); await wait(160); if(n===c) bad.push(id+' 話さない'); for(let i=0;i<9;i++){G.npcs.pressTalk&&G.npcs.pressTalk(); await wait(40);} G.npcs.stop?G.npcs.stop():0; AW.ctx.events.emit('ui:close',{}); }
    ck(!bad.length,'島の人びと '+Object.keys(D).length+' 人と話せた（'+n+' 行）'+bad.join(' / ')); const miss=[]; for(const id in D) for(const t of D[id].talks) for(const l of t.say) if(!l[0]||!l[1]) miss.push(id+':'+t.id); ck(!miss.length,'日本語と英語の両方がある '+miss.join(' '));`,
};
(async () => {
  const srv = await serve(); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let fail = 0;
  await Promise.all(parts.map(async (k) => {
    const p = await b.newPage({ viewport: { width: 320, height: 180 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/?desktop&nosound&fresh&seed=1`); await p.waitForFunction(() => window.AW && AW.ready, null, { timeout: 50000 });
    let out; try { out = await p.evaluate(`(async()=>{${PRE} try{ ${RUN[k]} }catch(e){ ck(false,'止まった: '+e.message+' '+(e.stack||'').split('\\n')[1]); } ck(!AW.errors.length,'エラーなし '+JSON.stringify(AW.errors).slice(0,400)); return log;})()`); } catch (e) { out = [[false, e.message]]; }
    for (const [ok, m] of out) { if (!ok) fail++; console.log(`[story:${k}] ${ok ? 'ok  ' : 'FAIL'} ${m}`); } if (errs.length) { fail++; console.log(`[story:${k}] FAIL ${errs.join(' | ')}`); }
  }));
  await b.close(); srv.close(); console.log(fail ? `[story] ${fail} failed` : '[story] all passed'); process.exit(fail ? 1 : 0);
})();
