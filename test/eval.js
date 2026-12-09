const AI=require('../src/ai');const {game,mulberry}=require('./train');const fs=require('fs');
const lv={easy:['w_easy_base',2.5],medium:['w_medium_base',1.2],hard:['w_hard_base',0.5]};
const N=Number(process.argv[2]||60);
const res={};
for(const k in lv){
  const W=JSON.parse(fs.readFileSync('data/'+lv[k][0]+'.json'));
  let esc=0,tot=0,sc=0;
  for(let g=1;g<=N;g++){
    const pol=new AI.Policy(W,{tau:lv[k][1],rng:mulberry(g*31+7)});
    const {S}=game(5000+g,Array(3).fill(pol));
    for(const r of S.result.rows){tot++;if(r.escaped){esc++;sc+=r.score.total;}}
  }
  res[k]={escRate:(esc/tot).toFixed(2),avgScore:(sc/Math.max(1,esc)).toFixed(1)};
}
console.log(JSON.stringify(res));
