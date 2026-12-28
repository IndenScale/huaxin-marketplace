import test from 'node:test';
import assert from 'node:assert/strict';
import {domains} from '../scripts/domain-catalog.mjs';
import {domainInput} from './domain-inputs.mjs';
import {run as drawing} from '../plugins/drawing-register/skills/check-drawing-register/scripts/run.mjs';
import {run as bid} from '../plugins/bid-evidence/skills/check-bid-evidence/scripts/run.mjs';
import {run as cost} from '../plugins/feasibility-investment/skills/check-feasibility-investment/scripts/run.mjs';

const engines={G8:drawing,G9:bid,G10:cost};
function revise(input,row,fields,line){
  Object.assign(row,fields);
  input.sources.find(s=>s.id===row.evidence.sourceId).text=line;
  Object.assign(row.evidence,{start:0,quote:line});
}
function expect(group,update,rule,status='差异'){
  const i=domainInput(group);
  update(i);
  const result=engines[group](i);
  assert(result.checks.some(c=>c.rule===rule&&c.status===status),JSON.stringify(result.diagnostics));
  assert(result.diagnostics.some(d=>d.rule===rule&&d.action&&d.location));
  return result;
}
for(const d of domains){
  test(d.group+' 每条规则都执行并携带原文位置',()=>{
    const r=engines[d.group](domainInput(d.group));
    assert.deepEqual(r.diagnostics,[]);
    assert.equal(r.professionalApproval,false);
    assert.deepEqual(new Set(r.checks.map(c=>c.rule)),new Set(d.rules.map(([id])=>id)));
    assert(r.checks.every(c=>c.refs.length&&c.refs.every(ref=>ref.locator&&ref.version)));
  });
  test(d.group+' 拒绝偏移错位的原文',()=>{
    const i=domainInput(d.group); i.sources[0].text=' '+i.sources[0].text;
    assert.throws(()=>engines[d.group](i),/引文/);
  });
}

test('DWG-01 双向清点并暂停歧义配对',()=>{
  expect('G8',i=>i.sheets.pop(),'DWG-01');
  expect('G8',i=>i.register.pop(),'DWG-01');
  const r=expect('G8',i=>i.sheets.push(i.sheets[1]),'DWG-01');
  assert(!r.checks.some(c=>c.rule==='DWG-02'&&c.location==='A2'));
});
test('DWG-02、03、04 图名、版次、跨页引用分别保留',()=>{
  expect('G8',i=>revise(i,i.register[0],{title:'乙'},'A1 乙 R1'),'DWG-02');
  expect('G8',i=>revise(i,i.register[0],{revision:'R2'},'A1 甲 R2'),'DWG-03');
  expect('G8',i=>i.sheets[0].revision=null,'DWG-03','待核');
  expect('G8',i=>i.sheets.pop(),'DWG-04');
  const partial=expect('G8',i=>{i.sheets.pop();i.closed=false;},'DWG-04','待核');
  assert.equal(partial.issues,0);
  expect('G8',i=>i.sheets[0].links=null,'DWG-04','待核');
});
test('DWG-05 漏段、缺值和错误归属',()=>{
  expect('G8',i=>i.chains[0].parts=['10','10'],'DWG-05');
  expect('G8',i=>i.chains[0].overall=null,'DWG-05','待核');
  expect('G8',i=>i.chains[0].sheet='A2','DWG-05','待核');
});
test('BID-01、02、03 缺件、越界与错配不互相掩盖',()=>{
  expect('G9',i=>i.proofs=[],'BID-01');
  for(const key of [{from:0},{from:3,to:2},{to:5}])expect('G9',i=>Object.assign(i.proofs[0],key),'BID-02');
  expect('G9',i=>i.sources[2].pages=null,'BID-02','待核');
  expect('G9',i=>revise(i,i.proofs[0],{order:'N2'},'甲 N2'),'BID-03');
  expect('G9',i=>i.proofs[0].order=null,'BID-03','待核');
});
test('BID-04 多份证明与重复列报分开核对',()=>{
  expect('G9',i=>i.entries.push({...i.entries[0],id:'A2'}),'BID-04');
  const i=domainInput('G9');i.proofs.push(i.proofs[0]);
  assert.equal(bid(i).issues,0);
});
test('BID-05 有效期含首尾，未见原件或证据歧义待核',()=>{
  expect('G9',i=>revise(i,i.certificates[0],{validTo:'2025-12-31'},'乙 2025-01-01 2025-12-31'),'BID-05');
  expect('G9',i=>i.certificates=[],'BID-05','待核');
  expect('G9',i=>i.certificates.push(i.certificates[0]),'BID-05','待核');
  const i=domainInput('G9');
  revise(i,i.requirement,{asOf:'2026-02-29'},'甲 乙 2026-02-29');
  assert.throws(()=>bid(i),/日期/);
});
test('FEA-01 不同项目或税基停止下游计算，单位、编号和金额不接受子串',()=>{
  const r=expect('G10',i=>revise(i,i.budget,{tax:'含税'},'P1 含税 甲 0.004 万元'),'FEA-01');
  assert.equal(r.yuan.balance,null);assert.equal(r.yuan.total,'32.10');
  assert.equal(expect('G10',i=>revise(i,i.work[0],{project:'P2'},'P2 N1 4 2.5'),'FEA-01').yuan.total,null);
  for(const patch of [{tax:'含税'},{unit:'元'},{project:'P'},{value:'0'}]){
    const i=domainInput('G10');Object.assign(i.budget,patch);
    assert.throws(()=>cost(i),/完整字段/);
  }
});
test('FEA-02 申报不参与计价，核定量未决或合计不符时暂停',()=>{
  assert.equal(expect('G10',i=>i.work[0].approved=null,'FEA-02','待核').yuan.development,null);
  assert.equal(expect('G10',i=>revise(i,i.approvedTotal,{value:'4'},'P1 4'),'FEA-02').yuan.development,null);
  const i=domainInput('G10');i.work.push(i.work[0]);assert.throws(()=>cost(i),/重复/);
});
test('FEA-03 分以下尾差不舍入，联动同错仍逐项检出',()=>{
  assert.equal(expect('G10',i=>revise(i,i.rate,{value:'12.01'},'P1 不含税 甲 12.01 元'),'FEA-03','待核').yuan.total,null);
  const r=expect('G10',i=>revise(i,i.report,{development:'31',total:'33',balance:'7'},'P1 不含税 甲 31 33 7 元'),'FEA-03');
  assert.deepEqual(r.diagnostics.map(d=>d.rule),['FEA-03','FEA-04','FEA-05']);
});
test('FEA-04 明确零值保留，缺项、重复、清单外不得合计',()=>{
  assert.deepEqual(cost(domainInput('G10')).yuan,{development:'30.10',total:'32.10',balance:'7.90'});
  for(const mutate of [i=>i.fees.pop(),i=>i.fees[1].value=null]){
    const r=expect('G10',mutate,'FEA-04','待核');assert.equal(r.yuan.balance,null);
  }
  for(const mutate of [i=>i.fees.push(i.fees[0]),i=>i.basis.feeNames.pop()]){
    assert.equal(expect('G10',mutate,'FEA-04').yuan.total,null);
  }
});
test('FEA-05 余额方向和超预算分别提示，预算缺失不反推',()=>{
  const r=expect('G10',i=>revise(i,i.budget,{value:'0.003'},'P1 不含税 甲 0.003 万元'),'FEA-05');
  assert.equal(r.yuan.balance,'-2.10');
  assert(r.diagnostics.some(d=>d.location==='超预算风险'));
  assert.equal(expect('G10',i=>i.budget=null,'FEA-05','待核').yuan.balance,null);
});
