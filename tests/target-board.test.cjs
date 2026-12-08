const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function makeBoard(data, roster) {
  const source = fs.readFileSync(path.join(__dirname, '../js/adminhub.js'), 'utf8');
  const start = source.indexOf('// Each target belongs to one Guyana calendar day');
  const end = source.indexOf('// Helper function to escape HTML', start);
  assert.ok(start >= 0 && end > start);
  const nodes = Object.fromEntries(['tb-table-body','tb-date','tb-goal-set','tb-hit-low','tb-hit-high','tb-no-goal','ah-sect-targetboard'].map(id => [id, {innerHTML:'', textContent:'', style:{}, classList:{add(){},remove(){},contains(){return false;}}}]));
  const ctx = { document:{getElementById:id=>nodes[id]||null}, console, Intl, Date, setTimeout, clearTimeout,
    escapeHtml: s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
    ahGetActiveRoster: async () => roster,
    rtdbRef: p=>p, rtdbGet: async p=>({val:()=>data[p] ?? null}) };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(source.slice(start,end),ctx);
  return {ctx,nodes};
}

test('today’s targets and live transfers display without a new login', async () => {
  const roster = [{userId:'101',ytelId:'A101',fullName:'Ann Smith',team:'BB'}, {userId:'202',fullName:'Bob Jones',team:'PR'}, {userId:'303',fullName:'Cara',team:'RM'}];
  const data = {'agent_goal_settings/303':{low:10,high:15,active:true}};
  const {ctx,nodes} = makeBoard(data,roster);
  const today = vm.runInContext('getTodayISOGuyana()',ctx);
  data[`agent_goals/101/${today}`] = {low:3,high:5};
  data[`agent_goals/202/${today}`] = {low:4,high:8};
  data['live_dashboard_state'] = {dateISO:today, agents:[{ytelId:'A101',dailyLeads:5},{name:'Bob Jones',dailyLeads:4},{ytelId:'303',dailyLeads:2}]};
  await ctx.loadTargetBoard();
  assert.equal(nodes['tb-goal-set'].textContent,2);
  assert.equal(nodes['tb-no-goal'].textContent,1);
  assert.equal(nodes['tb-hit-high'].textContent,1);
  assert.equal(nodes['tb-hit-low'].textContent,1);
  assert.match(nodes['tb-table-body'].innerHTML,/Ann Smith/);
  assert.match(nodes['tb-table-body'].innerHTML,/>3<\/td>/);
  assert.match(nodes['tb-table-body'].innerHTML,/High Hit!/);
  assert.match(nodes['tb-table-body'].innerHTML,/No Goal/); // prior recurring settings must not count
  await ctx.tbFilterTeam('BB');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes['tb-goal-set'].textContent,1);
  assert.doesNotMatch(nodes['tb-table-body'].innerHTML,/Bob Jones/);
});

test('uses dated legacy goal if necessary and ignores stale report', async () => {
  const data = {};
  const {ctx,nodes} = makeBoard(data,[{userId:'15',fullName:'Agent One',team:'PR'}]);
  const today = vm.runInContext('getTodayISOGuyana()',ctx);
  data[`agent_goals/15/${today}`] = {low:2,high:5,hitHigh:true};
  data.live_dashboard_state = {dateISO:'2000-01-01',pushedAt:new Date().toISOString(),agents:[{ytelId:'15',dailyLeads:12}]};
  await ctx.loadTargetBoard();
  assert.equal(nodes['tb-goal-set'].textContent,1);
  assert.equal(nodes['tb-hit-high'].textContent,0);
  assert.match(nodes['tb-table-body'].innerHTML,/2 to low/);
});

test('surfaces database read failure instead of reporting zero targets', async () => {
  const {ctx,nodes} = makeBoard({},[{userId:'1',fullName:'Agent'}]);
  ctx.rtdbGet = async () => { throw new Error('permission denied'); };
  await ctx.loadTargetBoard();
  assert.match(nodes['tb-table-body'].innerHTML,/Failed to load targets/);
});

test('fragment does not replace the shared target board implementation', () => {
  const html = fs.readFileSync(path.join(__dirname,'../tabs/adminpanel.html'),'utf8');
  assert.doesNotMatch(html,/function\s+loadTargetBoard\s*\(/);
  assert.doesNotMatch(html,/window\.loadTargetBoard\s*=/);
});

test('board refreshes when an agent saves today’s target', async () => {
  const data = {};
  const {ctx,nodes} = makeBoard(data,[{userId:'44',fullName:'Agent Four',team:'BB'}]);
  const today = vm.runInContext('getTodayISOGuyana()',ctx);
  data.live_dashboard_state = {dateISO:today,agents:[]};
  const listeners = {};
  ctx.setInterval = () => 1;
  ctx.rtdbOnValue = (p, cb) => { listeners[p] = cb; return () => {}; };
  await ctx.loadTargetBoard();
  assert.equal(nodes['tb-no-goal'].textContent,1);
  data[`agent_goals/44/${today}`] = {agentId:'44',date:today,low:4,high:9};
  listeners[`agent_goals/44/${today}`]({val:()=>data[`agent_goals/44/${today}`]});
  await new Promise(resolve => setTimeout(resolve,220));
  assert.equal(nodes['tb-goal-set'].textContent,1);
  assert.equal(nodes['tb-no-goal'].textContent,0);
});


test('names are consistently presented without changing stored roster names', async () => {
  const roster = [
    {userId:'1',fullName:'NICHOLA MANGAR',team:'PR'},
    {userId:'2',fullName:'Rishanna Shivrattan',team:'BB'},
    {userId:'3',fullName:"O'MALLEY-ANNE MCDONALD",team:'RM'},
    {userId:'4',fullName:'<SCRIPT>',team:'PR'}
  ];
  const {ctx,nodes} = makeBoard({},roster);
  await ctx.loadTargetBoard();
  const html = nodes['tb-table-body'].innerHTML;
  assert.match(html, /Nichola Mangar/);
  assert.match(html, /Rishanna Shivrattan/);
  assert.match(html, /O'Malley-Anne Mcdonald/);
  assert.match(html, /&lt;Script&gt;/);
  assert.equal(roster[0].fullName, 'NICHOLA MANGAR');
});
