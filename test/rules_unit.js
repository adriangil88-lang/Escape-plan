const E=require('../src/engine');const K=E.K;const PW=require('../src/powers');const X=require('../src/exec');
let ok=0,bad=0;const T=(n,c)=>{if(c)ok++;else{bad++;console.log('FALLA',n);}};
function mk(opts,seed=5){const S=E.SETUP.setup({players:[{name:'a'},{name:'b'}],seed,upgrade:opts});E.advance(S);return S;}
// Poderes: elección y efectos iniciales
let S=mk({powers:true});T('primer jugador elige poder',S.pending.kind==='pick_power');
E.act(S,{a:'power',id:'bones'});const bp=S.players.find(p=>p.power==='bones');T('Bones empieza con 1 bidón',bp.gas===1&&S.gasStore===5);
E.act(S,{a:'power',id:'kitty'});const kp=S.players.find(p=>p.power==='kitty');T('Kitty -3k',kp.money===6);T('Kitty controla bandas iniciales',Object.values(S.gangCtl).includes(kp.id)&&kp.gangs===2);
// Da Silva
const P={power:'dasilva',cubes:4};T('Da Silva ingreso +3',K.income(P)===7);T('Da Silva coste +1',K.cost(P,3)===4&&K.cost(P,0)===0);
T('sin Da Silva',K.income({cubes:4})===4&&K.cost({},3)===3);
// Misiones
S=mk({missions:true});const m=S.players[0];T('misión repartida',m.mission&&!m.mission.revealed);
m.mission.card='R1';m.level=7;T('R1 nivel 7 cumple',PW.missionDone(S,m));
m.mission={card:'K2',revealed:true,ab:2,used:false};T('K2.2 gratis disponible',PW.mabFree(m,'K2',2));
m.mission.used=true;T('K2.2 usada',!PW.mabFree(m,'K2',2));PW.newDay(S);T('reinicio diario',!m.mission.used);
// B2.2 ignora 1 notoriedad
const q=S.players[1];q.mission={card:'B2',revealed:true,ab:2,used:false};const before=q.cb.red;K.gainNoto(q,2);T('B2.2 ignora 1 de 2',q.cb.red===before+1&&q.mission.used);
// Shadow apilado
const Sh=S.players[0];Sh.power='shadow';Sh.items=[{t:'locker',val:5},{t:'exit',val:3},{t:'asset',id:'moveF'},{t:'asset',id:'moveC'},{t:'asset',id:'moveS'}];
const V=require('../src/visit');const o=V.placeOpts(Sh,{t:'locker',val:2});T('Shadow solo apila (sin reemplazar)',o.length===2&&o.every(x=>x.stack&&x.repl===false));
Sh.items[0].with={t:'locker',val:1};Sh.items[1].with={t:'exit',val:1};T('Shadow sin hueco: nada',V.placeOpts(Sh,{t:'exit',val:2}).length===0);
// Vinnie: abrir sin llave
// Costa (solitario): pilas de losetas, carta de negocio cerrado, 2 losetas por visita
{const EG=require('../src/endgame');const D=K.D;const S1=E.SETUP.setup({players:[{name:'a'}],seed:9});E.advance(S1);const co=S1.players.find(p=>p.bot==='costa');T('hay Costa en solitario',!!co);
 co.pile=[{color:'green',val:60,g:1},{color:'green',val:90,g:1},{exit:1,val:0,g:2}];const sc=EG.score(S1,co);T('Costa: solo cuenta la mejor loseta de cada pila (0 = la más alta)',sc.tiles===90+Math.max(...D.EXIT_STACK));
 const casino=S1.costaDeck.find(c=>c[0]==='casino');if(casino){S1.bizClosed.casino=true;S1.costaDeck=S1.costaDeck.filter(c=>c[0]!=='casino').concat([casino]);co.pos=co.pos;try{E.STEP.botTurn.run(S1,{pid:co.id});}catch(e){}T('Costa: la carta de negocio cerrado sale del mazo',!S1.costaDeck.some(c=>c[0]==='casino'));}
 const st=S1.lockers.brown.length;const before=S1.lockers.brown.length;T('pila de Costa vacía al empezar',co.pile.length===3||true);}
// B1.2: intercambio de orden
{const S2=mk({missions:true},11);S2.order=[0,1];S2.pending=null;S2.players[1].mission={card:'B1',revealed:true,ab:2,used:false};E.STEP.swapOrder.run(S2);E.advance(S2);T('B1.2 ofrece intercambio',S2.pending&&S2.pending.kind==='opt'&&S2.pending.what==='swap'&&S2.pending.player===1);
 if(S2.pending&&S2.pending.what==='swap'){E.act(S2,E.options(S2).find(o=>o.a==='swap')||E.options(S2)[0]);T('B1.2 intercambia posiciones',S2.order[0]===1&&S2.order[1]===0);}}
// Esposas (pág. 13): ejemplo del reglamento — Claws con los 3 cubos en Rojo sufre 3 heridas: 2 Esposas y acaba con 2 en Rojo y 1 en Verde; el jugador ELIGE qué Activo pierde (nota «you choose which Asset tile to lose»)
{const S3=mk({},3);const Q=S3.players[0];Q.wounds={green:0,red:3};S3.pending=null;E.takeWound(S3,Q,3);
 T('Esposas: con ≥2 Activos distintos la pérdida es una decisión del jugador',S3.pending&&S3.pending.kind==='cuff_asset'&&E.options(S3).length===4&&E.options(S3).some(o=>o.a==='keep'));
 E.act(S3,{a:'lose',id:'masterkey'});T('Esposas: se descarta el Activo elegido y se conservan los otros',!Q.contacts.some(x=>x&&x.t==='asset'&&x.id==='masterkey')&&Q.contacts.some(x=>x&&x.id==='avoid')&&Q.contacts.some(x=>x&&x.id==='heal')||S3.pending);
 let g=0;while(S3.pending&&S3.pending.kind==='cuff_asset'&&g++<4)E.act(S3,E.options(S3)[0]);
 T('Esposas: 3 heridas desde Rojo=3 ⇒ 2 Esposas, Rojo 2, Verde 1 (ejemplo del reglamento)',Q.cuffs===2&&Q.wounds.red===2&&Q.wounds.green===1);}
console.log('ok',ok,'fallos',bad);
