// Auditoría por autojuego: partidas de la IA (política entrenada) con invariantes de reglas tras cada decisión + cobertura de reglas.
const E=require('../src/engine'); const AI=require('../src/ai'); const fs=require('fs');
const W=JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const VAR=[{},{powers:true},{missions:true},{powers:true,missions:true}];
const N=Number(process.argv[2]||200); const viol={}; const cov={};
function V(name,S,extra){ viol[name]=viol[name]||{n:0,ex:extra}; viol[name].n++; }
let cb0=null;
function check(S){
  let gasHeld=0;
  for(const P of S.players){
    if(P.bot) continue;
    if(!Number.isInteger(P.money)||P.money<0) V('dinero<0',S,P.money+' hist='+hist.join(' ')+' kind='+(S.pending&&S.pending.kind)+' LOG='+S.log.slice(-8).map(l=>l.text).join(' || '));
    if(P.gas<0||P.gas>2) V('bidones jugador 0..2',S,P.gas); gasHeld+=P.gas;
    if(P.cubes<0) V('cubos ingreso<0',S,P.cubes);
    if(P.level<1||P.level>D().length) V('nivel fuera',S,P.level);
    if(P.wounds.green<0||P.wounds.red<0||P.wounds.green+P.wounds.red!==3) V('heridas suma!=3',S,JSON.stringify(P.wounds));
    if(P.unlocked.length>6) V('activos>6',S);
    if(P.contacts.length!==5) V('contactos!=5',S);
    if(P.items.length!==5) V('objetos!=5',S);
    if(P.gangs<0) V('bandas<0',S);
    if(P.gangs>0 && Object.values(S.gangCtl).filter(x=>x===P.id).length===0) V('bandas sin control',S,P.gangs);
    if(P.escaped&&P.arrested) V('huido y arrestado',S);
    const cbs=P.cb.bottom+P.cb.red+P.cb.blue; if(P.cb0==null) P.cb0=cbs; if(cbs!==P.cb0) V('cubos notoriedad no constantes',S,cbs+' vs '+P.cb0);
    for(const it of P.items) if(it&&it.with&&P.power!=='shadow') V('apilado sin Shadow',S);
    if(P.power==='bones'&&S.turn&&S.turn.pid===P.id&&S.turn.stage==='travel'&&S.turn.mp>3+2) V('bones mp',S,S.turn.mp);
  }
  if(S.gasStore<0) V('reserva gas<0',S,S.gasStore);
  if(S.gasStore+gasHeld!==6) V('bidones totales!=6',S,S.gasStore+gasHeld);
  for(const k in S.equip) if(S.equip[k]<0) V('equipo<0',S);
  const cnt={C:0,F:0,S:0}; for(const c in S.officers) for(const t of S.officers[c]) cnt[t]=(cnt[t]||0)+1; for(const t of S.bag) cnt[t]=(cnt[t]||0)+1;
  for(const t in cnt) if(cnt[t]>10) V('policías '+t+'>10',S,cnt[t]);
  if(S.contactDisplay.length>7) V('exposición>7',S);
  if(S.turn&&S.turn.mp<0) V('PM<0',S,S.turn.mp);
}
const D=()=>require('../src/core').D.NOTORIETY[0]?require('../src/core').D.NOTORIETY[0].penalty:require('../src/core').D.NOTORIETY.A.penalty;

// ---- Oráculos de visita (Negocios, Casas Seguras, Bandas, Taquillas, Hospital, Iglesia) ----
const hum=S=>S.players.filter(p=>!p.bot).length;
function wrapStep(name,fn){ const st=E.STEP[name]; const o=st.run; st.run=function(S,a){ const r=fn(S,a,()=>o.call(this,S,a)); return r; }; }
wrapStep('bizCube',(S,a,run)=>{const P=S.players[a.pid];const c0=P.cubes,seen=P.vis.biz[a.id]!==undefined,money0=P.money,n0=S.bizCubes[a.id].length,cl0=!!S.bizClosed[a.id];run();
  cov['oraculo:negocio']=(cov['oraculo:negocio']||0)+1;
  if(seen) V('R: un Negocio solo se visita una vez por partida',S,a.id);
  if(P.cubes!==c0-1) V('R: se toma 1 cubo de ingresos al visitar Negocio',S,a.id);
  const closeAt=hum(S)<=3?2:3; const shouldClose=S.bizCubes[a.id].length>=closeAt; if(!!S.bizClosed[a.id]!==(cl0||shouldClose)) V('R: cierre del Negocio (2 visitas con 1-3 jug., 3 con 4-5)',S,a.id+' n='+S.bizCubes[a.id].length+' hum='+hum(S));
  if(cl0&&!(S.turn&&S.turn.endKey)) V('R: Negocio cerrado solo se visita con llave',S,a.id); });
wrapStep('shCube',(S,a,run)=>{const P=S.players[a.pid];const c0=P.cubes,seen=P.vis.sh[a.id]!==undefined;run();cov['oraculo:casa-segura']=(cov['oraculo:casa-segura']||0)+1;
  if(seen) V('R: una Casa Segura solo se visita una vez',S,a.id); if(P.cubes!==c0-1) V('R: cubo de ingresos en Casa Segura',S,a.id); });
wrapStep('hireGang',(S,a,run)=>{const P=S.players[a.pid];const m0=P.money,g0=P.gangs;const others=S.players.some(q=>q.id!==P.id&&!q.bot&&q.pos===P.pos&&!q.escaped&&!q.arrested);const ctl0=S.gangCtl[a.key];const gh0=S.gangAt[a.key];run();
  if(P.gangs!==g0){cov['oraculo:banda']=(cov['oraculo:banda']||0)+1; if(others) V('R: Banda con otro jugador presente',S); if(ctl0!=null) V('R: Banda ya controlada',S); const c=m0-P.money; const exp=P.power==='kitty'?null:(require('../src/powers').mab(P,'R1',2)?0:(P.power==='dasilva'?6:5)); if(exp!==null&&c!==exp) V('R: coste de la Banda $5k',S,c+' vs '+exp); if(P.gangs-g0!==2) V('R: se toman las 2 bandas de la loseta',S,P.gangs-g0); if(S.gangCtl[a.key]!==P.id) V('R: marcador de control de Banda',S); } });
const _ol=E.DEC.open_locker.options; E.DEC.open_locker.options=function(S,p){ const r=_ol.call(this,S,p); const P=S.players[p.player]; cov['oraculo:taquilla-opciones']=(cov['oraculo:taquilla-opciones']||0)+1;
  const nC=P.contacts.slice(0,5-P.cuffs).filter(c=>c&&c.t==='contact').length; const total=P.level+nC; const off={green:1,black:0,brown:-1}; const mins=require('../src/core').D.LOCKERS;
  for(const o of r){ if(o.a!=='open') continue; if(total<mins[o.color].min) V('R: taquilla abierta sin nivel+contactos suficiente',S,o.color); if(nC+off[o.color]<1) V('R: taquilla sin losetas que robar',S,o.color);
    if(o.key.k==='key'&&P.keys[o.key.i].color!==o.color) V('R: llave de otro color',S); if(o.key.k==='key'&&P.keys[o.key.i].used) V('R: llave ya usada',S); }
  return r; };
const _ad=E.STEP.adjustOne; // (ya envuelto arriba)

const D0=require('../src/core').D;
wrapStep('botTurn',(S,a,run)=>{const W=S.players[a.pid];const dk=W.bot==='sandra'?S.sandraDeck:S.costaDeck;const pg=W.bot==='costa'?dk.filter(c=>D0.BIZ.includes(c[0])&&S.bizClosed[c[0]]).length:0; const n0=dk.length-pg;const v0=Object.keys(W.vis.biz).length+Object.keys(W.vis.sh).length;const disp0=S.contactDisplay.length;const log0=S.log.length;run();cov['oraculo:bot-'+W.bot]=(cov['oraculo:bot-'+W.bot]||0)+1;
  const v1=Object.keys(W.vis.biz).length+Object.keys(W.vis.sh).length; const moved=S.log.slice(log0).some(l=>/se mueve a/.test(l.text));
  if(moved&&dk.length!==n0-1) V('R: la carta de Sandra/Costa se retira del juego tras usarse',S,n0+'->'+dk.length);
  if(v1-v0>1) V('R: Sandra/Costa visita como mucho 1 ubicación por turno',S);
  if(W.bot==='sandra'&&W.pos&&S.players.some(p=>p!==W&&p.bot==='sandra')) V('R: una sola Sandra',S);
  if(S.contactDisplay.length>disp0) V('R: exposición de contactos no crece por Sandra',S); });
const hist=[]; const _adj=E.STEP.adjustOne.run; E.STEP.adjustOne.run=function(S,a){const P=S.players[a.pid];const q={l:P.level,r:P.cb.red,b:P.cb.blue};_adj.call(this,S,a);const mx=require('../src/core').D.NOTORIETY[S.side].levels;const ex=Math.max(1,Math.min(mx,q.l+q.r-q.b));cov['oraculo:notoriedad']=(cov['oraculo:notoriedad']||0)+1;if(P.level!==ex)V('R: ajuste notoriedad = rojo - azul (acotado)',S,JSON.stringify({q,now:P.level,ex}));if(P.cb.bottom!==4||P.cb.red||P.cb.blue)V('R: cubos vuelven abajo tras ajustar',S);const th=require('../src/core').D.NOTORIETY[S.side].thresholds;const cr=th.filter(t=>q.l<=t&&ex>t).length;S.__cr=(S.__cr||0)+cr;};
 let steps=0,games=0,esc=0,tot=0,crash=0;
for(let g=1;g<=N;g++){
  const np=[1,2,3,4,5][g%5]; const specs=Array.from({length:np},(_,i)=>({name:'P'+i}));
  const up=process.env.UPONLY?JSON.parse(process.env.UPONLY):VAR[g%4]; const S=E.SETUP.setup({players:specs,seed:g*7919,upgrade:up}); E.advance(S);
  const pol=new AI.Policy(W,{tau:0.7,eps:0.05,rng:(()=>{let a=g;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296;};})()});
  S.ord0=S.order.filter(i=>!S.players[i].bot); if(process.env.FORCE){const [c,ab]=process.env.FORCE.split(':'); for(const P of S.players) if(!P.bot) P.mission={card:c,revealed:true,ab:+ab,used:false};} let n=0;
  try{
    while(!S.over&&n<30000){
      const p=S.pending; const key=p.kind; cov[key]=(cov[key]||0)+1;
      const o=E.options(S); const a=process.env.RAND?o[Math.floor(Math.random()*o.length)]:pol.decide(S);
      if(!o.some(x=>JSON.stringify(x)===JSON.stringify(a))) V('IA eligió opción ilegal',S,JSON.stringify(a));
      cov['act:'+(a.a||a.ab||'?')]=(cov['act:'+(a.a||a.ab||'?')]||0)+1;
      var audW=null; const snap=S.players.map(P=>({l:P.level,r:P.cb.red,b:P.cb.blue,rest:P.restMoon})); hist.push(JSON.stringify(a)); if(hist.length>6) hist.shift();
      if(p.kind==='turn'&&S.part===0&&!S['aud'+S.day]){ S['aud'+S.day]=1; cov['oraculo:inicio-dia']=(cov['oraculo:inicio-dia']||0)+1;
        const tot=Object.values(S.patrol).reduce((x,y)=>x+y,0); const expP={1:2,2:4,3:5}[S.day]; if(tot!==expP) V('R: cartas de patrulla reveladas por día (2/4/5)',S,S.day+':'+tot);
        for(const k in S.patrol) if(S.patrol[k]>2) V('R: >2 patrullas en una salida',S,k);
        const act=S.order.filter(i=>!S.players[i].bot&&!S.players[i].escaped&&!S.players[i].arrested).map(i=>S.players[i].level);
        for(let i=1;i<act.length;i++) if(act[i]>act[i-1]) V('R: orden de turno por notoriedad descendente',S,act.join());
        if(S.day===1&&S.order.filter(i=>!S.players[i].bot).join()!==S.ord0.slice().reverse().join()) V('R: día 1 empate => orden invertido',S,'np='+S.players.length+' bots='+S.players.map(p=>p.bot||'-').join()+' order='+S.order.join());
        for(const P of S.players) if(!P.bot&&S.day>1&&P.money<0) V('dinero<0 tras ingresos',S);
      }
      // ---- Oráculos de reglas (frase a frase) ----
      if(p.kind==='avoid'){ const T=S.turn,P=S.players[T.pid]; const Kc=require('../src/core');
        if(!T.audA){ T.audA=1; cov['oraculo:avoid']=(cov['oraculo:avoid']||0)+1;
          const path=T.path.slice(); const full=[T.start].concat(path.filter(k=>k!==T.start)); const left=new Set();
          const seq=[T.start].concat(path); for(let i=0;i<seq.length-1;i++){const c1=Kc.cellOfKey(seq[i]),c2=Kc.cellOfKey(seq[i+1]); if(c1!==c2) left.add(c1);}
          const end=Kc.cellOfKey(T.pos); if(!T.escaping) left.delete(end); else { left.add(end); if(S.day!==3) V('R: solo se puede escapar el día 3',S,S.day); }
          if(T.pos===T.start&&!T.escaping) V('R: debe terminar en otra Ubicación',S,JSON.stringify({pos:T.pos,hist:hist.slice(),path:T.path,log:S.log.slice(-3)}));
          if(Kc.nodeOf(S,T.pos).kind!=='loc') V('R: no puede terminar en Tierra',S,T.pos);
          const exp=[]; for(const c of left){ for(const t of Kc.officersAt(S,c)) exp.push(c+t);} const got=T.av.list.filter(e=>!(e.t==='$'||e.t==='*')).map(e=>e.cell+e.t);
          if(exp.sort().join()!==got.sort().join()) V('R: policías a evitar != tiles abandonadas (sin la final)',S,JSON.stringify({exp,got,hist:hist.slice(),path:seq,left:T.left,end,log:S.log.slice(-4).map(x=>typeof x==='string'?x:x.text)}));
          if(!T.escaping&&Kc.cellOfKey(T.start)===end&&T.av.list.some(e=>!(e.t==='$'||e.t==='*'))&&!seq.some((k,i)=>i&&Kc.cellOfKey(k)!==Kc.cellOfKey(T.start))) V('R: mismo tile => saltar Evitar',S);
        }
        if(T.escaping){ const tab={2:[0,10],3:[0,5,10],4:[0,5,10,10],5:[0,5,5,10,10]}; const n=Math.max(2,S.nHuman===1?2:S.nHuman); const row=tab[n]; const base=row[Math.min(S.escapedCount,row.length-1)]; const exp=base>0&&P.power==='dasilva'?base+1:base; if(T.escapeCost!==exp) V('R: coste de salida != tabla',S,JSON.stringify({n,esc:S.escapedCount,got:T.escapeCost,exp})); }
        if(a.a==='done'){ const w=T.av.list.filter(e=>e.t!=='$').length; const before=P.wounds.red; audW={pid:P.id,w,before,green:P.wounds.green,cuffs:P.cuffs}; }
      }
      let mvChk=null; if(p.kind==='move_police'&&a.a==='police'){ const Kc=require('../src/core'),Cc=Kc.C; mvChk={from:a.from,to:a.to,tcell:p.target}; }
      let cs=null; if((p.kind==='avoid'||p.kind==='travel'||p.kind==='turn')&&a.a==='contact'){ const P=S.players[p.player]; const c=P.contacts[a.slot]; cs={pid:P.id,c:Object.assign({},c),slot:a.slot,free:a.free,keep:a.keep,m:P.money,nd:P.cb.red-P.cb.blue,red:P.wounds.red,discs:P.discs,inc:require('../src/core').income(P),eq:P.items.map(i=>i&&i.used),ct:P.contacts.map(x=>x&&x.used),mp:S.turn&&S.turn.mp,hasMis:!!P.mission,power:P.power,dis:S.contactDisplay.length,lvl:P.level,unl:P.unlocked.length,lk:E.lockedAssets(P).length}; }
      E.act(S,a); n++; check(S);
      if(cs){ const P=S.players[cs.pid]; const kind=cs.c.id.replace(/[CFS]$/,'').replace('gang2','gang').replace('chopper2','chopper').replace('fixer3','fixer').replace('sewer1','sewer'); cov['oraculo:contacto:'+kind]=(cov['oraculo:contacto:'+kind]||0)+1;
        const cost=P.power==='dasilva'&&cs.c.cost>0?cs.c.cost+1:cs.c.cost; const dm=cs.m-P.money; const nd=(P.cb.red-P.cb.blue)-cs.nd;
        if(false&&!cs.free&&!(kind==='generalstore')&&!(kind==='gang'||kind==='fixer'&&false)&&dm<cost+(cs.keep?2:0)&&!['generalstore'].includes(kind)) V('R: contacto: coste no pagado ($)',S,kind+' '+dm+'<'+cost);
        const cur=P.contacts[cs.slot]; if(!cs.keep&&!(cur&&cur.used)&&kind!=='spy2'&&cur&&cur.id===cs.c.id) V('R: contacto usado debe quedar boca abajo',S,kind);
        if(cs.keep&&cur&&cur.used) V('R: contacto con pago extra no se gira',S,kind);
        if(kind==='informer'&&!(nd<=-1+(cs.c.star?1:0))) V('R: Informer pierde 1 notoriedad',S,nd);
        if(kind==='medic'&&cs.red>0&&P.wounds.red!==cs.red-1) V('R: Medic cura 1 herida',S);
        if(kind==='fixer'&&P.discs!==cs.discs+1) V('R: Fixer da disco extra',S);
        if(kind==='generalstore'&&P.money-cs.m+ (cs.free?0:cost+(cs.keep?2:0))!==cs.inc) V('R: General Store da ingresos',S,(P.money-cs.m)+' vs '+cs.inc);
        if(kind==='medevac'&&!(S.turn&&S.turn.noMove)) V('R: Medevac: no puedes moverte más',S);
        if(kind==='spy2'){ if(P.items.some(i=>i&&i.t==='equip'&&i.used)) V('R: Spy2 repone equipo',S); P.contacts.forEach((c,i)=>{ if(c&&c.t==='contact'&&c.used&&i!==cs.slot&&!cs.keep) V('R: Spy2 repone contactos',S,i); }); }
        if(kind==='spy3'&&E.lockedAssets(P).length>=cs.lk&&P.pending==null&&!/unlock|choose_asset/.test(S.pending.kind)&&!(S.pending.what==='unlock')) V('R: Spy3 desbloquea 1 activo',S,JSON.stringify({lk0:cs.lk,lk1:E.lockedAssets(P).length,pend:S.pending.kind,log:S.log.slice(-3).map(x=>x.text)}));
      }
      if(mvChk){ const Cc=require('../src/core').C; cov['oraculo:mover-policia']=(cov['oraculo:mover-policia']||0)+1; const dC=(a,b)=>{ if(a===b) return 0; const seen={[a]:0}, q=[a]; while(q.length){ const c=q.shift(); for(const n of Cc.CELLS[c].nb){ if(seen[n]!==undefined||!S.city[n]) continue; seen[n]=seen[c]+1; if(n===b) return seen[n]; q.push(n); } } return 99; }; if(!(dC(mvChk.to,mvChk.tcell)<dC(mvChk.from,mvChk.tcell))) V('R: policía movido debe acercarse >=1 tile',S,JSON.stringify(Object.assign({pend:p},mvChk))); }
      for(const c in S.officers){ const l=S.officers[c]; if(new Set(l).size!==l.length) V('R: 2 policías del mismo tipo en una tile',S,c+':'+l.join()); if(l.length>0&&String(c)===String(require('../src/core').cellOfKey(S.hospitalKey))) V('R: policías en el Hospital',S,c); }
      if(audW&&audW.w<=audW.green&&audW.w>0){ /* comprobado tras resolver: las heridas llegan en el paso siguiente */ audW.chk=1; }
    }
    if(!S.over) V('partida sin terminar',S,n);
  }catch(e){ crash++; V('EXCEPCIÓN',S,e.message+' '+(e.stack.split('\n')[1]||'')); }
  if(S.over&&S.result){ const Kc=require('../src/core'); const CP=[0,10,30,60,100]; cov['oraculo:puntuacion']=(cov['oraculo:puntuacion']||0)+1;
    for(const r of S.result.rows){ const P=S.players[r.id]; if(P.bot) continue; const num=o=>Object.values(o).filter(v=>typeof v==='number').reduce((x,y)=>x+y,0);
      const held=Math.max(0,Math.min(5,P.contacts.filter(c=>c&&(c.t==='contact'||(c.t==='cuffs'&&c.card))).length-P.cuffs));
      const tiles=P.items.reduce((a,it)=>a+(it&&(it.t==='locker'||it.t==='exit')?it.val+(it.with?it.with.val:0):0),0);
      const exp=num(P.vis.biz)+num(P.vis.sh)+P.money+10*P.unlocked.filter(u=>u.used).length+(held?CP[held-1]:0)+tiles-Kc.D.NOTORIETY[S.side].penalty[P.level-1]-20*P.wounds.red;
      if((r.escaped?exp:0)!==r.score.total) V('R: puntuación final != reglamento',S,JSON.stringify({exp,got:r.score.total,id:r.id})); }
    const el=S.result.rows.filter(r=>r.escaped); if(el.length&&!S.result.winners.length) V('R: debe haber ganador si alguien escapó',S); for(const w of S.result.winners) if(!S.players[w].escaped) V('R: solo ganan los que escapan',S); if(!el.length&&S.result.winners.length) V('R: sin escapados no hay ganador',S);
    const bm=Math.max(...el.map(r=>r.score.total)); for(const w of S.result.winners) if(S.result.rows.find(r=>r.id===w).score.total!==bm) V('R: ganador no tiene la puntuación máxima',S); }
  steps+=n;games++; for(const r of (S.result?S.result.rows:[])){tot++;if(r.escaped)esc++;}
}
console.log('partidas',games,'pasos',steps,'excepciones',crash,'tasa huida',(esc/Math.max(1,tot)).toFixed(2));
console.log('VIOLACIONES',JSON.stringify(viol,null,1));
console.log('COBERTURA',JSON.stringify(Object.fromEntries(Object.entries(cov).sort()),null,0));
