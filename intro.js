(()=>{
 const dialog=document.querySelector('#cinema'), film=dialog.querySelector('video'), enter=document.querySelector('#enterField');
 const fields=['Carina Nebula','Orion Nebula','Milky Way core','Large Magellanic Cloud','Fornax A','Abell 3128'];
 const index=()=>Math.min(5,Math.floor(film.currentTime/4));
 function explore(i){
   if(dialog.open) dialog.close();
   const tabs=document.querySelector('#tabs');
   const tab=i==null?tabs.querySelector('[aria-selected=true]'):tabs.children[i];
   if(tab){if(i!=null)tab.click();tab.focus({preventScroll:true})}
   tabs.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 document.querySelector('#begin').onclick=()=>explore();
 document.querySelector('#watch').onclick=()=>{
   dialog.showModal();
   film.play().catch(()=>{if(film.error)document.querySelector('#field').textContent='Film unavailable. Explore the fields in 3D below.'});
 };
 dialog.onclose=()=>film.pause();
 film.ontimeupdate=()=>{document.querySelector('#field').textContent=fields[index()]};
 enter.onclick=()=>explore(index());
 const el=id=>document.getElementById(id), reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const sky=el('skyDust'),ctx=sky.getContext('2d'),hero=sky.parentElement;
 const points=Array.from({length:150},()=>[Math.random()-.5,Math.random()-.5,Math.random()]);
 let visible=true,dx=0;
 new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(hero);
 hero.onpointermove=e=>{if(!reduced.matches){dx=e.clientX/innerWidth-.5;hero.style.setProperty('--drift',dx*22+'px')}};
 function dust(t){
   requestAnimationFrame(dust);
   if(!visible||reduced.matches){if(sky.width)sky.width=0;return}
   if(sky.width!==sky.clientWidth||sky.height!==sky.clientHeight){sky.width=sky.clientWidth;sky.height=sky.clientHeight}
   const w=sky.width,h=sky.height;
   ctx.clearRect(0,0,w,h);
   for(const [x,y,p] of points){
     const z=1-(t/95000+p)%1;
     ctx.fillStyle='rgba(255,245,226,'+(.65*Math.sin(z*Math.PI))+')';
     ctx.beginPath();ctx.arc(w/2+(x*w+dx*9)/z,h/2+y*h/z,1.35-z,0,7);ctx.fill();
   }
 }
 requestAnimationFrame(dust);
 const stops=/*NARRATION*/[];
 const ride=el('ride'), narration=new Audio();
 narration.preload='none';
 narration.src='journey.wav';
 let voice=true,music=true,ambient=false,running=false,pos=0,last=0,chapter=-1,line=-1,raf;
 let ac,bus,timer,chord=0;
 function playChord(){
   const notes=[[38,45,54,64],[35,42,50,62],[31,43,54,59],[33,45,52,62],[31,43,50,59],[38,45,57,64]][chord++%6];
   notes.forEach((key,k)=>{
     const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+k*.31;
     osc.frequency.value=440*2**((key-69)/12);
     g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.058,t+2);g.gain.exponentialRampToValueAtTime(.0001,t+9);
     osc.connect(g).connect(bus);osc.start(t);osc.stop(t+9);
   });
 }
 function sound(){
   const on=!document.hidden&&!dialog.open&&(ride.open?music&&running:ambient);
   if(on&&!timer&&window.AudioContext){
     ac??=new AudioContext();ac.resume();bus=ac.createGain();bus.gain.value=ride.open?.42:1;bus.connect(ac.destination);
     playChord();timer=setInterval(playChord,5000);
   }else if(!on&&timer){
     clearInterval(timer);timer=null;const old=bus;old.gain.setTargetAtTime(0,ac.currentTime,.06);setTimeout(()=>old.disconnect(),500);
   }
   el('ambience').textContent=ambient?'♫ Sound on':'♫ Sound off';
   el('ambience').setAttribute('aria-pressed',String(ambient));
   el('musicRide').textContent=music?'Music on':'Music off';
   el('voiceRide').textContent=voice?'Voice on':'Voice off';
 }
 el('ambience').onclick=()=>{ambient=!ambient;sound()};
 dialog.addEventListener('close',sound);el('watch').addEventListener('click',sound);
 function syncVoice(){
   narration.muted=!voice;
   if(!running){narration.pause();return}
   if(Math.abs(narration.currentTime-pos)>.12)narration.currentTime=pos;
   narration.play().catch(e=>{
     if(e.name==='AbortError'||!running)return;
     voice=false;sound();el('voiceRide').textContent='Retry voice';
   });
 }
 const images=[],steps=stops.map((s,i)=>{
   const img=new Image();img.alt='';images.push(img);el('panorama').append(img);
   const b=document.createElement('button');b.setAttribute('aria-label','Go to '+fields[i]);b.onclick=()=>jump(i);el('chapters').append(b);return b;
 });
 function draw(){
   const i=Math.min(5,Math.floor(pos/20)),p=(pos-i*20)/20;
   if(chapter!==i){
     chapter=i;const s=stops[i];
     for(const k of [i,i+1])if(k<6&&!images[k].src)images[k].src='data/'+stops[k][0]+'.jpg';
     images.forEach((im,k)=>im.classList.toggle('activeField',k===i));
     el('destination').textContent=fields[i];
     el('distance').textContent='0'+(i+1)+' / 06   ·   ≈ '+s[1]+' light-years away';
     el('backRide').disabled=i===0;el('nextRide').disabled=i===5;
   }
   const segment=i*2+(p>=.5?1:0);
   if(line!==segment){line=segment;el('transcript').textContent=stops[i][2+line%2]}
   images[i].style.transform=reduced.matches?'none':'scale('+(1.04+.23*p)+') translateX('+((i%2?1:-1)*p*3)+'%)';
   steps.forEach((b,k)=>b.style.setProperty('--fill',(k<i?100:k===i?p*100:0)+'%'));
   el('clock').textContent=Math.floor(pos/60)+':'+String(Math.floor(pos%60)).padStart(2,'0');
 }
 function tick(t){
   if(!running)return;
   pos=Math.min(120,voice&&!narration.paused?narration.currentTime:pos+(t-last)/1000);last=t;draw();
   if(pos>=120)play(false);else raf=requestAnimationFrame(tick);
 }
 function play(on){
   cancelAnimationFrame(raf);running=on;
   if(on){if(pos>=120)pos=0;line=-1;last=performance.now();draw();raf=requestAnimationFrame(tick)}
   syncVoice();
   el('runRide').textContent=on?'Pause':pos>=120?'Replay':'Resume';sound();
 }
 function jump(i){pos=i*20;play(true)}
 el('launchRide').onclick=()=>{ride.showModal();jump(0)};
 el('leaveRide').onclick=()=>ride.close();
 ride.onclose=()=>play(false);
 el('runRide').onclick=()=>play(!running);
 el('backRide').onclick=()=>jump(Math.max(0,chapter-1));
 el('nextRide').onclick=()=>jump(Math.min(5,chapter+1));

 el('voiceRide').onclick=()=>{voice=!voice;sound();syncVoice()};
 el('musicRide').onclick=()=>{music=!music;sound()};
 el('dive').onclick=()=>{ride.close();explore(chapter)};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)play(false);sound()});
})();
