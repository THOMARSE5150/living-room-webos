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
