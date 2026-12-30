/* Optional Node regression test. No Node or build is needed to run SoundLib. */
const assert=require('node:assert/strict'),crypto=require('node:crypto');
require('./gwave8.js');require('./cpu6800.js');require('./presets.js');require('./native-code.js');require('./native-presets.js');const E=require('./engine.js');
const P=[...globalThis.SoundLibPresets,...globalThis.SoundLibNativePresets],hash=r=>crypto.createHash('sha256').update(E.encodeWav(r.pcm,r.rate)).digest('hex');
const byId=new Map(P.map(p=>[p.id,p]));
let exact=0,finite=0,capped=0;for(const p of P){
 const r=E.render(p);assert.equal(hash(r),p.reference.sha256,p.id+' reference WAV');assert.equal(r.pcm.length,p.reference.samples,p.id+' sample count');
 exact++;if(p.reference.capped)capped++;else finite++;
}
assert.equal(exact,660);
for(const id of ['gwave8:00','gwave8:20','gwave8:44','vari:00','vari-native:07','oscillator3Noise:00','filteredNoise:00','noiseSweep:00','arc-vector:fe5004711c01','arc-vector:02c62eedd2f0']){
 const p=byId.get(id),rate=64000,s=new E.PCMStream(p,rate,2),bulk=E.render(p,{rate,maxSeconds:2,trim:false}).pcm;
 const parts=[];let n=0;while(n<bulk.length){const b=s.read(Math.min(128,bulk.length-n));if(!b.length)break;parts.push(Buffer.from(b));n+=b.length}
 assert.equal(n,bulk.length,id);assert.deepEqual(Buffer.concat(parts),Buffer.from(bulk),id+' stream');
}
assert.throws(()=>E.validate({parameters:[16,0,0,0,0,0,0],waveform:[0],period:[1]}));
assert.throws(()=>E.validate({parameters:[1,1,1,0,0,0,0],waveform:[],period:[1]}));
assert.throws(()=>E.validate({parameters:[1,1,1,0,0,0,0],waveform:[0],period:[1],clock:0}));
assert.match(E.assembly(byId.get('gwave8:16')),/FCB\s+\$15,\$10,\$00,\$0C,\$01,\$00,\$0E,\$00/);
assert.match(E.assembly(byId.get('arc-vector:fe5004711c01')),/_PER\s+FCB/);
assert.match(E.assembly(byId.get('vari:00')), /FCB\s+\$40,\$01,\$00/);
const q=E.validate(byId.get('arc-vector:02c62eedd2f0'));assert.throws(()=>E.validate({...q,parameters:q.parameters.map((x,i)=>i===0?(x+1)&255:x)}));
assert.throws(()=>E.validate({...q,parameters:[1]}));
const newOriginal={parameters:[1,3,0,0,0,0,0],waveform:[128,218,255,218,128,38,0,38],period:[16,20,24,32,48,64],clock:895000};
assert(E.render(newOriginal).pcm.length>0);
console.log('PASS:',exact,'reference WAVs byte-for-byte identical;',finite,'finite,',capped,'capped. 10 streaming checks, validation, native and GWAVE8 assembly export, original preset.');
if(process.argv.includes('--edits')){
 let checked=0;
 for(const p of P.filter(p=>p.native?.editable)){
  const b=E.bytes(p.parameters),unlocked=E.specs(p).map((s,i)=>s.locked?-1:i).filter(i=>i>=0);
  const candidates=[...new Set([...unlocked.slice(-4).reverse(),...unlocked.slice(0,4)])];let changed=false;
  for(const i of candidates){for(const delta of [1,16]){const a=b.slice();a[i]=(a[i]+delta)&255;try{const v=E.validate({...p,parameters:a});if(hash(E.render(v))!==p.reference.sha256){changed=true;break}}catch{}}
   if(changed)break;
  }
  assert(changed,p.id+' at least one edit must affect the DAC capture');checked++;
 }
 console.log('PASS:',checked,'editable native presets change DAC output under tested edits.');
}
