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
})();
