/* Optional Node.js regression checks. No Node or compilation needed to use the app. */
const assert=require("node:assert/strict"),crypto=require("node:crypto");
const E=require("./gwave8.js");require("./presets.js");
const P=globalThis.SoundLibPresets;
let exact=0,finite=0,capped=0;
for(const p of P){
  const r=E.render(p),wav=E.encodeWav(r.pcm,r.rate);
  const hash=crypto.createHash("sha256").update(wav).digest("hex");
  assert.equal(hash,p.reference.sha256,p.id+" reference WAV");
  assert.equal(r.pcm.length,p.reference.samples,p.id+" samples");
  exact++;if(p.reference.capped)capped++;else finite++;
}
assert.equal(exact,200);
// Stream independently in 128-sample blocks, compare exact untrimmed samples.
for(const id of ["gwave8:00","gwave8:04","gwave8:16","gwave8:20","gwave8:44","gwave8:156"]){
  const p=P.find(x=>x.id===id),rate=64000,stream=new E.PCMStream(p,rate);
  const bulk=E.render(p,{rate,maxSeconds:2,trim:false}).pcm,segments=[];
  let n=0;
  while(n<bulk.length){const b=stream.read(Math.min(128,bulk.length-n));if(!b.length)break;segments.push(Buffer.from(b));n+=b.length}
  assert.equal(n,bulk.length);assert.deepEqual(Buffer.concat(segments),Buffer.from(bulk),id+" stream");
}
assert.throws(()=>E.validate({parameters:[16,0,0,0,0,0,0],waveform:[0],period:[1]}));
assert.throws(()=>E.validate({parameters:[1,1,1,0,0,0,0],waveform:[],period:[1]}));
assert.throws(()=>E.validate({parameters:[1,1,1,0,0,0,0],waveform:[0],period:[1],clock:0}));
assert.match(E.assembly(P.find(p=>p.id==="gwave8:16")),/FCB\s+\$15,\$10,\$00,\$0C,\$01,\$00,\$0E,\$00/);
const newOriginal={parameters:[1,3,0,0,0,0,0],waveform:[128,218,255,218,128,38,0,38],period:[16,20,24,32,48,64],clock:895000};
const custom=E.render(newOriginal);assert(custom.pcm.length>0&&custom.status==="returned");
console.log("PASS: "+exact+" canonical reference WAVs are byte-for-byte identical; "+finite+" finite, "+capped+" capped references. 6 streaming checks, parameter validation, assembly export and original preset passed.");
