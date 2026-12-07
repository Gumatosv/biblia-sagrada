const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function setup() {
  let now = 100000, updates = 0, reloads = 0;
  const events = {}, workerEvents = {}, documentEvents = {};
  const document = { visibilityState:'visible', addEventListener:(name, fn)=>{documentEvents[name]=fn;} };
  const registration = { active:{}, waiting:null, installing:null, addEventListener(){}, async update(){updates++;} };
  const navigator = { onLine:true, serviceWorker:{ controller:{}, ready:Promise.resolve(registration),
    register:async()=>registration, addEventListener:(name, fn)=>{workerEvents[name]=fn;} } };
  const window = { document, isSecureContext:true, matchMedia:()=>({matches:false}),
    location:{reload:()=>reloads++}, addEventListener:(name, fn)=>{events[name]=fn;} };
  const source = fs.readFileSync(path.join(__dirname,'../src/lib/pwa.js'),'utf8')
    .replace(/^import .*;\r?\n/,'').replace(/export /g,'');
  const api = vm.runInNewContext(source+'\n({initializePwa,checkPwaUpdate,applyPwaUpdate,getState:()=>state})', {
    window,navigator,process:{env:{NODE_ENV:'production'}},Date:{now:()=>now},useSyncExternalStore(){},
  });
  return {api,events,workerEvents,documentEvents,document,registration,
    advance:()=>{now+=61000;},updates:()=>updates,reloads:()=>reloads};
}
const tick = () => new Promise(resolve=>setImmediate(resolve));
test('checks on startup and resume, throttles duplicate events and ignores hidden app', async()=>{
  const runtime=setup(); runtime.api.initializePwa(); await tick();
  assert.equal(runtime.updates(),1);
  runtime.events.focus(); await tick(); assert.equal(runtime.updates(),1);
  runtime.advance(); runtime.events.focus(); await tick(); assert.equal(runtime.updates(),2);
  runtime.advance(); runtime.document.visibilityState='hidden'; runtime.documentEvents.visibilitychange(); await tick(); assert.equal(runtime.updates(),2);
  runtime.document.visibilityState='visible'; runtime.documentEvents.visibilitychange(); await tick(); assert.equal(runtime.updates(),3);
});
test('activates a waiting version on request and reloads after controller change', async()=>{
  const runtime=setup(), messages=[];
  runtime.registration.waiting={postMessage:message=>messages.push(message.type)};
  runtime.api.initializePwa(); await tick(); assert.equal(runtime.api.getState().updateReady,true);
  runtime.api.applyPwaUpdate(); assert.deepEqual(messages,['SKIP_WAITING']);
  runtime.workerEvents.controllerchange(); assert.equal(runtime.reloads(),1);
});
test('a failed update check can be retried without leaving a stuck loading state',async()=>{
  const runtime=setup();runtime.api.initializePwa();await tick();
  runtime.registration.update=async()=>{throw Error('offline');};
  await runtime.api.checkPwaUpdate();assert.equal(runtime.api.getState().updateError,true);assert.equal(runtime.api.getState().checkingUpdate,false);
  runtime.registration.update=async()=>{};await runtime.api.checkPwaUpdate();assert.equal(runtime.api.getState().updateError,false);
});
