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
 var dark=theme==='dark', label=dark?'Dark mode on. Switch to light mode.':'Light mode on. Switch to dark mode.';
 themeButton.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(dark?'<path d="M20.7 14.4A9 9 0 0 1 9.6 3.3 9 9 0 1 0 20.7 14.4z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>')+'</svg>';
 themeButton.setAttribute('aria-label',label);
 themeButton.setAttribute('title',label);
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
var watchedDates={},recencyKey='living-room-recommendation-signals-v2';
try{watchedDates=JSON.parse(localStorage.getItem(recencyKey)||'{}')||{};}catch(_){}
function rememberWatched(title){
 watchedDates[key(title)]=Date.now();
 try{localStorage.setItem(recencyKey,JSON.stringify(watchedDates));}catch(_){}
}
function watchWeight(stamp,now){
 if(!stamp||stamp>now)return 1;
 var age=(now-stamp)/86400000;
 return 1+5*Math.pow(0.5,age/21);
}
function rank(){
 var h=history(),seen={},watched=[],now=Date.now();
 h.forEach(function(t){
  var k=key(t.title);seen[k]=true;
  var match=titles.concat(seed).filter(function(row){return key(row.title)===k;})[0];
  var providerPlay=/^Played on (Netflix|Prime Video|Trakt)$/.test(t.source||'')&&Array.isArray(t.tags);
  var stamp=Number(watchedDates[k])||(providerPlay?Date.parse(t.date+'T00:00:00+11:00'):0);
  if((match||providerPlay)&&stamp>0&&stamp<=now&&now-stamp<=90*86400000){
   watched.push({title:t.title,tags:match?match.tags:t.tags,weight:watchWeight(stamp,now)*(providerPlay ? .72 : 1),providerPlay:providerPlay,source:t.source});
  }
 });
 return titles.map(function(t,i){
  var best=null,high=0,score=0,byTheme={},played=false,source=null;
  watched.forEach(function(w){
   var n=0;
   t.tags.forEach(function(tag){if(w.tags.indexOf(tag)!==-1){byTheme[tag]=Math.max(byTheme[tag]||0,w.weight);n+=w.weight;}});
   if(n>high){high=n;best=w.title;played=w.providerPlay;source=w.source;}
  });
  Object.keys(byTheme).forEach(function(tag){score=Math.max(score,byTheme[tag]);});
  return {t:t,i:i,score:score,best:best,played:played,source:source};
 }).filter(function(x){var k=key(x.t.title);return !seen[k]&&flags[k]!=='hidden';})
 .sort(function(a,b){return b.score-a.score||a.i-b.i;});
}
var starterMix=[];
function homePicks(picks){
 var priority=starterMix,pool=picks.slice(),result=[],groups={},formats={movie:0,show:0};
 function rankGroup(x){var title=key(x.t.title),tag=(x.t.tags||[])[0]||x.t.kind;return /batman|gotham|penguin/.test(title)?'batman':tag;}
 for(var i=0;i<5&&pool.length;i++){
  var best=0,score=-Infinity;
  pool.forEach(function(x,j){
   var tag=rankGroup(x),format=x.t.kind,at=priority.indexOf(key(x.t.title)),bonus=at<0?0:(priority.length-at)*.32;
   var w=x.score+bonus-(groups[tag]||0)*(i<4?7:1.5)-(formats[format]||0)*(i>0?1.35:0);
   if(w>score){score=w;best=j;}
  });
  var x=pool.splice(best,1)[0],g=rankGroup(x);
  result.push(x);groups[g]=(groups[g]||0)+1;formats[x.t.kind]=(formats[x.t.kind]||0)+1;
 }
 return result;
}
var browseQueries={movie:'',show:'',all:''};
function catalogue(kind,query){
 var terms=key(query||'').split(' ').filter(Boolean);
 return titles.map(function(t,i){return {t:t,i:i};}).filter(function(x){
  var t=x.t, text=key(t.title+' '+(t.year||'')+' '+(t.tags||[]).join(' '));
  return (!kind||kind==='all'||kind===t.kind)&&terms.every(function(term){return text.indexOf(term)!==-1;});
 }).sort(function(a,b){return a.t.title.localeCompare(b.t.title);});
}
function renderBrowse(head,list,mode){
 var root=section('browse-tools',head), field=el('input','catalog-search');
 field.type='search';field.placeholder='Search titles';field.maxLength=80;field.setAttribute('aria-label','Search catalogue titles');
 field.value=browseQueries[mode]||'';
 var online=el('button','browse-online','Browse Australian listings');online.type='button';
 var empty=el('p','browse-empty');empty.setAttribute('role','status');
 root.appendChild(field);root.appendChild(online);head.appendChild(empty);
 function refresh(){
  list.textContent='';browseQueries[mode]=field.value;
  var found=catalogue(mode,field.value),featured={};
  list.className='list';
  if(!field.value.trim()){
   var ranked=rank().filter(function(x){return x.score>0&&(mode==='all'||x.t.kind===mode);}).slice(0,2);
   ranked.forEach(function(x){featured[key(x.t.title)]=true;});
   if(ranked.length===2){
    list.className+=' browse-bento';
    found=ranked.concat(found.filter(function(x){return !featured[key(x.t.title)];}));
   }else featured={};
  }
  found.forEach(function(x){
   var t=x.t,k=key(t.title),flag=flags[k],label=flag==='watched'?'Watched':flag==='saved'?'Watchlist':'';
   var card=tile(list,'catalog-'+x.i,'catalog-card',t.year||kind(t),t.title,label,function(){details(x);});
   if(featured[k])card.className+=' browse-priority';
   if(!Object.prototype.hasOwnProperty.call(artByTitle,k))card.className+=' art-tone-'+(x.i%6);
  });
  empty.textContent=found.length?'':field.value.trim()?'No matches on this TV. Try Australian listings.':'Nothing here yet.';
  online.textContent=field.value.trim()?'Search Australian listings':'Browse Australian listings';
 }
 online.onclick=function(){
  var q=field.value.trim(),url='https://www.justwatch.com/au/'+(q?'search?q='+encodeURIComponent(q):mode==='movie'?'movies':mode==='show'?'tv-shows':'');
  openWatch(url);
 };
 field.oninput=refresh;
 field.onkeydown=function(e){
  var code=e.keyCode||e.which;
  if(code===13||code===40){e.preventDefault();e.stopPropagation();(list.querySelector('button')||online).focus();}
  if(code===27||code===461){e.preventDefault();e.stopPropagation();(list.querySelector('button')||online).focus();}
 };
 refresh();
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
 var note=detailOpen?$('watch-note'):stat, settled=false;
 note.textContent='Opening in the LG browser…';
 function success(){settled=true;note.textContent='Opened the LG browser. For playback, use the provider’s app if its website won’t play here.';}
 function failure(){settled=true;note.textContent='Couldn’t open the LG browser. Search this title in the streaming app on your TV or Hubbl.';}
 window.setTimeout(function(){if(!settled)failure();},4500);
 try{api.launch({id:api.APP.BROWSER,params:{target:url},onSuccess:success,onFailure:failure});}
 catch(_){failure();}
}
function watchEntry(title){
 var item=titles.filter(function(row){return key(row.title)===key(title);})[0];
 var rows=item&&typeof item.url==='string'&&/^https:\/\//.test(item.url)?[{name:'Publisher',type:'check',url:item.url}]:[];
 return {rows:rows,guide:'https://www.justwatch.com/au/search?q='+encodeURIComponent(title)};
}
var providerNames={prime:'Prime Video',netflix:'Netflix',max:'HBO Max',maxprime:'HBO Max via Prime Video',disney:'Disney+',foxtel:'Foxtel Now',stan:'Stan',paramount:'Paramount+',apple:'Apple TV+',binge:'BINGE'};
var subscriptions={},subKey='living-room-subscriptions-v1',watchPane=null,providerReturnFocus=null;
try {subscriptions=JSON.parse(localStorage.getItem(subKey)||'{}')||{};}catch(_){}
function subscribed(id){if(Object.prototype.hasOwnProperty.call(subscriptions,id))return subscriptions[id]===true;return (window.LIVING_ROOM_CONFIRMED_SUBS||{})[id]===true;}
function toggleSubscription(id){
 subscriptions[id]=!subscribed(id);
 try {localStorage.setItem(subKey,JSON.stringify(subscriptions));return true;}catch(_){return false;}
}
function accessLabel(row){
 if(row.type==='included')return subscribed(row.id)?'Marked subscribed · Listed as included':'Subscription catalogue';
 if(row.type==='addon')return subscribed(row.id)?'Marked subscribed · Separate add-on':'Separate add-on · Not included with Prime';
 if(row.type==='paid')return 'Rental or purchase';
 if(row.type==='free')return 'Free';
 return 'Availability unconfirmed';
}
function providerRank(row){
 return row.type==='free'||(subscribed(row.id)&&(row.type==='included'||row.type==='addon'))?0:row.type==='paid'?3:row.type==='check'?2:1;
}
function watchButton(panel,label,fn,primary,sub){
 var b=el('button',primary?'watch-primary':'',label);b.type='button';
 if(sub)b.appendChild(el('small','provider-caption',sub));
 b.onclick=fn;panel.appendChild(b);return b;
}
function watchOptions(title){
 return {note:'Choose a service and see whether the title is included or costs extra.',actions:[{label:'Where to watch',primary:true,run:function(){openProviderPane(title);}}]};
}
function openProviderPane(title){
 if(!detailOpen||watchPane)return;
 var dest=$('dialog-actions');
 watchPane={title:title,heading:$('dialog-title').textContent,copy:$('dialog-copy').textContent,meta:$('dialog-meta').textContent,note:$('watch-note').textContent,buttons:Array.prototype.slice.call(dest.children),focus:dest.querySelector('button'),tracked:false,mode:title?'providers':'subscriptions'};
 if(title&&historyEntry)try{
  window.history.pushState({livingRoomDetails:true,livingRoomView:view,livingRoomProviders:true},'');
  watchPane.tracked=true;
 }catch(_){}
 paintProviderPane();
}
function leaveProviderPane(fromHistory){
 if(!watchPane)return;
 var p=watchPane,dest=$('dialog-actions');
 watchPane=null;dest.textContent='';dest.className='details-actions';
 $('dialog-title').textContent=p.heading;$('dialog-copy').textContent=p.copy;$('dialog-meta').textContent=p.meta;$('watch-note').textContent=p.note;
 p.buttons.forEach(function(b){dest.appendChild(b);});
 if(p.focus)p.focus();
 if(p.tracked&&!fromHistory)try{providerReturnFocus=p.focus;window.history.back();}catch(_){providerReturnFocus=null;}
}
function paintProviderPane(){
 var p=watchPane,dest=$('dialog-actions');
 dest.textContent='';dest.className='details-actions provider-options';
 $('dialog-meta').textContent=p.title?p.title+' · Australia':'Living Room';
 if(p.mode==='subscriptions'){
  $('dialog-title').textContent='My subscriptions';
  $('dialog-copy').textContent='Mark the services you pay for. This stays on this TV. Living Room doesn’t check your accounts.';
  $('watch-note').textContent='';
  Object.keys(providerNames).forEach(function(id){
   function label(){return providerNames[id]+(subscribed(id)?' · Subscribed':' · Not selected');}
   var b=watchButton(dest,label(),function(){
    var stored=toggleSubscription(id);b.textContent=label();b.setAttribute('aria-pressed',String(subscribed(id)));
    $('watch-note').textContent=stored?'Saved on this TV.':'Changed for this session; the TV couldn’t save it.';
   });b.setAttribute('aria-pressed',String(subscribed(id)));
  });
  watchButton(dest,'Back',function(){if(p.title){p.mode='providers';paintProviderPane();}else{leaveProviderPane(false);close();}});
 }else{
  var entry=watchEntry(p.title);
  $('dialog-title').textContent='Where to watch';
  $('dialog-copy').textContent=entry.rows.length?'Choose a service. Check the provider’s price or plan before playing.':'No providers confirmed here yet. Check the Australian listings below.';
  $('watch-note').textContent='';
  entry.rows.map(function(row,i){return {row:row,i:i};}).sort(function(a,b){return providerRank(a.row)-providerRank(b.row)||a.i-b.i;}).forEach(function(item,i){
   var row=item.row;
   watchButton(dest,(row.name||providerNames[row.id])+' · '+(row.app&&window.PalmSystem?(row.id==='maxprime'?'Open Prime Video':'Open app'):'Open listing'),function(){
    if(row.app&&window.PalmSystem){
      var name=row.name||providerNames[row.id];
      openProviderApp(row.app,row.target,name,p.title);
    }else{openWatch(row.url||entry.guide);}
   },i===0,accessLabel(row)+(row.detail?' · '+row.detail:''));
  });
  watchButton(dest,'Check current listings',function(){openWatch(entry.guide);},!entry.rows.length);
  watchButton(dest,'My subscriptions',function(){p.mode='subscriptions';paintProviderPane();});
  watchButton(dest,'Back',function(){leaveProviderPane(false);});
 }
 dest.querySelector('button').focus();
}
function openProviderApp(id,target,name,title){
 var api=window.webOSDev,note=$('watch-note'),done=false;
 function fallback(){
  if(done)return;
  done=true;note.textContent='Couldn’t open '+name+' here. Open it from LG Home and search for '+title+'.';
 }
 if(!window.PalmSystem||!api||!api.APP){fallback();return;}
 note.textContent='Opening '+name+'…';
 window.setTimeout(fallback,4500);
 try{api.launch({id:id,params:target?{contentTarget:target}:{},onSuccess:function(){
  if(done)return;done=true;note.textContent='If it opens Home, search for '+title+'.';
 },onFailure:fallback});}catch(_){fallback();}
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
 if(watchPane)leaveProviderPane(true);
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
 if(watchPane){
  if(watchPane.mode==='subscriptions'&&watchPane.title){watchPane.mode='providers';paintProviderPane();return;}
  var fromTitle=watchPane.title;leaveProviderPane(false);if(fromTitle)return;
 }
 restore();
 if(historyEntry){
  historyEntry=false;
  try{window.history.back();}catch(_){}
 }
}
window.addEventListener('popstate',function(e){
 if(e.state&&e.state.livingRoomDetails&&!e.state.livingRoomProviders){
  if(watchPane)leaveProviderPane(true);
  if(providerReturnFocus){var b=providerReturnFocus;providerReturnFocus=null;window.setTimeout(function(){if(detailOpen&&!watchPane&&document.body.contains(b))b.focus();},0);}
  return;
 }
 if(!e.state||!e.state.livingRoomDetails){
  historyEntry=false;
  restore();
  var next=e.state&&e.state.livingRoomView||'home';
  if(next!==view)render(next,true);
 }
});
function details(x){
 var t=x.t,k=key(t.title), current=flags[k]||'';
 var newFlag=function(value,msg){return function(){flags[k]=value;if(value==='watched')rememberWatched(t.title);var ok=save();close();stat.textContent=ok?msg:'Updated for this session only.';};};
 show(t.title,kind(t),t.copy+(x.best?(x.played?'\n\nSimilar to '+x.best+' ('+x.source.toLowerCase()+').':'\n\nSimilar to '+x.best+', which you marked watched.'):''),[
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
 ['ten','10 Play','10 channels and catch-up']
];
var hubblInput=null;
try{var savedInput=localStorage.getItem('living-room-hubbl-hdmi');if(/^[1-4]$/.test(savedInput||''))hubblInput=savedInput;}catch(_){}
function switchHubbl(broadcaster){
 var api=window.webOSDev;
 if(!hubblInput)return;
 if(!window.PalmSystem||!api||!api.APP){(detailOpen?$('watch-note'):stat).textContent='HDMI '+hubblInput+' selected. Switching inputs works on the LG TV.';return;}
 var currentNote=detailOpen?$('watch-note'):stat, completed=false;
 currentNote.textContent='Switching to Hubbl on HDMI '+hubblInput+'…';
 function fail(){if(completed)return;completed=true;currentNote.textContent='Use Inputs on your LG remote and choose the HDMI for Hubbl.';}
 window.setTimeout(fail,4000);
 try{api.launch({id:'com.webos.app.hdmi'+hubblInput,params:{},onSuccess:function(){completed=true;currentNote.textContent=broadcaster?'On Hubbl, press Home and choose '+broadcaster+' under Apps & Inputs.':'On Hubbl, open TV Guide for live TV, or Apps & Inputs for catch-up.';},onFailure:fail});}
 catch(_){fail();}
}
function rememberInput(n){hubblInput=n;try{localStorage.setItem('living-room-hubbl-hdmi',n);}catch(_){}}
function configureHubbl(broadcaster){
 if(detailOpen){restore();}
 show('Hubbl input','One-time setup','Which HDMI port is the Hubbl box plugged into? Check the label on the back of the TV or open Inputs on the LG remote. Pick only the matching port.', ['1','2','3','4'].map(function(n){
  return {label:'Save HDMI '+n,run:function(){rememberInput(n);restore();hubblGuide(broadcaster?[null,broadcaster]:null);}};
 }));
}
function hubblGuide(broadcaster){
 var name=broadcaster?broadcaster[1]:'Hubbl TV Guide';
 var body=broadcaster
  ?'Switching to Hubbl may show the last app you used. To open '+name+', press Home on the Hubbl remote, then choose '+name+' under Apps & Inputs.'
  :'Switch to Hubbl, then open TV Guide for live channels. No aerial needed.';
 var actions=[{label:hubblInput?'Switch to HDMI '+hubblInput+' (Hubbl)':'Set Hubbl HDMI',run:function(){if(hubblInput)switchHubbl(broadcaster?name:null);else configureHubbl(broadcaster?name:null);}}];
 if(hubblInput)actions.push({label:'Change HDMI',run:function(){configureHubbl(broadcaster?name:null);}});
 show(name,'Free TV',body,actions,null,false);
}
function openNine(){
 var api=window.webOSDev;
 if(!window.PalmSystem||!api||!api.APP){nineSetup();return;}
 var done=false;
 function fallback(){if(done)return;done=true;nineSetup();}
 stat.textContent='Opening 9Now on the LG…';
 window.setTimeout(fallback,4500);
 try{api.launch({id:'com.accedo.mi9.prod',params:{},onSuccess:function(){done=true;stat.textContent='Opened 9Now on the LG.';},onFailure:fallback});}
 catch(_){fallback();}
}
function nineSetup(){
 show('9Now','On your LG TV','Install the official 9Now app once to use it without Hubbl. In the LG Content Store, select Search, type 9Now, then choose Install or Launch. Living Room won’t switch HDMI for this tile.',[
  {label:'Open LG Content Store',primary:true,run:function(){
    openProviderApp('com.webos.app.discovery',null,'LG Content Store','9Now');
  }}
 ],null,false);
}
var sources=[
 ['hubbl','Hubbl','<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 22h8m-4-4v4"/>'],
 ['xbox','Xbox','<path d="M8 9c-3 0-4 2-5 5l-1 3c0 4 3 4 5 2l2-2h6l2 2c2 2 5 2 5-2l-1-3c-1-3-2-5-5-5zM6 13h4m-2-2v4m8-3h.1m2 3h.1"/>'],
 ['web','Web','<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>']
];
function sourceAction(mode){
 if(mode==='hubbl'){hubblGuide();return;}
 if(mode==='xbox'){
   show(mode==='hubbl'?'Hubbl':'Xbox','HDMI input',mode==='hubbl'?'Choose Hubbl’s HDMI input on the LG remote. If you assigned Hubbl to Quick Access 1, hold 1. If Hubbl stays asleep, use its remote to wake it.':'Choose Xbox’s HDMI input on the LG remote. If you assigned Xbox to Quick Access 2, hold 2.',[]);
 } else {
   var api=window.webOSDev;
   if(!window.PalmSystem||!api||!api.APP){stat.textContent='Web opens the LG browser on the TV.';return;}
   api.launch({id:api.APP.BROWSER,params:{},onSuccess:function(){stat.textContent='Opened the LG browser.';},onFailure:function(){stat.textContent='Couldn’t open Web. Try Web Browser from LG Home.';}});
 }
}
var shortcutIcons={
 free:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 22h8m-4-3v3M8 2l4 4 4-4"/>',
 hubbl:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h10m-10 4h10"/>',
 prime:'<path d="M8 5v14l11-7zM4 21h16"/>',
 netflix:'<path d="M7 20V4l10 16V4"/>',
 youtube:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9v6l5-3z"/>',
 'all-apps':'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
};
var homeMarks={};
function homeShortcut(row,id,title,run){
 var b=el('button','tile glass shortcut shortcut-'+id);b.type='button';b.setAttribute('data-focus',id);
 var icon=el('span','shortcut-symbol');icon.setAttribute('aria-hidden','true');
 if(Object.prototype.hasOwnProperty.call(homeMarks,id)){
  icon.className+=' shortcut-logo';
  icon.style.backgroundImage='url('+homeMarks[id]+')';
 }else{
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+shortcutIcons[id]+'</svg>';
 }
 b.appendChild(icon);b.appendChild(el('span','shortcut-label',title));
 if(subscribed(id))b.appendChild(el('span','subscription-badge','Subscribed'));
 b.onclick=function(){b.focus();run();};row.appendChild(b);return b;
}
function render(next,focus){
 view=next;surface.textContent='';stat.textContent='';
 Array.prototype.forEach.call($('tabs').querySelectorAll('button'),function(b){
  if(b.getAttribute('data-view')===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 var picks=rank(), watched=history(), saved=catalogue('all','').filter(function(x){return flags[key(x.t.title)]==='saved';});
 if(view==='home'){
   var suggestions=homePicks(picks), upper=section('upper visual-hero visual-bento',surface), best=suggestions[0];
   var f=tile(upper,'featured','featured',best?kind(best.t):'',best?best.t.title:'What’s next?','',function(){if(best){details(best);}else navigate('saved',true);});
   f.appendChild(el('span','puck',best?'View title  ›':'Watchlist  ›'));
   var featuredPicks=suggestions.slice(1,5);
   if(featuredPicks.length){
    var companions=section('visual-support',upper);
    featuredPicks.slice(0,2).forEach(function(x){tile(companions,'pick-'+x.i,'panel bento-side',kind(x.t),x.t.title,'',function(){details(x);});});
    upper.className+=' has-companions';
   }
   if(featuredPicks.length>2){
    var shelf=section('lower bento-shelf',surface);
    featuredPicks.slice(2).forEach(function(x){tile(shelf,'pick-'+x.i,'bento-more',kind(x.t),x.t.title,'',function(){details(x);});});
   }
 } else if(view==='free'){
   var free=section('catalog',surface), freeHead=section('heading',free);
   freeHead.appendChild(el('h2','','Free TV'));
   freeHead.appendChild(el('p','','Live and catch-up over the internet. No aerial needed.'));
   var freeGrid=section('list',free);
   tile(freeGrid,'guide','','Live channels','Hubbl TV Guide','How to find live channels',function(){hubblGuide();});
   freeChannels.forEach(function(c){var nativeNine=c[0]==='nine';tile(freeGrid,c[0],'',nativeNine?'LG TV':'Via Hubbl',c[1],nativeNine?'Open the 9Now app':'How to open on Hubbl',function(){if(nativeNine)openNine();else hubblGuide(c);});});
 } else if(view==='apps'){
   var apps=section('catalog',surface), appHead=section('heading',apps);
   appHead.appendChild(el('h2','','TV & streaming apps'));
   var launchRow=section('launch-row visual-launch',apps);
   homeShortcut(launchRow,'hubbl','Hubbl',function(){sourceAction('hubbl');});
   tvApps.forEach(function(a){homeShortcut(launchRow,a[0],a[1],function(){launchTvApp(a);});});
   var appGrid=section('list',apps);
   tile(appGrid,'subscriptions','','','My subscriptions','Mark the services you have',function(){show('My subscriptions','Living Room','',[],null,false);openProviderPane(null);});
   sources.filter(function(a){return a[0]!=='hubbl';}).forEach(function(a){tile(appGrid,a[0],'','',a[1],a[0]==='web'?'Open LG browser':'HDMI input',function(){sourceAction(a[0]);});});
 } else {
   var panel=section('catalog',surface), head=section('heading',panel);
   var name={movie:'Movies',show:'TV shows',history:'Watched',saved:'Watchlist',all:'Movies & TV shows'}[view];
   head.appendChild(el('h2','',name));
   var imported=(window.LIVING_ROOM_HISTORY||[]).length;
   head.appendChild(el('p','',view==='history'?(imported?'Imported and manually recorded titles. Not a live feed.':'Titles you’ve marked here. Streaming history isn’t connected.'):view==='saved'?'Titles you’ve saved for another night.':'Browse the TV catalogue, or look up more Australian titles.'));
   var list=section('list',panel);
   if(view==='history'){
     watched.forEach(function(t,i){tile(list,'h-'+i,'',kind(t)||'Watched',t.title,t.source||'',function(){show(t.title,kind(t)||'Watched','Recorded in: '+(t.source||'Watch history')+(t.date?'\nDate as exported: '+t.date:''),[],null,true);});});
   } else if(view==='saved'){
     saved.forEach(function(x){
       tile(list,'pick-'+x.i,'',kind(x.t),x.t.title,'',function(){details(x);});
     });
     if(!list.children.length)head.appendChild(el('p','','Nothing here yet.'));
   } else {
     renderBrowse(head,list,view);
   }
 }
 if(focus){(view==='home'?$('tabs').querySelector('[aria-current]'):(surface.querySelector('.launch-row button')||surface.querySelector('.list .tile')||surface.querySelector('button')||$('tabs').querySelector('[aria-current]'))).focus();}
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
 var buttons=Array.prototype.slice.call(document.querySelectorAll(detailOpen?'#tabs button,#details button':'#tabs button,#surface button,#surface input'));
 buttons=buttons.filter(function(b){var r=b.getBoundingClientRect();return !b.disabled&&r.width>0&&r.height>0;});
 var active=document.activeElement;
 if(!detailOpen&&view==='home'&&code===40&&(active.classList.contains('bento-more')||(!surface.querySelector('.bento-shelf')&&active.classList.contains('featured')))){$('tabs').querySelector('[aria-current]').focus();return;}
 if(!detailOpen&&view==='home'&&code===38&&$('tabs').contains(active)){var feature=surface.querySelector('.featured');if(feature){feature.focus();return;}}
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
var lastOkAt=0;
function goLivingHome(){
 if(watchPane)leaveProviderPane(true);
 restore();historyEntry=false;providerReturnFocus=null;
 try{window.history.replaceState({livingRoomView:'home'},'');}catch(_){}
 render('home',true);
}
document.addEventListener('keydown',function(e){
 var code=e.keyCode||e.which;
 if(code>=37&&code<=40){e.preventDefault();move(code);}
 else if(detailOpen&&(code===461||code===27)){e.preventDefault();close();}
 else if(!detailOpen&&(code===461||code===27)){e.preventDefault();if(view!=='home')goLivingHome();else stat.textContent='You’re on Living Room Home. To leave, press the LG Home button.';}
 else if(detailOpen && code===9){
  e.preventDefault();
  var bs=Array.prototype.slice.call(detailScreen.querySelectorAll('button'));
  var at=bs.indexOf(document.activeElement);
  bs[(at+(e.shiftKey?bs.length-1:1))%bs.length].focus();
 }
 else if(code===13 && window.PalmSystem && document.activeElement && document.activeElement.tagName==='BUTTON'){
  e.preventDefault();
  var t=Date.now();
  if(!e.repeat&&t-lastOkAt>320){lastOkAt=t;document.activeElement.click();}
 }
});
document.addEventListener('webOSRelaunch',function(){
 if(detailOpen){var back=detailScreen.querySelector('button');if(back)back.focus();}
 else if(!document.activeElement.getAttribute('data-focus')){var b=surface.querySelector('button');if(b)b.focus();}
});
render('home',true);
}());
