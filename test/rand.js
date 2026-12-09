const E=require('../src/engine');
function play(seed, nPlayers, maxSteps=20000, verbose=false){
  const specs=[]; for(let i=0;i<nPlayers;i++) specs.push({name:'P'+i, human:false});
  const up=process.env.UP?JSON.parse(process.env.UP):{}; const S=E.SETUP.setup({players:specs, seed, upgrade:up});
  E.advance(S);
  let n=0; const kinds={};
  while(!S.over && n<maxSteps){
    const o=E.options(S);
    if(!o.length) throw new Error('sin opciones en '+JSON.stringify(S.pending));
    kinds[S.pending.kind]=(kinds[S.pending.kind]||0)+1;
    const a=o[Math.floor(Math.random()*o.length)];
    E.act(S,a); n++;
  }
  return {S,n,kinds};
}
module.exports={play};
if(require.main===module){
  const np=Number(process.argv[2]||2), seeds=Number(process.argv[3]||5);
  for(let s=1;s<=seeds;s++){
    try{ const {S,n,kinds}=play(s,np); console.log('seed',s,'steps',n,'over',S.over,'day',S.day,'winners',S.result&&S.result.winners, JSON.stringify(S.result&&S.result.rows.map(r=>[r.name,r.escaped,r.score.total])));}
    catch(e){ console.log('seed',s,'ERROR',e.stack.split('\n').slice(0,6).join('\n')); break;}
  }
}
