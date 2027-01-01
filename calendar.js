'use strict';
if(window.chrome?.webview){
 const bridge=window.chrome.webview;
 const originalRender=render;
 let connected=false,items=[],busy=false,loaded='',error='',last='';
 const current=()=>week(day)[0];
 const linked=e=>db.tasks.find(t=>t.googleId===e.id);
 function send(action,params={}){
   if(busy)return;
   busy=true;error='';
   bridge.postMessage({action,week:current(),...params});
   render();
 }
 bridge.addEventListener('message',({data:r})=>{
   busy=false;connected=r.connected;error=r.error||'';
   if(!connected){items=[];loaded='';last=''}
   if(r.action==='disconnect'){
     for(const t of db.tasks){delete t.googleId;delete t.googleTag}
     save();
   }
   if(r.items){
     loaded=r.week;items=r.items;
     last=new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
   }
   if(r.event){
     let t=task(r.task);
     if(t){t.googleId=r.event.id;t.googleTag=r.event.etag;save()}
     toast('Событие сохранено в Google');
     return send('list');
   }
   if(error)toast(error,true);
   if(connected&&!error&&loaded!==current())return send('list');
   render();
 });
 function slot(e){
   let a=new Date(e.start),z=new Date(e.end);
   return e.start.length===10?'Весь день':e.start.slice(11)+' – '+(e.end.slice(0,10)!==e.start.slice(0,10)?fmt(e.end.slice(0,10))+' ':'')+e.end.slice(11)+' · '+dur(Math.round((z-a)/1000));
 }
 function eventRow(e){
   let t=linked(e),i=items.indexOf(e);
   return '<article class="meeting"><div class="task"><strong>'+esc(e.name||'Без названия')+'</strong><small>'+fmt(e.start.slice(0,10))+' · '+slot(e)+(e.edit?'':' · Только просмотр')+'</small></div><div class="tools">'+
   (t?btn('gc-edit:'+i,'Задача','edit','soft')+(t.googleTag!==e.etag?btn('gc-pull:'+i,'Принять изменения','','soft'):''):btn('gc-pull:'+i,'В задачи','plus','soft'))+
   btn('gc-play:'+i,'','play','round','Таймер события')+'</div></article>'
 }
 function free(){
   let a=date(day);a.setHours(9,0,0,0);
   let z=date(day);z.setHours(21,0,0,0);
   let slots=[],cursor=+a;
   const hh=n=>new Date(n).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
   let busySlots=items.map(e=>[+new Date(e.start.length===10?e.start+'T00:00':e.start),+new Date(e.end.length===10?e.end+'T00:00':e.end)]);
   db.tasks.filter(t=>t.date===day&&t.start&&t.plan&&!t.googleId).forEach(t=>{let n=+new Date(day+'T'+t.start);busySlots.push([n,n+t.plan*60000])});
   for(let [x,y] of busySlots.concat([[+z,+z]]).sort((a,b)=>a[0]-b[0])){
     if(y<=cursor||x>+z)continue;
     if(x-cursor>=900000)slots.push(hh(cursor)+'–'+hh(x));
     cursor=Math.max(cursor,y);
   }
   return '<p>Свободно '+fmt(day)+' с 09:00 до 21:00 · '+(slots.join('　')||'нет окон от 15 минут')+'</p>';
 }
 function schedule(){
   if(!connected)return card('Google Календарь',btn('gc-login',busy?'Ожидание…':'Подключить','plus','primary'),
     '<p>События основного календаря появятся здесь. Время учитывается по таймеру или вручную.</p><p>1. Выбери JSON клиента Google для компьютера (Desktop app).<br>2. Войди в Google в браузере и подтверди доступ.<br>3. Вернись в «Пульс».</p><small>Google даёт доступ к событиям принадлежащих тебе календарей. Приложение обращается только к основному. Каждую отправку нужно подтвердить.</small>'+(error?'<p>'+esc(error)+'</p>':''));
   let weekItems=loaded===current()?items:[];
   let pending=db.tasks.filter(t=>week(day).includes(t.date)&&t.start&&t.plan&&!t.done).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
   let list=pending.map(t=>{
     let e=weekItems.find(x=>x.id===t.googleId);
     let locked=t.googleId&&(!e||!e.edit||t.googleTag!==e.etag);
     return '<article><div class="task">'+esc(t.name)+'<small>'+fmt(t.date)+' · '+esc(t.start)+' · '+dur(t.plan*60)+'</small></div>'+(locked?'<small>Проверь оригинал</small>':btn('gc-push:'+t.id,e?'Обновить':'В Google','','soft'))+'</article>'
   }).join('');
   return card('Основной календарь',btn('gc-logout','Отключить','','soft'),
      '<div class="row"><small>'+(busy?'Обновление…':error?esc(error):'Обновлено в '+last+' · каждые 5 минут')+'</small>'+btn('gc-refresh','Обновить','','soft')+'</div>'+
      (loaded===current()?free():'')+
      '<div class="datebar">'+week(day).map((d,i)=>btn('gc-date:'+d,days[i]+' '+Number(d.slice(8)),'',day===d?'picked':'')).join('')+'</div><p>События недели · местное время</p>'+
      (weekItems.map(eventRow).join('')||'<p>Список пока пуст</p>'))+
      '<br>'+card('Отправить из Пульса','', '<p>Выбери задачу с датой, временем и длительностью. В Google уйдут только название и интервал. Встречи с гостями, серии и события на весь день доступны для просмотра. Удаление задачи не удаляет событие.</p>'+(list||'<small>Нет запланированных задач</small>'));
 }
 function pull(e,play){
   let t=linked(e);
   if(!t||!play){
     if(t&&!confirm('Заменить название, дату и план задачи данными из Google? Записи времени сохранятся.'))return;
     if(!t){t={id:uid(),cat:0,desc:'',done:false};db.tasks.push(t)}
     Object.assign(t,{name:e.name||'Без названия',date:e.start.slice(0,10),start:e.start.slice(11),plan:e.start.length===10?0:Math.round((new Date(e.end)-new Date(e.start))/60000),googleId:e.id,googleTag:e.etag});
     save();render();
   }
   if(play)start(t.id);else toast('Задача сохранена');
 }
 document.addEventListener('click',ev=>{
   const [key,id]=(ev.target.closest('[data-act]')?.dataset.act||'').split(':');
   if(!key.startsWith('gc-'))return;
   if(key==='gc-date'){day=id;render();return}
   if(key==='gc-edit')return edit(linked(items[id]).id);
   if(key==='gc-pull'||key==='gc-play')return pull(items[id],key==='gc-play');
   if(busy)return toast('Дождись завершения запроса');
   if(key==='gc-login')send('login');
   if(key==='gc-refresh')send('list');
   if(key==='gc-logout'&&confirm('Удалить локальный ключ и разорвать связи? Задачи и события сохранятся. Доступ можно отозвать в аккаунте Google.'))send('disconnect');
   if(key==='gc-push'){
     let t=task(id);
     send('write',{task:id,id:t.googleId||'',etag:t.googleTag||'',name:t.name,start:t.date+'T'+t.start,plan:t.plan})
   }
 });
 render=function(){
   originalRender();
   $('nav').insertAdjacentHTML('beforeend',btn('view:calendar','Календарь','time',view==='calendar'?'active':''));
   if(view==='calendar'){
     let head=$('main').querySelector('.heading');
     head.querySelector('h1').textContent='Календарь';
     $('main').replaceChildren(head);
     $('main').insertAdjacentHTML('beforeend',schedule());
     $('pick').onchange=e=>{if(e.target.value){day=e.target.value;render()}};
   }else if(view==='home'&&connected&&loaded===current()){
     let next=items.filter(e=>new Date(e.end.length===10?e.end+'T00:00':e.end)>new Date()).slice(0,3);
     if(next.length)$('main').querySelector('.top').insertAdjacentHTML('afterend',card('Ближайшие на неделе',btn('view:calendar','Календарь','','soft'),next.map(eventRow).join(''))+'<br>');
   }
   if(connected&&!busy&&!error&&loaded!==current())send('list');
 };
 setInterval(()=>{if(connected&&!busy)send('list')},300000);
 send('status');
}
