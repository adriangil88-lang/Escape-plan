const E=require('../src/engine');
const AI=require('../src/ai');
const fs=require('fs');
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// una partida con las políticas dadas (array por asiento). Devuelve {S, rewards}
function game(seed, policies, maxDec=40000){
  const n=policies.length;
  const S=E.SETUP.setup({players:Array.from({length:n},(_,i)=>({name:'P'+i})),seed, upgrade: process.env.UP ? JSON.parse(process.env.UP) : {}});
  E.advance(S); let d=0;
  while(!S.over&&d<maxDec){
    const p=S.pending; const pol=policies[p.player]||policies[0];
    const a=pol.decide(S); E.act(S,a); d++;
  }
  return {S,d};
}
function rewards(S){
  const n=S.players.filter(p=>!p.bot).length; const R={};
  const rows=S.result?S.result.rows.filter(r=>S.players[r.id]&&!S.players[r.id].bot):[];
  for(const r of rows){ R[r.id]= r.escaped ? 1+r.score.total/100 : -0.5+Math.max(-1,Math.min(0.5,r.score.total/200)); }
  return R;
}
module.exports={game,rewards,mulberry};
if(require.main===module){
  const games=Number(process.argv[2]||200), np=Number(process.argv[3]||3);
  const W=AI.priorWeights(); const t0=Date.now();
  let esc=0,tot=0;
  for(let g=1;g<=games;g++){
    const rng=mulberry(g*7919);
    const pol=new AI.Policy(W,{tau:1,eps:0.02,rng,record:true});
    const {S}=game(g,Array(np).fill(pol));
    const R=rewards(S); const ids=Object.keys(R); const mean=ids.reduce((a,i)=>a+R[i],0)/ids.length;
    const adv={}; for(const i of ids) adv[i]=R[i]-mean;
    esc+=S.result.rows.filter(r=>r.escaped).length; tot+=ids.length;
    pol.learn(adv,0.05);
    if(g%20===0) console.log('game',g,'esc rate',(esc/tot).toFixed(2),'t',((Date.now()-t0)/1000).toFixed(1)+'s');
  }
  fs.writeFileSync('/tmp/w_test.json',JSON.stringify(W));
}
