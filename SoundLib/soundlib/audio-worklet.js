import "./gwave8.js";
class SoundLibProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.stream=new globalThis.SoundLibGWAVE8.PCMStream(options.processorOptions.input,sampleRate);
    this.stopped=false;this.port.onmessage=e=>{if(e.data==="stop")this.stopped=true;};
  }
  process(inputs,outputs) {
    const out=outputs[0][0];
    if(!out)return !this.stopped;
    out.fill(0);
    if(this.stopped)return false;
    const samples=this.stream.read(out.length);
    for(let i=0;i<samples.length;i++)out[i]=(samples[i]-128)/128;
    if(samples.length<out.length||this.stream.finished){
      this.port.postMessage({type:"ended",samples:this.stream.samples,writes:this.stream.writes});
      return false;
    }
    return true;
  }
}
registerProcessor("soundlib-gwave8",SoundLibProcessor);
