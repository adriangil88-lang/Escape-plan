const E=require('../src/engine');
const AI=require('../src/ai');
const {game,rewards,mulberry}=require('./train');
const fs=require('fs');
const N=Number(process.argv[2]||3000);
const W=fs.existsSync('data/bak/w_hard_base.json')?JSON.parse(fs.readFileSync('data/bak/w_hard_base.json')):AI.priorWeights(); const t0=Date.now();
const cyc=[2,3,4,5,3,4,2,3];
let esc=0,tot=0,scoreSum=0,scoreN=0,money=0;
const checks={100:'easy_base',600:'medium_base'}; const VAR=[{},{powers:true},{missions:true},{powers:true,missions:true}];
fs.mkdirSync('data',{recursive:true});
for(let g=1;g<=N;g++){
  const np=cyc[g%cyc.length]; const rng=mulberry(g*104729+np);
  const lr=0.05*Math.max(0.3,1-g/N);
  const pol=new AI.Policy(W,{tau:1,eps:0.03,rng,record:true});
  process.env.UP=JSON.stringify(VAR[g%4]); const {S}=game(g,Array(np).fill(pol));
  const R=rewards(S); const ids=Object.keys(R); const mean=ids.reduce((a,i)=>a+R[i],0)/ids.length;
  const sd=Math.sqrt(ids.reduce((a,i)=>a+(R[i]-mean)**2,0)/ids.length)||1;
  const adv={}; for(const i of ids) adv[i]=(R[i]-mean)/Math.max(0.3,sd);
  for(const r of S.result.rows){ if(r.escaped){esc++;scoreSum+=r.score.total;scoreN++;} tot++; }
  pol.learn(adv,lr);
  if(checks[g]) fs.writeFileSync('data/w_'+checks[g]+'.json',JSON.stringify(W));
  if(g%50===0) console.log('game',g,'esc',(esc/tot).toFixed(2),'avgScoreEsc',(scoreSum/Math.max(1,scoreN)).toFixed(0),'t',((Date.now()-t0)/1000).toFixed(0)+'s');
  if(g%50===0){esc=0;tot=0;scoreSum=0;scoreN=0;}
}
fs.writeFileSync('data/w_hard_base.json',JSON.stringify(W));
console.log('dest weights',W.d.map(x=>+x.toFixed(2)).join(' '));
