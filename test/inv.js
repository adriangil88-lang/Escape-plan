const E=require('../src/engine');
function chk(S){
  for(const P of S.players){
    if(P.money<0) throw new Error('dinero<0 '+P.name);
    if(P.cubes<0||P.cubes>9) throw new Error('cubos '+P.cubes);
    if(P.cb.bottom+P.cb.red+P.cb.blue!==4) throw new Error('cubos noto '+JSON.stringify(P.cb));
    if(P.wounds.green<0||P.wounds.red<0||P.wounds.green+P.wounds.red>3) throw new Error('heridas '+JSON.stringify(P.wounds)+' cuffs '+P.cuffs);
    if(P.gas<0||P.gas>2||P.gangs<0||P.gangs>2*2) throw new Error('gas/gangs');
    if(P.level<1) throw new Error('nivel');
    if(P.items.length!==5||P.contacts.length!==5) throw new Error('slots');
  }
  let off=0; for(const c in S.officers) off+=S.officers[c].length; for(const l in S.display) if(S.display[l]) off+=S.display[l].off.length;
  if(off+S.bag.length>30) throw new Error('policias '+off+' '+S.bag.length);
  if(S.gasStore<0||S.gasStore>6) throw new Error('gasStore '+S.gasStore);
}
let usage={};
function run(seed,np){
  const S=E.SETUP.setup({players:Array.from({length:np},(_,i)=>({name:'P'+i})),seed});E.advance(S);let n=0;
  while(!S.over&&n<30000){const o=E.options(S);const a=o[Math.floor(Math.random()*o.length)];
    const k=S.pending.kind+':'+a.a; usage[k]=(usage[k]||0)+1;
    E.act(S,a);chk(S);n++;}
  return S;
}
for(let s=1;s<=30;s++){ for(const np of [1,2,3,4,5]){ try{run(s,np);}catch(e){console.log('seed',s,'np',np,e.stack.split('\n').slice(0,4).join('|'));process.exit(1);} } }
console.log(Object.entries(usage).sort().map(([k,v])=>k+'='+v).join('  '));
