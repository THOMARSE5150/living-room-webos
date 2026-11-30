(function () {
'use strict';
var $ = function(id){return document.getElementById(id);};
var surface=$('surface'), detailScreen=$('details'), stat=$('status'), view='home', onClose, returnKey, detailOpen=false, historyEntry=false;
var storeKey='living-room-watch-v1', flags={};
try { flags=JSON.parse(localStorage.getItem(storeKey)||'{}')||{}; } catch (_) {}
var themeButton=$('theme-toggle'),theme='dark';
try { if(localStorage.getItem('living-room-theme')==='light')theme='light'; } catch (_) {}
function paintTheme(){
 document.documentElement.setAttribute('data-theme',theme);
 var label=theme==='dark'?'Light mode':'Dark mode';
 themeButton.textContent=label;
 themeButton.setAttribute('aria-label','Switch to '+label);
}
themeButton.onclick=function(){
 theme=theme==='dark'?'light':'dark';
 paintTheme();
 try { localStorage.setItem('living-room-theme',theme); } catch (_) {}
};
paintTheme();
function save(){try{localStorage.setItem(storeKey,JSON.stringify(flags));return true;}catch(_){return false;}}
var titles=window.LIVING_ROOM_CATALOG||[];
function key(title){return title.toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/^ | $/g,'');}
function history(){
 var out=[], seen={};
 function add(row){var k=key(row.title);if(!k||seen[k])return;seen[k]=true;out.push(row);}
 (window.LIVING_ROOM_HISTORY||[]).forEach(add);

 titles.forEach(function(t){if(flags[key(t.title)]==='watched')add({title:t.title,kind:t.kind,tags:t.tags,source:'Marked on this TV'});});
 return out;
}
function rank(){
 var h=history(), seen={}, watched=[];
 h.forEach(function(t){
  var k=key(t.title);seen[k]=true;
  var match=titles.filter(function(row){return key(row.title)===k;})[0];
  if(match)watched.push({title:t.title,tags:match.tags});
 });
 return titles.map(function(t,i){
   var best=null, high=0, score=0;
   watched.forEach(function(w){
     var n=t.tags.reduce(function(s,x){return s+(w.tags.indexOf(x)<0?0:x==='gotham'?3:1);},0);
     score+=n;
     if(n>high){high=n;best=w.title;}
   });
   return {t:t,i:i,score:score,best:best};
 }).filter(function(x){var k=key(x.t.title);return !seen[k] && flags[k]!=='hidden';})
 .sort(function(a,b){return b.score-a.score||a.i-b.i;});
}
function el(tag,className,label){var x=document.createElement(tag);if(className)x.className=className;if(label)x.textContent=label;return x;}
function section(className,parent){var n=el('div',className);parent.appendChild(n);return n;}
var artByTitle={};
function tile(parent,id,klass,brow,title,sub,run){
 var b=el('button','tile glass '+klass);b.type='button';b.setAttribute('data-focus',id);
 if(brow)b.appendChild(el('span','eyebrow',brow));
 b.appendChild(el(klass.indexOf('quick')<0?'h2':'span','',title));
 if(sub)b.appendChild(el('span','sub',sub));
 var utility={'all-apps':'browse',watched:'watched',watchlist:'watchlist',browse:'browse',hubbl:'hubbl',xbox:'xbox',web:'web',free:'browse',guide:'browse',abc:'abc',sbs:'sbs',seven:'seven',nine:'nine',ten:'ten',prime:'browse',netflix:'watchlist',youtube:'browse'};
 var art=Object.prototype.hasOwnProperty.call(artByTitle,key(title))?artByTitle[key(title)]:utility[id]||'fallback';
 if(art){
  b.className+=' illustrated'+(utility[id]?' utility-art':'');
  var backdrop=el('span','card-image');
  backdrop.setAttribute('aria-hidden','true');
  backdrop.style.backgroundImage='url(art/'+art+'.svg)';
  b.insertBefore(backdrop,b.firstChild);
 }
 b.onclick=function(){b.focus();run();};parent.appendChild(b);return b;
}
function kind(t){return t.kind==='show'?'TV show':t.kind==='movie'?'Movie':'';}
function openWatch(url){
 var api=window.webOSDev;
 if(!window.PalmSystem || !api || !api.APP){
   window.location.assign(url);
   return;
 }
 var note=$('watch-note'), settled=false;
 note.textContent='Opening in the LG browser…';
 function success(){settled=true;note.textContent='Opened the LG browser. For playback, use the provider’s app if its website won’t play here.';}
 function failure(){settled=true;note.textContent='Couldn’t open the LG browser. Search this title in the streaming app on your TV or Hubbl.';}
 window.setTimeout(function(){if(!settled)failure();},4500);
 try{api.launch({id:api.APP.BROWSER,params:{target:url},onSuccess:success,onFailure:failure});}
 catch(_){failure();}
}
function openNative(id,target,nativeNote,provider){
 var api=window.webOSDev, note=$('watch-note'), done=false;
 if(!window.PalmSystem || !api || !api.APP){
  note.textContent='This button opens the installed app on the LG TV.';
  return;
 }
 note.textContent='Opening in '+provider+'…';
 function failure(){
  if(done)return;
  done=true;note.textContent='Couldn’t open the app from here. Press Home on the LG remote, then open '+provider+' and search for this title.';
 }
 window.setTimeout(failure,4500);
 try{
  api.launch({id:id,params:{contentTarget:target},onSuccess:function(){done=true;note.textContent=nativeNote;},onFailure:failure});
 }catch(_){failure();}
}
function watchOptions(title){
 var item=titles.filter(function(row){return key(row.title)===key(title);})[0];
 var actions=[];
 if(item&&typeof item.url==='string'&&/^https:\/\//.test(item.url)){
   actions.push({label:'Open publisher page',primary:true,run:function(){openWatch(item.url);}});
 }
 var lookup='https://www.google.com/search?q='+encodeURIComponent(title+' where to watch Australia');
 actions.push({label:'Where to watch',primary:actions.length===0,run:function(){openWatch(lookup);}});
 return {note:'Opens an external page, not playback. Availability and sign-in depend on the provider.',actions:actions};
}
function show(title,meta,copy,actions,after,watchTitle){
 if(detailOpen)return;
 returnKey=document.activeElement && document.activeElement.getAttribute('data-focus');
 $('dialog-title').textContent=title;
 $('dialog-meta').textContent=meta;
 $('dialog-copy').textContent=copy;
 var art=Object.prototype.hasOwnProperty.call(artByTitle,key(title))?artByTitle[key(title)]:{Hubbl:'hubbl',Xbox:'xbox'}[title]||'fallback';
 $('details-art').style.backgroundImage='url(art/'+art+'.svg)';
 var watch=watchTitle?watchOptions(title):null;
 $('watch-note').textContent=watch?watch.note:'';
 var dest=$('dialog-actions');
 dest.textContent='';
 onClose=after;
 var quick=(actions||[]).filter(function(a){return a.primary;});
 (watch?watch.actions:quick).concat([{label:'Back',run:close}],(actions||[]).filter(function(a){return !a.primary;})).forEach(function(a){
  var b=el('button','',a.label);b.type='button';if(a.primary)b.className='watch-primary';b.onclick=a.run;dest.appendChild(b);
 });
 if(!historyEntry){try{
   window.history.pushState({livingRoomDetails:true,livingRoomView:view},'');
   historyEntry=true;
 }catch(_){}}
 detailOpen=true;
 surface.style.display='none';
 detailScreen.style.display='block';
 dest.querySelector('button').focus();
}
function restore(){
 if(!detailOpen)return;
 detailOpen=false;
 detailScreen.style.display='none';
 surface.style.display='';
 var callback=onClose;
 onClose=null;
 if(callback)callback();
 var buttons=surface.querySelectorAll('button');
 for(var i=0;i<buttons.length;i++){if(buttons[i].getAttribute('data-focus')===returnKey){buttons[i].focus();return;}}
 (surface.querySelector('button')||$('tabs').querySelector('[aria-current]')||$('tabs').querySelector('button')).focus();
}
function close(){
 if(!detailOpen)return;
 restore();
 if(historyEntry){
  historyEntry=false;
  try{window.history.back();}catch(_){}
 }
}
window.addEventListener('popstate',function(e){
 if(!e.state||!e.state.livingRoomDetails){
  historyEntry=false;
  restore();
  var next=e.state&&e.state.livingRoomView||'home';
  if(next!==view)render(next,true);
 }
});
function details(x){
 var t=x.t,k=key(t.title), current=flags[k]||'';
 var newFlag=function(value,msg){return function(){flags[k]=value;var ok=save();close();stat.textContent=ok?msg:'Updated for this session only.';};};
 show(t.title,kind(t),t.copy+(x.best?'\n\nSuggested because you watched '+x.best+'.':''),[
  {label:'Mark watched',run:newFlag('watched','Added to Watched.')},
  {label:current==='saved'?'Remove from watchlist':'Save to watchlist',run:newFlag(current==='saved'?'':'saved',current==='saved'?'Removed from your watchlist.':'Saved to your watchlist.')},
  {label:'Not for me',run:newFlag('hidden','Hidden from recommendations.')}
 ],function(){render(view,false);},true);
}
var tvApps=[
 ['prime','Prime Video','amazon','Open the TV app'],
 ['netflix','Netflix','netflix','Open the TV app'],
 ['youtube','YouTube','youtube.leanback.v4','Open the TV app']
];
function launchTvApp(item){
 var api=window.webOSDev;
 if(!window.PalmSystem||!api||!api.APP){
  stat.textContent='This shortcut opens on your LG TV.';return;
 }
 var done=false;
 stat.textContent='Opening '+item[1]+'…';
 function fail(){
  if(done)return;
  done=true;
  stat.textContent='Press LG Home and open '+item[1]+' there.';
 }
 window.setTimeout(fail,4000);
 try{api.launch({id:item[2],params:{},onSuccess:function(){done=true;stat.textContent='Sent to '+item[1]+'.';},onFailure:fail});}
 catch(_){fail();}
}
var freeChannels=[
 ['abc','ABC iview','ABC channels and catch-up'],
 ['sbs','SBS On Demand','SBS channels and catch-up'],
 ['seven','7plus','Seven channels and catch-up'],
 ['nine','9Now','Nine channels and catch-up'],
 ['ten','10','10 channels and catch-up']
];
var hubblInput=null;
try{var savedInput=localStorage.getItem('living-room-hubbl-hdmi');if(/^[1-4]$/.test(savedInput||''))hubblInput=savedInput;}catch(_){}
function switchHubbl(){
 var api=window.webOSDev;
 if(!hubblInput){configureHubbl();return;}
 if(!window.PalmSystem||!api||!api.APP){(detailOpen?$('watch-note'):stat).textContent='HDMI '+hubblInput+' selected. Switching inputs works on the LG TV.';return;}
 var currentNote=detailOpen?$('watch-note'):stat, completed=false;
 currentNote.textContent='Switching to Hubbl on HDMI '+hubblInput+'…';
 function fail(){if(completed)return;completed=true;currentNote.textContent='Use Inputs on your LG remote and choose the HDMI for Hubbl.';}
 window.setTimeout(fail,4000);
 try{api.launch({id:'com.webos.app.hdmi'+hubblInput,params:{},onSuccess:function(){completed=true;currentNote.textContent='On Hubbl, open TV Guide for live TV, or Apps for catch-up.';},onFailure:fail});}
 catch(_){fail();}
}
function rememberInput(n){hubblInput=n;try{localStorage.setItem('living-room-hubbl-hdmi',n);}catch(_){}}
function configureHubbl(){
 if(detailOpen){restore();}
 show('Hubbl input','One-time setup','Which HDMI port is the Hubbl box plugged into? Check the label on the back of the TV or open Inputs on the LG remote. Pick only the matching port.', ['1','2','3','4'].map(function(n){
  return {label:'HDMI '+n,run:function(){rememberInput(n);switchHubbl();}};
 }));
}
function hubblGuide(broadcaster){
 var name=broadcaster?broadcaster[1]:'Hubbl TV Guide';
 var body=broadcaster?'On Hubbl, choose '+name+' from Apps for catch-up. For live channels, open TV Guide and choose its channel.':'On Hubbl, choose TV Guide for live channels or Apps for catch-up. It streams over the internet, no aerial needed.';
 var actions=[{label:hubblInput?'Switch to Hubbl':'Set Hubbl HDMI',run:switchHubbl,primary:true}];
 if(hubblInput)actions.push({label:'Change HDMI',run:configureHubbl});
 show(name,'Free TV',body,actions,null,false);
}
var sources=[
 ['hubbl','Hubbl','<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 22h8m-4-4v4"/>'],
 ['xbox','Xbox','<path d="M8 9c-3 0-4 2-5 5l-1 3c0 4 3 4 5 2l2-2h6l2 2c2 2 5 2 5-2l-1-3c-1-3-2-5-5-5zM6 13h4m-2-2v4m8-3h.1m2 3h.1"/>'],
 ['web','Web','<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>']
];
function sourceAction(mode){
 if(mode==='hubbl'){if(hubblInput)switchHubbl();else hubblGuide();return;}
 if(mode==='xbox'){
   show(mode==='hubbl'?'Hubbl':'Xbox','HDMI input',mode==='hubbl'?'Choose Hubbl’s HDMI input on the LG remote. If you assigned Hubbl to Quick Access 1, hold 1. If Hubbl stays asleep, use its remote to wake it.':'Choose Xbox’s HDMI input on the LG remote. If you assigned Xbox to Quick Access 2, hold 2.',[]);
 } else {
   var api=window.webOSDev;
   if(!window.PalmSystem||!api||!api.APP){stat.textContent='Web opens the LG browser on the TV.';return;}
   api.launch({id:api.APP.BROWSER,params:{},onSuccess:function(){stat.textContent='Opened the LG browser.';},onFailure:function(){stat.textContent='Couldn’t open Web. Try Web Browser from LG Home.';}});
 }
}
function render(next,focus){
 view=next;surface.textContent='';stat.textContent='No ads or sponsored picks here.';
 Array.prototype.forEach.call($('tabs').querySelectorAll('button'),function(b){
  if(b.getAttribute('data-view')===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 var picks=rank(), watched=history(), saved=picks.filter(function(x){return flags[key(x.t.title)]==='saved';});
 if(view==='home'){
   var launcherLabel=el('h2','lane-label','Quick access');
   surface.appendChild(launcherLabel);
   var launchRow=section('launch-row',surface);
   tile(launchRow,'free','quick launch-first','', 'Free TV','Live & catch-up',function(){navigate('free',true);});
   tile(launchRow,'hubbl','quick','','Hubbl',hubblInput?'HDMI '+hubblInput:'Set HDMI input',function(){sourceAction('hubbl');});
   tvApps.forEach(function(a){tile(launchRow,a[0],'quick','',a[1],'Open app',function(){launchTvApp(a);});});
   tile(launchRow,'all-apps','quick','','More','Xbox & Web',function(){navigate('apps',true);});
   surface.appendChild(el('h2','lane-label picks-label','Explore'));
   var upper=section('upper',surface), side=el('div','side'), best=picks[0];
   var f=tile(upper,'featured','featured','For you',best?best.t.title:'What’s next?',best&&best.best?'Because you watched '+best.best:best?'Pick a film or series to try.':'See what you’ve saved.',function(){if(best)details(best);else navigate('saved',true);});
   var orb=el('span','orb');orb.setAttribute('aria-hidden','true');if(!f.querySelector('.card-image'))f.insertBefore(orb,f.firstChild);
   f.appendChild(el('span','puck',best?'Viewing options  ›':'Watchlist  ›'));
   upper.appendChild(side);
   tile(side,'watched','panel','Your history','Watched',watched.length+' '+(watched.length===1?'title':'titles')+' recorded',function(){navigate('history',true);});
   tile(side,'watchlist','panel','For another night','Watchlist',saved.length?saved.length+' saved '+(saved.length===1?'title':'titles'):'Save a title for later',function(){navigate('saved',true);});
   var lower=section('lower',surface);
   var picksForRow=picks.filter(function(x){return x.t.kind==='show';}).slice(0,2);
   if(picksForRow.length<2)picks.slice(1).forEach(function(x){if(picksForRow.length<2&&picksForRow.indexOf(x)<0)picksForRow.push(x);});
   picksForRow.filter(function(x){return x!==best;}).forEach(function(x){tile(lower,'pick-'+x.i,'',kind(x.t),x.t.title,x.best?'Because you watched '+x.best:'',function(){details(x);});});
   tile(lower,'browse','', 'Find something new','Movies & TV shows','Browse the full shortlist',function(){navigate('all',true);});
 } else if(view==='free'){
   var free=section('catalog',surface), freeHead=section('heading',free);
   freeHead.appendChild(el('h2','','Free TV'));
   freeHead.appendChild(el('p','','Live and catch-up over the internet. No aerial needed.'));
   var freeGrid=section('list',free);
   tile(freeGrid,'guide','','Live channels','Hubbl TV Guide','All five broadcasters in one guide',function(){if(hubblInput)switchHubbl();else hubblGuide();});
   freeChannels.forEach(function(c){tile(freeGrid,c[0],'','Via Hubbl',c[1],c[2],function(){hubblGuide(c);});});
 } else if(view==='apps'){
   var apps=section('catalog',surface), appHead=section('heading',apps);
   appHead.appendChild(el('h2','','TV & streaming apps'));
   appHead.appendChild(el('p','','Choose an app to open it directly on your LG.'));
   var appGrid=section('list',apps);
   tile(appGrid,'free','','','Free TV','Live & catch-up',function(){navigate('free',true);});
   tvApps.forEach(function(a){tile(appGrid,a[0],'','',a[1],a[3],function(){launchTvApp(a);});});
   sources.forEach(function(a){tile(appGrid,a[0],'','',a[1],a[0]==='web'?'Open LG browser':'HDMI input',function(){sourceAction(a[0]);});});
 } else {
   var panel=section('catalog',surface), head=section('heading',panel);
   var name={movie:'Movies',show:'TV shows',history:'Watched',saved:'Watchlist',all:'Movies & TV shows'}[view];
   head.appendChild(el('h2','',name));
   var imported=(window.LIVING_ROOM_HISTORY||[]).length;
   head.appendChild(el('p','',view==='history'?(imported?'Imported and manually recorded titles. Not a live feed.':'Titles you’ve marked here. Streaming history isn’t connected.'):view==='saved'?'Titles you’ve saved for another night.':'Picks based on the viewing history available here.'));
   var list=section('list',panel);
   if(view==='history'){
     watched.forEach(function(t,i){tile(list,'h-'+i,'',kind(t)||'Watched',t.title,t.source||'',function(){show(t.title,kind(t)||'Watched','Recorded in: '+(t.source||'Watch history')+(t.date?'\nDate as exported: '+t.date:''),[],null,true);});});
   } else {
     (view==='saved'?saved:picks.filter(function(x){return view==='all'||x.t.kind===view;})).forEach(function(x){
       tile(list,'pick-'+x.i,'',kind(x.t),x.t.title,x.best?'Because you watched '+x.best:'',function(){details(x);});
     });
     if(!list.children.length)head.appendChild(el('p','','Nothing here yet.'));
   }
 }
 if(focus){(surface.querySelector('button')||$('tabs').querySelector('[aria-current]')||$('tabs').querySelector('button')).focus();}
}
function navigate(next,focus){
 var fromDetails=detailOpen;
 if(detailOpen){restore();historyEntry=false;}
 if(next!==view||fromDetails){try{
  if(fromDetails)window.history.replaceState({livingRoomView:next},'');
  else window.history.pushState({livingRoomView:next},'');
 }catch(_){}}
 render(next,focus);
}
Array.prototype.forEach.call($('tabs').querySelectorAll('button'),function(b){if(b.hasAttribute('data-view'))b.onclick=function(){navigate(b.getAttribute('data-view'),true);};});
function move(code){
 var scope=detailOpen?detailScreen:document;
 var buttons=Array.prototype.slice.call(scope.querySelectorAll(detailOpen?'button':'header button,#surface button'));
 var active=document.activeElement;
 if(buttons.indexOf(active)<0){if(buttons[0])buttons[0].focus();return;}
 var r=active.getBoundingClientRect(), ax=(r.left+r.right)/2, ay=(r.top+r.bottom)/2;
 var best=null, score=Infinity;
 buttons.forEach(function(b){
  if(b===active)return;
  var q=b.getBoundingClientRect(), bx=(q.left+q.right)/2, by=(q.top+q.bottom)/2;
  var dx=bx-ax,dy=by-ay,horizontal=code===37||code===39;
  var primary=code===37?-dx:code===39?dx:code===38?-dy:dy;
  var inDirection=code===37?q.right<=r.left+5:code===39?q.left>=r.right-5:code===38?q.bottom<=r.top+5:q.top>=r.bottom-5;
  if(primary<=4||!inDirection)return;
  var overlap=horizontal?Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top):Math.min(q.right,r.right)-Math.max(q.left,r.left);
  var cost=primary+Math.abs(horizontal?dy:dx)*.75+(overlap<=0?1000:0);
  if(cost<score-1.5){score=cost;best=b;}
 });
 if(best)best.focus();
}
document.addEventListener('keydown',function(e){
 var code=e.keyCode||e.which;
 if(code>=37&&code<=40){e.preventDefault();move(code);}
 else if(detailOpen&&(code===461||code===27)){e.preventDefault();close();}
 else if(!detailOpen&&view!=='home'&&(code===461||code===27)){e.preventDefault();if(window.history.state&&window.history.state.livingRoomView)window.history.back();else render('home',true);}
 else if(detailOpen && code===9){
  e.preventDefault();
  var bs=Array.prototype.slice.call(detailScreen.querySelectorAll('button'));
  var at=bs.indexOf(document.activeElement);
  bs[(at+(e.shiftKey?bs.length-1:1))%bs.length].focus();
 }
 else if(code===13 && window.PalmSystem && document.activeElement && document.activeElement.tagName==='BUTTON'){
  e.preventDefault();
  if(!e.repeat)document.activeElement.click();
 }
});
document.addEventListener('webOSRelaunch',function(){
 if(detailOpen){var back=detailScreen.querySelector('button');if(back)back.focus();}
 else if(!document.activeElement.getAttribute('data-focus')){var b=surface.querySelector('button');if(b)b.focus();}
});
render('home',true);
}());
