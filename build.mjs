import fs from 'node:fs';
import {KokoroTTS} from 'kokoro-js';
const stops=JSON.parse(fs.readFileSync('narration.json','utf8'));
fs.mkdirSync('dist',{recursive:true});
for(const path of ['data','images','thumb.jpg','index.html','scale.html','roman3d.js','intro.css','intro.js'])fs.cpSync(path,'dist/'+path,{recursive:true});
fs.writeFileSync('dist/intro.js',fs.readFileSync('intro.js','utf8').replace('/*NARRATION*/[]',JSON.stringify(stops)));
const tts=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'});
const rate=24000, samples=Buffer.alloc(rate*120*2);
for(const [i,text] of stops.flatMap(s=>s.slice(2)).entries()){
 let speed=.91,clip;
 for(let n=0;n<3;n++){
  clip=await tts.generate(text,{voice:'bm_george',speed});
  if(clip.audio.length<rate*9.35)break;
  speed*=clip.audio.length/(9*rate);
 }
 const a=clip.audio;
 if(clip.sampling_rate!==rate||a.length>rate*9.4||a.length<rate)throw Error('Invalid cue '+i);
 let power=0,peak=0;
 for(const f of a){power+=f*f;peak=Math.max(peak,Math.abs(f))}
 if(!(power>0))throw Error('Silent cue');
 const gain=Math.min(.88/peak,.135/Math.sqrt(power/a.length));
 for(let j=0;j<a.length;j++)samples.writeInt16LE(Math.round(32767*gain*a[j]*Math.min(1,j/160,(a.length-j)/300)),2*(rate*(10*i+.5)+j));
 console.log('Narration',i,a.length/rate);
}
const header=Buffer.alloc(44);
header.write('RIFF');header.writeUInt32LE(samples.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);
header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(samples.length,40);
fs.writeFileSync('dist/journey.wav',Buffer.concat([header,samples]));
