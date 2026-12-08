const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup() {
  let now = '2026-12-08T16:00:00Z';
  const NativeDate = Date;
  class FakeDate extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return +new NativeDate(now); } }
  const backing = {'agent_goal_settings/123':{low:3,high:7,active:true}, 'agent_goals/123/2026-12-08':{agentId:'123',date:'2026-12-08',low:3,high:7}};
  const writes = [], watched = [];
  function storage(initial={}) { const values={...initial}; return {getItem:k=>values[k]??null,setItem:(k,v)=>{values[k]=String(v);},removeItem:k=>{delete values[k];}}; }
  const context = { Date:FakeDate, Intl, console, Promise,
    sessionStorage:storage({bizUserRole:'agent',agentLoggedIn:'1',currentAgentProfile:JSON.stringify({ytelId:'123',name:'Agent'})}),
    localStorage:storage(), document:{readyState:'loading',addEventListener(){},getElementById(){return null;}},
    setTimeout(){return 1},clearTimeout(){},setInterval(){return 1},clearInterval(){},
    rtdbRef:p=>p, rtdbGet:async p=>({val:()=>backing[p]??null}), rtdbSet:async (p,v)=>{writes.push([p,v]);backing[p]=v;},
    rtdbOnValue:(p,cb)=>{watched.push(p);cb({val:()=>backing[p]??null});return ()=>{};}
  };
  context.window = context;
  vm.createContext(context);
  const src=fs.readFileSync(path.join(__dirname,'../js/goals.js'),'utf8').replace('    window.initGoalSystem = initGoalSystem;', '    window.__test = { STATE, ensureStateFromSession, connectGoalRecord, readCachedGoals };\n    window.initGoalSystem = initGoalSystem;');
  vm.runInContext(src,context);
  return {context, backing, writes, watched, setDay:v=>{now=v;}};
}

test('an existing goal is shown today, but not copied into tomorrow on login', async () => {
  const {context,writes,watched,setDay} = setup();
  context.__test.connectGoalRecord();
  assert.equal(context.__test.STATE.goals.low,3);
  assert.equal(watched.at(-1),'agent_goals/123/2026-12-08');
  setDay('2026-12-09T16:00:00Z');
  context.__test.connectGoalRecord();
  assert.equal(watched.at(-1),'agent_goals/123/2026-12-09');
  assert.equal(context.__test.STATE.goals,null);
  assert.equal(writes.length,0);
});

test('admin edits and lookup use only the current dated record', async () => {
  const {context,writes,setDay} = setup();
  assert.equal((await context.adminGetAgentGoals('123')).low,3);
  setDay('2026-12-09T16:00:00Z');
  assert.equal(await context.adminGetAgentGoals('123'),null);
  const result=await context.adminSetAgentGoals('123',5,9);
  assert.equal(result.success,true);
  assert.equal(writes.length,1);
  assert.equal(writes[0][0],'agent_goals/123/2026-12-09');
  assert.equal((await context.adminGetAgentGoals('123')).low,5);
});
