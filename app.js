'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),pad=n=>String(n).padStart(2,'0'),iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),today=()=>iso(new Date()),date=d=>new Date(d+'T12:00:00'),shift=(d,n)=>{let x=date(d);x.setDate(x.getDate()+n);return iso(x)},fmt=(d,o={day:'numeric',month:'long'})=>date(d).toLocaleDateString('ru',o),sum=a=>a.reduce((x,y)=>x+y,0),uid=()=>crypto.randomUUID(),clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':'),dur=s=>s<60&&s>0?s+' с':[s>=3600?Math.floor(s/3600)+' ч':'',Math.floor(s/60)%60||!s?Math.floor(s/60)%60+' мин':''].filter(Boolean).join(' ');
const initial=[]; // LOCAL_PLAN
const key='ritm-week-v1',base={tasks:initial,logs:[],timer:null,goals:[40,20,10,5,5,10,10],profile:{avatar:'',firstName:'',lastName:'',nickname:'',hobbies:''}};
let db=base,failed=false;
try{db=JSON.parse(localStorage.getItem(key))||base}catch{failed=true}
db.profile={...base.profile,...(db.profile||{})};db.tasks=(db.tasks||[]).map(t=>({...t,period:t.period||'day',deadline:t.deadline||'',parentId:t.parentId||''}));
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{failed=true} $('warn').hidden=!failed}
if(!failed)save();else $('warn').hidden=false;
let day=today(),view='overview',filter='week',taskPeriod='week',analyticsPeriod='day',mode='',query='',category=-1;
function week(d){let a=shift(d,-((date(d).getDay()+6)%7));return Array.from({length:7},(_,i)=>shift(a,i))}
const task=id=>db.tasks.find(x=>x.id===id),spent=id=>sum(db.logs.filter(l=>l.id===id).map(l=>l.sec)),percent=(a,b)=>b?Math.round(a/b*100):0;
function bar(p,c){return '<div class="track"><i style="width:'+Math.min(100,p)+'%;background:'+c+'"></i></div>'}
function field(name,title,type,value,extra=''){return '<label>'+title+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>'}
function select(name,label,arr,v){return '<label>'+label+'<select name="'+name+'">'+arr.map(([id,text])=>'<option value="'+esc(id)+'" '+(id==v?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'}
const paths={plus:'M12 5v14M5 12h14',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',play:'M7 4v16l13-8Z',pause:'M8 5v14M16 5v14',stop:'M5 5h14v14H5Z',close:'M6 6l12 12M6 18L18 6',check:'M5 12l5 5L20 6',edit:'M4 20l5-1L21 7l-4-4L5 15Z M14 6l4 4',time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',tune:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',chart:'M4 20V9M12 20V3M20 20v-6',home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11'};
function icon(n){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="'+(['play','stop'].includes(n)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'}
function btn(act,label,ic='',cl='',title=''){return '<button type="button" class="'+cl+'" data-act="'+act+'" title="'+esc(title||label)+'" aria-label="'+esc(title||label)+'">'+(ic?icon(ic):'')+label+'</button>'}

const cats=['Работа','Обучение','Спорт','Здоровье','Психическое здоровье','Общение','Отдых'],colors=['#a17aff','#52cbff','#52e5ba','#ffb96a','#ff83b5','#687eff','#e4de75'],days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],periods=[['day','День'],['week','Неделя'],['month','Месяц'],['year','Год']],taskPeriods=[['week','Неделя'],['month','Месяц'],['year','Год']];
const dot=i=>'<b class="dot" style="background:'+colors[i]+'"></b>',categoryName=i=>dot(i)+cats[i],catOptions=cats.map((n,i)=>[i,n]),entryCat=l=>task(l.id)?.cat??l.cat,entryName=l=>task(l.id)?.name||l.name;
function stats(d){
let dates=week(d),ts=db.tasks.filter(t=>dates.includes(t.date)),ls=db.logs.filter(l=>dates.includes(l.date)),plan=ts.map(t=>({...t,sec:t.plan*60})),group=arr=>cats.map((_,i)=>sum(arr.filter(l=>entryCat(l)===i).map(l=>l.sec)));
return {dates,ts,ls,plan,actual:group(ls),expected:group(plan),total:sum(ls.map(l=>l.sec)),budget:sum(plan.map(l=>l.sec))}
}
function range(period,d=day){let x=date(d),start,end;if(period==='day')start=end=d;else if(period==='week'){start=week(d)[0];end=week(d)[6]}else if(period==='month'){start=iso(new Date(x.getFullYear(),x.getMonth(),1));end=iso(new Date(x.getFullYear(),x.getMonth()+1,0))}else{start=iso(new Date(x.getFullYear(),0,1));end=iso(new Date(x.getFullYear(),11,31))}return {start,end,dates:[]}}
function periodLogs(period){let r=range(period);return db.logs.filter(l=>l.date>=r.start&&l.date<=r.end)}
function periodTasks(period){let r=range(period);return db.tasks.filter(t=>t.date&&t.date>=r.start&&t.date<=r.end)}
function periodButtons(name,current,list=periods){return '<div class="periods">'+list.map(([v,n])=>btn(name+':'+v,n,'',current===v?'active':'')).join('')+'</div>'}
function taskPeriodName(t){return (periods.find(p=>p[0]===t.period)||periods[1])[1]}
function overview(){
 let logs=periodLogs('month'),tot=sum(logs.map(l=>l.sec)),values=cats.map((_,i)=>sum(logs.filter(l=>entryCat(l)===i).map(l=>l.sec))),pct=shares(values),rank=pct.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);
 let profile=db.profile,nick=profile.nickname?'@'+profile.nickname:'Профиль не заполнен',name=[profile.firstName,profile.lastName].filter(Boolean).join(' ')||'Твоя персона';
 let bars=rank.map(([v,i])=>'<div class="category-bar"><div class="row"><span>'+categoryName(i)+'</span><b>'+v+'%</b></div>'+bar(v,colors[i])+'</div>').join('');
 return '<div class="profile-card"><div class="avatar">'+(profile.avatar?'<img src="'+esc(profile.avatar)+'" alt="">':'<span>◉</span>')+'</div><div><h2>'+esc(name)+'</h2><p>'+esc(nick)+'</p><small>'+esc(profile.hobbies||'Добавь хобби в настройках профиля')+'</small></div></div>'+card('Баланс категорий',btn('profile','Настроить профиль','tune','soft'),'<p>Так видно, какие сферы жизни сейчас занимают больше внимания, а какие ждут своего места.</p>'+bars,'overview-chart');
}
function card(title,right,content,cl=''){return '<section class="'+cl+'"><div class="row"><h2>'+title+'</h2>'+right+'</div>'+content+'</section>'}
function shares(a){let n=sum(a);if(!n)return a.map(()=>0);let r=a.map(v=>100*v/n),b=r.map(Math.floor);r.map((v,i)=>[i,v-b[i]]).sort((a,b)=>b[1]-a[1]).slice(0,100-sum(b)).forEach(([i])=>b[i]++);return b}
function ring(s){
let real=mode?mode==='real':!!s.total,a=real?s.actual:s.expected,total=sum(a),offset=0;
let circles=a.map((n,i)=>{if(!n)return '';let p=n/total*100,g=p===100?0:Math.min(.7,p/3),el='<circle cx="100" cy="100" r="87" pathLength="100" stroke="'+colors[i]+'" stroke-dasharray="'+(p-g)+' '+(100-p+g)+'" stroke-dashoffset="'+(-offset)+'"><title>'+cats[i]+' · '+dur(n)+'</title></circle>';offset+=p;return el}).join('');
let chart='<div class="ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="87" stroke="#272731"/>'+circles+'</svg><div><strong>'+dur(total)+'</strong><small>'+(real?'Записано':'В плане')+'</small></div></div>';
return card('Распределение','<div class="seg">'+btn('plan','План','',!real?'active':'')+btn('real','Факт','',real?'active':'')+'</div>','<div class="split">'+chart+'<div class="legend">'+a.map((v,i)=>'<div title="'+dur(v)+'"><span>'+categoryName(i)+'</span><b>'+shares(a)[i]+'%</b></div>').join('')+'</div></div>')
}
function chart(s){
let by=(a,d)=>sum(a.filter(l=>l.date===d).map(l=>l.sec)),p=s.dates.map(d=>by(s.plan,d)),a=s.dates.map(d=>by(s.ls,d)),max=Math.max(3,Math.ceil(Math.max(...p,...a)/10800))*10800;
let axis=[3,2,1,0].map(n=>'<div><small>'+n*max/10800+' ч</small></div>').join('');
return card('Неделя в часах','<small class="keys"><b class="dot planned"></b>План　'+dot(1)+'Факт</small>','<div class="graph"><div class="axis">'+axis+'</div>'+p.map((v,i)=>'<button data-act="date:'+s.dates[i]+'" class="col '+(day===s.dates[i]?'chosen':'')+'" title="'+fmt(s.dates[i])+' · План '+dur(v)+' · Факт '+dur(a[i])+'"><i style="height:'+100*v/max+'%"></i><i style="height:'+100*a[i]/max+'%"></i><small>'+days[i]+' '+Number(s.dates[i].slice(-2))+'</small></button>').join('')+'</div><div class="row totals"><span>В плане <b>'+dur(s.budget)+'</b></span><span>Записано <b>'+dur(s.total)+'</b></span></div>')
}
function balance(s){
let gap=s.actual.map((v,i)=>db.goals[i]-shares(s.actual)[i]),idx=gap.indexOf(Math.max(...gap)),top=s.actual.indexOf(Math.max(...s.actual));
let hint=s.total?'Больше всего времени занимает «'+cats[top]+'» ('+shares(s.actual)[top]+'%). '+(gap[idx]>0?'Самый большой разрыв с целью у сферы «'+cats[idx]+'» ('+gap[idx]+' п. п.).':'Доли близки к целям.'):'Запиши время, чтобы увидеть, каким сферам его не хватает.';
return card('Баланс недели',btn('goals','Цели','tune','soft'),'<p>'+hint+'</p><div class="row sub"><small>Сфера</small><small>Факт / цель</small></div>'+cats.map((c,i)=>{let pct=shares(s.actual)[i];return '<div class="scale"><div class="row"><span>'+categoryName(i)+'</span><span>'+pct+'% <em>/ '+db.goals[i]+'%</em></span></div><div class="marker" style="--at:'+db.goals[i]+'%">'+bar(pct,colors[i])+'</div></div>'}).join('')+'<small>Риска на шкале показывает желаемую долю от всего записанного времени.</small>','balance')
}
let onSave,noticeHandle;
function toast(message,persist=false){clearTimeout(noticeHandle);$('notice').textContent=message;$('notice').hidden=false;if(!persist)noticeHandle=setTimeout(()=>$('notice').hidden=true,3500)}
$('notice').onclick=()=>$('notice').hidden=true;
function modal(title,content,submit,handler,extra=''){
 $('form').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('close','','close','icon','Закрыть')+'</div>'+content+'<div class="foot">'+extra+(submit?'<button class="primary">'+submit+'</button>':'')+'</div>';
 onSave=handler;$('modal').showModal()
}
$('form').onsubmit=e=>{e.preventDefault();if(onSave&&onSave(Object.fromEntries(new FormData(e.target)))!==false){$('modal').close();save();render()}};
function goalEdit(){
 modal('Баланс недели','<p>Распредели 100% учтённого времени между сферами.</p>'+cats.map((c,i)=>'<label class="goal">'+categoryName(i)+'<input type="number" required name="g'+i+'" min="0" max="100" value="'+db.goals[i]+'">%</label>').join('')+'<strong id="sum">Всего 100%</strong>','Сохранить',v=>{let a=Object.values(v).map(Number);if(sum(a)!==100)return false;db.goals=a});
 $('form').querySelectorAll('input').forEach(el=>el.oninput=()=>{let n=sum([...new FormData($('form')).values()].map(Number));$('sum').textContent='Всего '+n+'%';$('sum').style.color=n===100?'#64eabc':'#ff9bab';$('form').querySelector('.primary').disabled=n!==100})
}
function profileEdit(){
 let p=db.profile;
 modal('Настройки профиля',field('avatar','Ссылка на иконку или аватар','url',p.avatar,'placeholder="https://..."')+field('firstName','Имя','text',p.firstName,'maxlength="60"')+field('lastName','Фамилия','text',p.lastName,'maxlength="60"')+field('nickname','Никнейм','text',p.nickname,'maxlength="60"')+'<label>Хобби<textarea name="hobbies" rows="3" placeholder="Музыка, спорт, чтение">'+esc(p.hobbies)+'</textarea></label>','Сохранить',v=>{db.profile={avatar:v.avatar.trim(),firstName:v.firstName.trim(),lastName:v.lastName.trim(),nickname:v.nickname.trim(),hobbies:v.hobbies.trim()}})
}
function elapsed(t){return t.sec+(t.since?Math.max(0,Math.floor((Date.now()-t.since)/1000)):0)}
function record(t,n){if(n>0)db.logs.push({key:uid(),id:t.id,sec:n,date:t.date})}
function finish(auto=false){let t=db.timer;if(!t)return;let n=elapsed(t);record(t,t.limit?Math.min(n,t.limit):n);db.timer=null;save();render();toast(auto?'Фокус завершён · '+dur(t.limit)+' сохранено. Нажми, чтобы скрыть.':n?'Время записано':'Таймер остановлен',auto)}
function tick(){
 let t=db.timer;if(!t){$('timer').hidden=true;document.title='Пульс · Учёт времени';return}
 let sec=elapsed(t);if(t.limit&&sec>=t.limit)return finish(true);
 let show=clock(t.limit?t.limit-sec:sec);$('timer').hidden=false;document.title=show+' · Пульс';
 if(!$('count'))$('timer').innerHTML='<div><small id="kind"></small><b id="running"></b></div><strong id="count"></strong><span id="controls"></span>';
 $('kind').textContent=(t.limit?'Фокус '+t.limit/60+' мин':'Секундомер')+(t.since?'':' · Пауза');
 $('running').textContent=task(t.id).name;$('count').textContent=show;
 if($('controls').dataset.mode!==String(!!t.since)){$('controls').dataset.mode=!!t.since;$('controls').innerHTML=btn('pause','',t.since?'pause':'play','soft',t.since?'Пауза':'Продолжить')+btn('stop','','stop','primary','Завершить и записать')}
}
function start(id){
 if(db.timer)return toast('Сначала заверши активный таймер');
 modal('Начать работу','<p>'+esc(task(id).name)+'</p>'+select('limit','Режим',[[0,'Секундомер'],[1500,'Фокус · 25 минут'],[3000,'Фокус · 50 минут']],0)+'<small>Время запишется на день запуска. Оставь вкладку открытой для уведомления.</small>','Старт',v=>{if(db.timer)return;db.timer={id,date:today(),limit:+v.limit,since:Date.now(),sec:0};mode='';day=today()})
}
const priorities=['Обычный','Средний','Высокий'],progress=t=>t.done?100:t.progress||0;
function edit(id){
 let t=task(id)||{name:'',date:filter==='later'?'':day,start:'',deadline:'',period:taskPeriod,cat:0,plan:30,parentId:''};
 modal(id?'Редактировать задачу':'Новая задача',field('name','Задача','text',t.name,'required maxlength="160" pattern=".*\\S.*"')+
 '<div class="pair">'+select('cat','Сфера',catOptions,t.cat)+select('priority','Приоритет',priorities.map((n,i)=>[i,n]),t.priority||0)+select('period','Период',periods,t.period)+field('date','Дата начала','date',t.date)+field('deadline','Дедлайн','date',t.deadline)+field('start','Начало','time',t.start)+field('plan','План, мин','number',t.plan,'min="0" max="100000" required')+field('progress','Готовность, %','number',progress(t),'min="0" max="100" required')+'</div>'+
 '<div class="pair">'+select('parentId','Вложить в',[['','Крупная задача / без родителя'],...db.tasks.filter(x=>x.id!==id).map(x=>[x.id,x.name])],t.parentId)+'</div>'+
 '<label>Заметка<textarea name="desc" rows="2">'+esc(t.desc)+'</textarea></label>'+(!id?field('actual','Уже потрачено, мин','number',0,'min="0" max="1440"'):''),
 'Сохранить',v=>{
 Object.assign(t,{name:v.name.trim(),cat:+v.cat,priority:+v.priority,period:v.period,date:v.date,deadline:v.deadline,start:v.start,plan:+v.plan,done:+v.progress===100,progress:+v.progress,parentId:v.parentId,desc:v.desc});
 if(!id){t.id=uid();db.tasks.push(t);if(+v.actual)record({id:t.id,date:t.date||today()},60*v.actual)}
 day=t.date||today();filter=t.date?'day':'later';taskPeriod=t.period||'day';view='tasks';mode='';query='';category=-1
 },id?btn('del:'+id,'Удалить','','danger'):'')
}
function logEdit(id,key){
 let l=db.logs.find(x=>x.key===key),n=l?.sec||0;
 if(!db.tasks.length)return edit();
 modal(l?'Изменить запись':'Записать время',select('id','Задача',db.tasks.map(t=>[t.id,t.name]),id||l?.id||db.tasks.find(t=>t.date===day&&!t.done)?.id)+field('date','День занятия','date',l?.date||day,'required')+'<div class="pair">'+field('min','Минуты','number',l?Math.floor(n/60):30,'required min="0" max="100000"')+field('sec','Секунды','number',n%60,'required min="0" max="59"')+'</div>','Сохранить',v=>{
 let sec=+v.min*60+ +v.sec;if(!sec){alert('Укажи длительность.');return false}
 if(l)Object.assign(l,{id:v.id,date:v.date,sec});else record(v,sec);
 day=v.date;mode='real';toast('Время сохранено')
 },l?btn('remove:'+key,'Удалить','','danger'):btn('new','Новая задача','plus','soft'))
}
function row(t){
 let n=spent(t.id),p=percent(n,t.plan*60),pr=progress(t),id=t.id;
 return '<article class="'+(t.done?'done ':'')+(t.parentId?'nested':'')+'">'+btn('done:'+id,'',t.done?'check':'','box',t.done?'Вернуть в работу':'Завершить')+
 '<div class="task"><div class="title">'+btn('star:'+id,t.star?'★':'☆','',t.star?'star on':'star','Важная задача')+btn('edit:'+id,esc(t.name),'','name',t.desc||'Редактировать')+'</div><small>'+taskPeriodName(t)+' · '+categoryName(t.cat)+(t.date?' · '+fmt(t.date):'')+(t.deadline?' · дедлайн '+fmt(t.deadline):'')+(t.start?' · '+t.start:'')+(t.priority?' · '+priorities[t.priority]:'')+(t.parentId?' · шаг крупной задачи':'')+'</small>'+
 '<div class="pair meters"><div><small>Готово '+pr+'%</small>'+bar(pr,colors[0])+'</div><div><small>'+dur(n)+' / '+(t.plan?dur(t.plan*60)+' · '+p+'%':'без плана')+'</small>'+bar(p,colors[1])+'</div></div></div><div class="tools">'+
 (filter==='late'?btn('move:'+id,'Сегодня','','soft','Перенести на сегодня'):'')+btn('edit:'+id,'','edit','icon','Изменить задачу')+btn('add:'+id,'','time','icon','Записать время')+btn('start:'+id,'','play','round','Запустить таймер')+'</div></article>'
}
let order='time';
function monthCalendar(){
 let x=date(day),first=iso(new Date(x.getFullYear(),x.getMonth(),1)),start=shift(first,-((date(first).getDay()+6)%7)),cells=Array.from({length:42},(_,i)=>shift(start,i)),month=x.getMonth();
 let html=cells.map(d=>{let ds=db.tasks.filter(t=>t.date===d).sort((a,b)=>Number(!!a.done)-Number(!!b.done));return '<button class="month-day '+(date(d).getMonth()!==month?'muted':'')+(d===today()?' today':'')+'" data-act="date:'+d+'"><b>'+Number(d.slice(8))+'</b>'+ds.slice(0,3).map(t=>'<span class="event"><i style="background:'+colors[t.cat]+'"></i>'+esc(t.name)+'</span>').join('')+(ds.length>3?'<small>+'+(ds.length-3)+' ещё</small>':'')+'</button>'}).join('');
 return card('Календарь месяца','<strong>'+fmt(first,{month:'long',year:'numeric'})+'</strong>','<div class="month-grid">'+days.map(d=>'<small class="month-weekday">'+d+'</small>').join('')+html+'</div>','month-calendar')
}
function yearTable(){
 let list=db.tasks.filter(t=>t.period==='year'||(!t.parentId&&t.period==='month')).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
 return card('Крупные дела года',btn('new','Добавить дело','plus','primary'),'<div class="year-table"><div class="year-row year-head"><b>Дело</b><b>Период</b><b>Дедлайн</b><b></b></div>'+(list.map(t=>'<div class="year-row"><span>'+esc(t.name)+'</span><span>'+taskPeriodName(t)+'</span><span>'+(t.deadline?fmt(t.deadline):'—')+'</span>'+btn('edit:'+t.id,'Редактировать','edit','soft')+'</div>').join('')||'<p>Добавь крупные дела на год.</p>')+'</div>','year-table-card')
}
function tasks(s){
 let r=range(taskPeriod),overdue=t=>t.deadline&&t.deadline<today()&&!t.done;
 let list=db.tasks.filter(t=>taskPeriod==='week'?t.date&&t.date>=r.start&&t.date<=r.end:taskPeriod==='month'||taskPeriod==='year'?t.date&&t.date>=r.start&&t.date<=r.end:!t.date);
 list.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||Number(!!b.star)-Number(!!a.star)||(order==='priority'?(b.priority||0)-(a.priority||0):0)||(a.date+(a.start||'99')).localeCompare(b.date+(b.start||'99')));
 let content=periodButtons('taskPeriod',taskPeriod,taskPeriods);
 if(taskPeriod==='week'){
  content+='<div class="week-task-grid">'+s.dates.map(d=>{let dayList=list.filter(t=>t.date===d);return '<section class="day-column"><div class="row"><h3>'+days[s.dates.indexOf(d)]+' <small>'+Number(d.slice(8))+'</small></h3><b>'+dayList.filter(t=>t.done).length+'/'+dayList.length+'</b></div>'+(dayList.map(row).join('')||'<p class="empty">Нет задач</p>')+'</section>'}).join('')+'</div>';
 }else if(taskPeriod==='month') content+=monthCalendar();
 else content+=yearTable();
 return card('Основные задачи <em>'+list.filter(t=>t.done).length+' / '+list.length+'</em>',btn('new','Задача','plus','primary'),content,'tasks')
}
function analytics(s){
 let logs=periodLogs(analyticsPeriod),total=sum(logs.map(l=>l.sec)),values=cats.map((_,i)=>sum(logs.filter(l=>entryCat(l)===i).map(l=>l.sec))),pct=shares(values),rank=pct.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);
 let bars=rank.map(([v,i])=>'<div class="scale"><div class="row"><span>'+categoryName(i)+'</span><b>'+v+'%</b></div>'+bar(v,colors[i])+'</div>').join('');
 return periodButtons('analyticsPeriod',analyticsPeriod)+ '<div class="grid">'+card('Категории за период','',bars||'<p>Запиши время, чтобы увидеть категории.</p>')+card('Задачи за период','',db.tasks.filter(t=>{let r=range(analyticsPeriod);return t.date&&t.date>=r.start&&t.date<=r.end}).sort((a,b)=>spent(b.id)-spent(a.id)).slice(0,8).map(t=>'<div class="scale"><div class="row"><span>'+esc(t.name)+'</span><b>'+percent(spent(t.id),total)+'%</b></div>'+bar(percent(spent(t.id),total),colors[t.cat])+'</div>').join('')||'<p>Задач за этот период пока нет.</p>')+'</div>'
}
function journal(s){
 return card('Журнал времени',btn('add','Запись','plus','primary'),s.ls.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).map(l=>'<article><div class="task">'+esc(entryName(l))+'<small>'+categoryName(entryCat(l))+' · '+fmt(l.date)+'</small></div><b>'+dur(l.sec)+'</b>'+btn('log:'+l.key,'','edit','icon','Редактировать запись')+'</article>').join('')||'<p>Записей за эту неделю пока нет. Запусти таймер или запиши время вручную.</p>')
}
function render(){
 let s=stats(day),a=s.dates[0],z=s.dates[6];
 $('nav').innerHTML=[['overview','Обзор персоны','home'],['tasks','Основные задачи','list'],['analytics','Аналитика','chart']].map(([v,n,i])=>btn('view:'+v,n,i,view===v?'active':'')).join('');
 $('actions').innerHTML=btn('profile','Настройки профиля','tune','soft')+btn('new','Задача','plus','primary')+btn('data','','save','icon','Резервная копия и импорт');
 $('main').innerHTML='<div class="row heading"><h1>'+({overview:'Обзор персоны',tasks:'Основные задачи',analytics:'Аналитика'})[view]+'</h1><div class="calendar">'+btn('today','Сегодня','','soft')+btn('prev','','left','icon','Предыдущий период')+'<label title="Выбрать дату">'+fmt(a,{day:'numeric',month:'short'})+' – '+fmt(z,{day:'numeric',month:'short',year:'numeric'})+'<input id="pick" type="date" value="'+day+'"></label>'+btn('next','','right','icon','Следующий период')+'</div></div>'+
 (view==='overview'?overview():view==='tasks'?tasks(s):analytics(s));
 $('pick').onchange=e=>{if(e.target.value){day=e.target.value;filter='week';taskPeriod='week';mode='';render()}};
 tick()
}
function backup(){
 modal('Данные Пульса','<p>Изменения сохраняются в этом браузере на устройстве. Перед переносом файла или очисткой браузера скачай копию.</p>'+btn('download','Скачать JSON','save','primary')+btn('import','Загрузить копию','','soft'),'')
}
$('upload').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;e.target.value='';
 try{
 let b=JSON.parse(await file.text()),id=v=>typeof v==='string'&&/^[a-zA-Z0-9-]+$/.test(v),num=v=>Number.isSafeInteger(v)&&v>=0,validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&iso(date(d))===d;
 if(!Array.isArray(b.tasks)||!Array.isArray(b.logs)||!Array.isArray(b.goals)||b.goals.length!==7||!b.goals.every(num)||sum(b.goals)!==100||
 !b.tasks.every(t=>id(t.id)&&typeof t.name==='string'&&num(t.cat)&&t.cat<7&&num(t.plan)&&(!t.progress||num(t.progress)&&t.progress<=100)&&(!t.priority||num(t.priority)&&t.priority<=2)&&(t.date===''||validDate(t.date))&&typeof t.start==='string'&&(!t.start||/^\d\d:\d\d$/.test(t.start)))||
 !b.logs.every(l=>id(l.key)&&b.tasks.some(t=>t.id===l.id)&&num(l.sec)&&validDate(l.date))||new Set(b.tasks.map(t=>t.id)).size!==b.tasks.length)throw Error();
 if(confirm('Заменить текущие задачи и записи данными из копии?')){db={tasks:b.tasks,logs:b.logs,goals:b.goals,timer:null};save();$('modal').close();render()}
 }catch{alert('Файл не подходит. Выбери копию Пульса в формате JSON.')}
};
document.addEventListener('click',e=>{
 let button=e.target.closest('[data-act]');if(!button)return;
 let [action,id]=button.dataset.act.split(':'),t=task(id);
 switch(action){
 case 'close':return $('modal').close();
 case 'new':return edit();
 case 'edit':return edit(id);
 case 'add':return logEdit(id);
 case 'log':return logEdit(null,id);
 case 'goals':return goalEdit();
 case 'profile':return profileEdit();
 case 'start':return start(id);
 case 'data':return backup();
 case 'download':{
 let a=document.createElement('a'),copy=structuredClone(db);
 if(copy.timer){let t=copy.timer;copy.logs.push({id:t.id,key:uid(),date:t.date,sec:Math.min(t.limit||Infinity,elapsed(t))});copy.timer=null}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(copy)],{type:'application/json'}));a.download='Пульс-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 case 'import':if(db.timer)return alert('Останови таймер перед загрузкой');return $('upload').click();
 case 'pause':{let r=db.timer;if(!r)return;if(r.since){r.sec=elapsed(r);r.since=0}else r.since=Date.now();break}
 case 'stop':return finish();
 case 'view':view=id;break;
 case 'prev':case 'next':day=shift(day,action==='next'?7:-7);mode='';break;
 case 'today':case 'date':day=id||today();view='tasks';taskPeriod='week';filter='week';mode='';break;
 case 'filter':filter=id;break;
 case 'taskPeriod':taskPeriod=id;filter=id;break;
 case 'analyticsPeriod':analyticsPeriod=id;break;
 case 'real':case 'plan':mode=action;break;
 case 'sort':order=order==='time'?'priority':'time';break;
 case 'star':t.star=!t.star;break;
 case 'move':t.date=today();day=today();toast('Задача перенесена на сегодня');break;
 case 'done':t.done=!t.done;if(!t.done&&t.progress===100)t.progress=0;break;
 case 'del':if(db.timer?.id===id)return alert('Сначала заверши таймер');if(!confirm('Удалить задачу и все её записи времени?'))return;db.tasks=db.tasks.filter(x=>x.id!==id);db.logs=db.logs.filter(x=>x.id!==id);$('modal').close();break;
 case 'remove':if(!confirm('Удалить запись?'))return;db.logs=db.logs.filter(x=>x.key!==id);$('modal').close();break;
 default:return
 }
 save();render()
});
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue){db=JSON.parse(e.newValue);$('modal').close();render()}});
render();setInterval(tick,500);

