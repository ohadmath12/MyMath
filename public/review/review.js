(async()=>{
  'use strict';
  const get=id=>document.getElementById(id);
  const form=get('form'),route=get('route'),width=get('width'),preview=get('preview');
  const params=new URLSearchParams(location.hash.slice(1));
  let catalog,revision,current,steps;
  function show(index){
    current=Math.min(Math.max(index,0),steps.length-1);
    const step=steps[current];
    preview.src='rendered/'+step.file+'?v='+encodeURIComponent(revision);
    preview.title=form.selectedOptions[0].text+' · '+step.title;
    get('steps').replaceChildren(...steps.map(({title},i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=title;
      if(i===current)b.setAttribute('aria-current','step');
      b.onclick=()=>show(i);return b;
    }));
    get('previous').disabled=current===0;get('next').disabled=current===steps.length-1;
    get('position').textContent=(current+1)+' / '+steps.length;
    get('viewport').classList.toggle('mobile',width.value==='mobile');
    history.replaceState(null,'','#'+new URLSearchParams({form:form.value,route:route.value,step:current+1,width:width.value}));
  }
  function loadRoute(index=0){
    steps=catalog.find(f=>f.id===form.value).variants.find(v=>v.key===route.value).steps;show(index);
  }
  function loadForm(routeKey,index=0){
    const variants=catalog.find(f=>f.id===form.value).variants;
    route.replaceChildren(...variants.map(v=>new Option(v.name,v.key)));
    if(variants.some(v=>v.key===routeKey))route.value=routeKey;
    get('route-label').hidden=variants.length===1;loadRoute(index);
  }
  try{
    const response=await fetch('rendered/manifest.json',{cache:'no-cache',credentials:'omit'});
    if(!response.ok)throw Error();
    const manifest=await response.json();catalog=manifest.forms;revision=manifest.revision;
    form.replaceChildren(...catalog.map(f=>new Option(f.label,f.id)));
    if(catalog.some(f=>f.id===params.get('form')))form.value=params.get('form');
    width.value=params.get('width')==='mobile'?'mobile':'desktop';
    loadForm(params.get('route'),(parseInt(params.get('step'),10)||1)-1);
    form.onchange=()=>loadForm();route.onchange=()=>loadRoute();width.onchange=()=>show(current);
    get('previous').onclick=()=>show(current-1);get('next').onclick=()=>show(current+1);
    get('copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(location.href);get('note').textContent='הקישור לשלב הועתק.';}
      catch{get('note').textContent='אפשר להעתיק את כתובת השלב משורת הכתובת.';}
    };
  }catch{get('note').textContent='טעינת תצוגות הבקרה נכשלה. רעננו את העמוד.';}
})();
