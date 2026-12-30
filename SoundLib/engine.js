/* Unified synthesis API: semantic GWAVE8, native 6802 execution for the
   other catalog routines. Native templates are trusted and immutable;
   JSON presets only store their template ID, byte values, and clock. */
(function(root){
"use strict";
const G=root.SoundLibGWAVE8,C=root.SoundLibCPU;
const nativeRows=root.SoundLibNativePresets||[],native=new Map(nativeRows.map(p=>[p.id,p]));
const item=(name,desc,signed=false,max=255,locked=false)=>({name,desc,signed,max,locked});
const gw=[
 item("GECHO","Echo passes (packed nibble; zero wraps to 256)",false,15),
 item("GCCNT","Waveform cycles per period (packed nibble; zero wraps to 256)",false,15),
 item("GECDEC","Waveform decay subtractions at each echo",false,15),
 item("PRDECA","Initial waveform pre-decay"),
 item("GDFINC","Signed delta frequency increment, added modulo 256",true),
 item("GDCNT","Sweep count; zero wraps if GDFINC is nonzero"),
 item("FOFSET","Initial frequency offset byte; interpretation follows GDFINC sign")
];
function template(p){return native.get(p.template||p.id)}
function specs(p){
 const t=template(p);if(!t)return gw;
 const f=t.family,b=G.bytes(t.parameters),n=b.length,locked=new Set(t.native.locked||[]);
 let fields=[];
 if(f.startsWith("VARI"))fields=[
  item("LOPER","Initial low period"),item("HIPER","Initial high period"),item("LODT","Signed low period delta",true),item("HIDT","Signed high period delta",true),item("HIEN","High period end comparison"),item("SWPDT_H","Sweep duration high byte"),item("SWPDT_L","Sweep duration low byte"),item("LOMOD","Signed base low period modification",true),item("VAMP","Initial DAC amplitude")];
 else if(f==="JKNOIS"||f==="NOISLG")fields=[
  item("CY2","Cycles at amplitude"),item("NAMP","Initial noise amplitude"),item("DECAY","Amplitude decrement (subtracted modulo 256)",true),item("NFFLG","Noise sweep: 0 fixed, positive up, negative down",true),item("NFRQ2","Initial noise delay")];
 else if(f==="FNOISE"||f==="Filtered noise")fields=[
  item("DSFLG","Distortion flag"),item("LOFRQ","Low frequency limit"),item("FDFLG","Frequency decay flag"),item("FMAX","Initial maximum frequency"),item("SAMPC_H","Sample count high byte"),item("SAMPC_L","Sample count low byte")];
 else if(f==="SING")fields=[item("FREQ$","Initial frequency counter"),item("C$FRQ","Cycles at frequency"),item("D$FRQ","Frequency delta (subtracted)",true),item("E$FRQ","End frequency"),item("C$AMP","Cycles at amplitude"),item("D$AMP","Amplitude delta (added)",true)];
 else if(f==="PLAY")fields=Array.from({length:28},(_,i)=>{
  const group=Math.floor(i/4),j=i%4+1,ids=["FREQ","DELTA","FREQ$","CYCLE","DFREQ","EFREQ","CYCL$"],desc=["Initial frequency counter","Amplitude delta","Current frequency counter","Cycles at frequency","Frequency increment","End frequency","Live cycle counter"];
  return item(ids[group]+j,j===4&&group===1?"White noise amplitude mask":j===4&&group===0?"White noise frequency and random-delay flag":desc[group]+" – oscillator "+j,j!==4&&(group===1||group===4));
 });
 else if(f==="KNOCK")fields=Array.from({length:n},(_,i)=>item(i%2?"AMP/CNT "+(Math.floor(i/2)+1):"PER "+(Math.floor(i/2)+1),i%2?"Amplitude high nibble, cycle count low nibble":"Period byte; 00 terminates"));
 else if(f==="WISLD")fields=Array.from({length:n},(_,i)=>item(["WHIS","WFRQ2","DFRQ2","WCNT2","MINWIS"][i%5]+" "+(Math.floor(i/5)+1),["Noise amplitude trigger (00 terminates)","Initial whistle frequency","Frequency change","Count at frequency","Minimum whistle"][i%5],i%5===2));
 else if(f==="Inferno modulation (3-byte)")fields=[item("PERIOD","Initial period"),item("COUNT","Copied into $45 and $46"),item("CONTROL","Copied into $48; precise behavior pending")];
 else if(f==="Inferno program (8-byte)")fields=[item("PTR1_H","Original pointer/state word"),item("PTR1_L","Original pointer/state word"),item("PTR2_H","Original pointer/state word"),item("PTR2_L","Original pointer/state word"),item("PTR3_H","Original pointer/state word"),item("PTR3_L","Original pointer/state word"),item("CTRL1","Native control byte; exact semantics pending"),item("CTRL2","Native control byte; exact semantics pending")];
 else if(f==="Inferno decay program (5-byte read)")fields=[
 item("PERIOD","First pointer: initial delay, RAM $40/$41"),item("PER_COUNT","First pointer: hold count, RAM $48/$49"),
 item("ALT_PERIOD","Second block offset 0; alternate delay if mode bit 4 set"),item("DEC_COUNT","Amplitude subtraction repeat counter, RAM $42/$43"),
 item("AMP_COUNT","Initial-amplitude interval, RAM $44/$45"),item("DELTA_COUNT","Amplitude delta interval, RAM $46/$47"),
 item("ALT_COUNT","Alternate delay hold count if mode bit 4 set"),item("AMP_START","Starting DAC amplitude, RAM $4A"),item("AMP_DELTA","Amplitude increment, RAM $4B",true),
 item("STATE_4C","Native state byte copied to $4C"),item("STATE_4D","Native state byte copied to $4D"),item("MODE","Low nibble dispatches decay routine; bits 4/5 change initial values"),item("PER_FLAGS","Period update flags, RAM $4F"),item("COUNT_65","Segment repeat count, RAM $65"),item("COUNT_66","Sequence repeat/chaining control, RAM $66",true)];

 else if(f==="PlayBall RAM oscillator"&&n===7)fields=[item("WORD1_H","Native pointer/state byte"),item("WORD1_L","Native pointer/state byte"),item("WORD2_H","Native pointer/state byte"),item("WORD2_L","Native pointer/state byte"),item("WORD3_H","Native pointer/state byte"),item("WORD3_L","Native pointer/state byte"),item("CONTROL","Native control byte; exact semantics pending")];
 else if(f==="PlayBall DAC stream"&&n===7)fields=[item("MARKER_H","FFFF stream marker"),item("MARKER_L","FFFF stream marker"),item("END_H","Original stream end address"),item("END_L","Original stream end address"),item("SHIFT","Right shift"),item("STEP","DAC ramp step"),item("DELAY","DAC delay")];
 if(fields.length!==n)fields=Array.from({length:n},(_,i)=>item("BYTE "+String(i+1).padStart(2,"0"),"Original table byte "+(i+1)+"; edit with original table format in mind"));
 return fields.map((s,i)=>({...s,locked:locked.has(i)||!t.native.editable}));
}
function validate(p){
 let t=template(p);
 if(!t){
  if(p.template||p.family&&p.family!=="GWAVE8")throw Error("Unknown native preset template. Import a preset exported by this SoundLib release.");
  return {...G.validate(p),family:"GWAVE8"};
 }
 const parameters=G.bytes(p.parameters??p.params??t.parameters),original=G.bytes(t.parameters);
 if(parameters.length!==original.length||parameters.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error("Native vector must preserve the original "+original.length+" byte length.");
 if(!t.native.editable&&parameters.some((v,i)=>v!==original[i]))throw Error("This native command is audition-only.");
 for(const i of t.native.locked||[])if(parameters[i]!==original[i])throw Error("Original pointer/state bytes are locked.");
 const clock=Number(p.clock??t.clock);
 if(!Number.isInteger(clock)||clock<100000||clock>4000000)throw Error("E-clock must be 100,000–4,000,000 Hz.");
 return {family:t.family,template:t.id,parameters,clock};
}
class PCMStream{
 constructor(p,rate=64000,maxSeconds=Infinity){
  const v=validate(p);
  if(v.family==="GWAVE8")return new G.PCMStream(v,rate);
  const t=native.get(v.template),rom=root.SoundLibNativeCode[t.native.rom];
  return new C.NativeStream(rom,t.native,v.parameters,v.clock,rate,maxSeconds);
 }
}
function render(p,{rate=64000,maxSeconds=10,trim=true}={}){
 const v=validate(p);
 if(v.family==="GWAVE8")return G.render(v,{rate,maxSeconds,trim});
 if(!Number.isInteger(rate)||rate<8000||rate>192000||!Number.isFinite(maxSeconds)||maxSeconds<=0||maxSeconds>120)throw Error("Invalid WAV rate or limit.");
 const s=new PCMStream(v,rate,maxSeconds),all=new Uint8Array(Math.ceil(rate*maxSeconds)+Math.ceil(rate*20/v.clock)+16);let n=0;
 while(!s.finished){const b=s.read(Math.min(8192,all.length-n));if(!b.length&&!s.finished)throw Error("Native render stalled.");all.set(b,n);n+=b.length;}
 return {pcm:trim?G.trimPCM(all.subarray(0,n),rate):all.subarray(0,n),rate,cycles:s.cycles,writes:s.writes,changes:s.changes,status:s.status,rawSamples:n};
}
function assembly(p,label="NEWSND"){
 const v=validate(p);if(v.family==="GWAVE8")return G.assembly(v,label);
 const t=native.get(v.template);
 if(!t.native.editable)return "; Native command audition only. No decoded standalone data vector.\r\n";
 label=String(label).toUpperCase().replace(/[^A-Z0-9_]/g,"_");if(!/^[A-Z_]/.test(label))label="SND_"+label;
 let out=["; "+v.family+" / "+t.id,"; "+specs(v).map(s=>s.name).join(", "),"; Exact original vector length. Preserve native calling conventions and relocate pointers as needed."];
 if(t.native.address!=null)out.push("; Original ROM address $"+t.native.address.toString(16).toUpperCase());
 if(t.native.locked?.length)out.push("; Original pointer/state bytes retained. Their addresses are ROM-specific.");
 if(t.native.patches){let i=0;out.push("; Original 5-byte descriptor, unchanged: "+t.native.descriptor);for(const [addr,len] of t.native.patches){out.push("; Referenced table $"+addr.toString(16).toUpperCase());out.push(label+"_"+(i===0?"PER":"DEC")+"\tFCB\t"+v.parameters.slice(i,i+len).map(x=>"$"+G.hex(x)).join(","));i+=len}}
 else for(let i=0;i<v.parameters.length;i+=16)out.push((i?"\t":label+"\t")+"FCB\t"+v.parameters.slice(i,i+16).map(x=>"$"+G.hex(x)).join(","));
 return out.join("\r\n")+"\r\n";
}
root.SoundLibEngine={...G,validate,specs,template,PCMStream,render,assembly};
if(typeof module!=="undefined"&&module.exports)module.exports=root.SoundLibEngine;
})(globalThis);
