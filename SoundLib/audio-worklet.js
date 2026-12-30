import "./gwave8.js";
import "./cpu6800.js";
import "./native-code.js";
import "./native-presets.js";
import "./engine.js";
class SoundLibProcessor extends AudioWorkletProcessor {
 constructor(options){
  super();this.stream=new globalThis.SoundLibEngine.PCMStream(options.processorOptions.input,sampleRate);
  this.stopped=false;this.port.onmessage=e=>{if(e.data==="stop")this.stopped=true};
 }
 process(inputs,outputs){
  const out=outputs[0][0];if(!out)return !this.stopped;
  out.fill(0);if(this.stopped)return false;
  try{
   const samples=this.stream.read(out.length);
   for(let i=0;i<samples.length;i++)out[i]=(samples[i]-128)/128;
   if(samples.length<out.length||this.stream.finished){this.port.postMessage({type:"ended",samples:this.stream.samples,writes:this.stream.writes});return false}
   return true;
  }catch(e){this.port.postMessage({type:"error",message:e.message});return false}
 }
}
registerProcessor("soundlib-6802",SoundLibProcessor);
