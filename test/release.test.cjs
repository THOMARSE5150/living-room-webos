const {test}=require('node:test'), fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
const src=fs.readFileSync('app/dock.js','utf8');
test('public starter history is empty, catalogue is usable',()=>{
 const ctx={window:{}};vm.createContext(ctx);
 for(const f of ['watchdata.js','catalog.js'])vm.runInContext(fs.readFileSync('app/'+f,'utf8'),ctx);
 assert.equal(ctx.window.LIVING_ROOM_HISTORY.length,0);
 assert.ok(ctx.window.LIVING_ROOM_CATALOG.length>0);
 for(const title of ctx.window.LIVING_ROOM_CATALOG)assert.match(title.url,/^https:\/\//);
});
test('Australian broadcasters and intentional HDMI mapping are present',()=>{
 for(const n of ['ABC iview','SBS On Demand','7plus','9Now','10'])assert.ok(src.includes(n));
 assert.match(src,/com\.webos\.app\.hdmi/);
 assert.doesNotMatch(src,/192\.168\.|From our chat|\.command|amzn1\.dv\.gti/);
});
test('every broadcaster names its own Hubbl step and makes only an HDMI request',()=>{
 const calls=[], note={}, dialogs=[];
 const ctx={localStorage:{getItem:()=>null,setItem(){}},window:{PalmSystem:{},setTimeout(){},webOSDev:{APP:{},launch(opts){calls.push(opts.id);opts.onSuccess();}}},stat:{}, detailOpen:true,$:()=>note,restore(){},show(...args){dialogs.push(args);}};
 vm.createContext(ctx);
 vm.runInContext(src.slice(src.indexOf('var freeChannels='),src.indexOf('var sources=')),ctx);
 const names=['ABC iview','SBS On Demand','7plus','9Now','10 Play'];
 assert.deepEqual(Array.from(ctx.freeChannels,x=>x[1]),names);
 ctx.freeChannels.forEach((entry,i)=>{
  ctx.hubblGuide(entry);
  const [title,,copy,actions]=dialogs.pop();
  assert.equal(title,names[i]);
  assert.equal(actions.some(x=>x.primary),false);
  assert.ok(copy.includes('choose '+names[i]+' under Apps & Inputs'));
  if(i===0){
   assert.equal(actions[0].label,'Set Hubbl HDMI');
   actions[0].run();
   dialogs.pop()[3].find(x=>x.label==='Save HDMI 3').run();
   assert.deepEqual(calls,[]);
   dialogs.pop()[3][0].run();
  } else {
   assert.equal(actions[0].label,'Switch to HDMI 3 (Hubbl)');
   actions[0].run();
  }
  assert.equal(note.textContent,'On Hubbl, press Home and choose '+names[i]+' under Apps & Inputs.');
 });
 assert.deepEqual(calls,Array(5).fill('com.webos.app.hdmi3'));
});
test('subscription state never turns a purchase into an included title',()=>{
 const saved={};
 const ctx={localStorage:{getItem:k=>saved[k],setItem:(k,v)=>{saved[k]=v;}}};
 const code=src.slice(src.indexOf('var providerNames='),src.indexOf('function watchButton'));
 vm.createContext(ctx);vm.runInContext(code,ctx);
 assert.equal(ctx.subscribed('prime'),false);
 assert.equal(ctx.toggleSubscription('prime'),true);
 assert.equal(ctx.accessLabel({id:'prime',type:'paid'}),'Rental or purchase');
 assert.equal(ctx.accessLabel({id:'prime',type:'check'}),'Availability unconfirmed');
 assert.match(ctx.accessLabel({id:'maxprime',type:'addon'}),/Not included with Prime/);
 assert.equal(ctx.providerRank({id:'prime',type:'included'}),0);
 assert.equal(ctx.providerRank({id:'prime',type:'paid'}),3);
 vm.runInContext(code,ctx);
 assert.equal(ctx.subscribed('prime'),true);
 assert.equal(ctx.subscribed('maxprime'),false);
});
test('the 9Now tile opens LG setup, never a Hubbl HDMI switch',()=>{
 let options, call;
 const ctx={show(title,meta,copy,opts){assert.equal(title,'9Now');options=opts;},openProviderApp(...args){call=args;}};
 vm.createContext(ctx);
 vm.runInContext(src.slice(src.indexOf('function nineSetup('),src.indexOf('var sources=')),ctx);
 ctx.nineSetup();options[0].run();
 assert.deepEqual(call,['com.webos.app.discovery',null,'LG Content Store','9Now']);
 assert.match(src,/if\(nativeNine\)openNine\(\);else hubblGuide/);
 assert.match(src,/id:'com\.accedo\.mi9\.prod'/);
});
test('catalogue shows watched and hidden titles independently of recommendations',()=>{
 const ctx={titles:[{title:'Watchmen',kind:'show',year:'2019',tags:['crime']},{title:'Beta',kind:'movie',tags:[]},{title:'Alpha',kind:'movie',tags:[]}],flags:{watchmen:'watched',beta:'hidden'},key:x=>x.toLowerCase()};
 vm.createContext(ctx);
 vm.runInContext(src.slice(src.indexOf('var browseQueries='),src.indexOf('function renderBrowse(')),ctx);
 assert.deepEqual(Array.from(ctx.catalogue('movie',''),x=>x.t.title),['Alpha','Beta']);
 assert.deepEqual(Array.from(ctx.catalogue('show','watch 2019'),x=>x.t.title),['Watchmen']);
 assert.equal(ctx.catalogue('movie','watch').length,0);
});
test('Bento ranks similar titles from recent viewing, not saved titles',()=>{
 const now=Date.now(),key=x=>x.toLowerCase();
 const titles=['Recent','Older','Saved','Related to recent','Related to older','Related to saved'].map((title,i)=>({title,tags:[['space','crime','comedy'][i%3]]}));
 const ctx={localStorage:{getItem:()=>null},history:()=>[{title:'Recent',date:new Date(now-86400000).toISOString()},{title:'Older',date:new Date(now-180*86400000).toISOString()}],titles,seed:[],flags:{saved:'saved'},key};
 vm.createContext(ctx);
 vm.runInContext(src.slice(src.indexOf('var watchedDates='),src.indexOf('var browseQueries=')),ctx);
 const result=Array.from(ctx.rank(),x=>[x.t.title,x.score]);
 assert.equal(result[0][0],'Related to recent');
 assert.equal(result[1][0],'Related to older');
 assert.equal(result.find(x=>x[0]==='Related to saved')[1],0);
});
