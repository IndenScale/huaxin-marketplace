import {readFileSync} from 'node:fs';
import {context, diagnostic, evidence, finish, list, requireValue as need, text} from './common.mjs';

const catalog = JSON.parse(readFileSync(new URL('../assets/rules.json',import.meta.url),'utf8'));

export function label(v, loc) {
  need(text(v) && v.trim()===v && v.length<=256 && !/[\r\n]/.test(v),loc,'请输入无首尾空白的单行字段');
  return v;
}
export function names(values,loc,allowEmpty=false) {
  list(values,loc,{empty:allowEmpty}).forEach(v=>label(v,loc));
  need(new Set(values).size===values.length,loc,'清单有重项，请先确认适用范围');
  return values;
}
export function decimal(v,places,loc,signed=false) {
  if(v===null)return null;
  need(typeof v==='string' && /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v) && (signed||v[0]!=='-'),loc,'需要十进制原值字符串，未决填 null');
  const [whole,frac='']=v.replace(/^-/,'').split('.');
  need(frac.length<=places,loc,'精度超出本次范围，禁止自行舍入');
  return (v[0]==='-'?-1n:1n)*BigInt(whole+frac.padEnd(places,'0'));
}
export function display(n,p=2) {
  if(n===null)return '待核';
  const s=(n<0n?-n:n).toString().padStart(p+1,'0');
  return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
}

// 逐字校验坐标，再防止用较长的编号或金额中间的一段为短值作证。
function contains(ref,source,value){
  const numeric=/^-?\d+(\.\d+)?$/.test(value);
  for(let i=ref.quote.indexOf(value);i>=0;i=ref.quote.indexOf(value,i+1)){
    const a=ref.start+i,b=a+value.length;
    const left=source.slice(Math.max(0,a-3),a),right=source.slice(b,b+4);
    if(numeric && (/[0-9.+−-]$|\d,$/.test(left)||/^\d|^[.,]\d/.test(right)))continue;
    if(/^[a-z0-9]/i.test(value) && /[a-z0-9_-]$/i.test(left))continue;
    if(/[a-z0-9]$/i.test(value) && /^[a-z0-9_-]/i.test(right))continue;
    if(value==='含税' && left.endsWith('不'))continue;
    if(value==='元' && left.endsWith('万'))continue;
    return true;
  }
  return false;
}
export function review(input) {
  const ctx=context(input,catalog.group,catalog.title),checks=[];
  function cite(row,loc,...values) {
    need(row && typeof row==='object'&&!Array.isArray(row),loc,'缺少记录');
    const raw=Array.isArray(row.evidence)?row.evidence:[row.evidence];
    need(raw.length>0&&raw.length<=64,loc,'每行需要 1 至 64 处原文');
    const refs=raw.map((r,i)=>evidence(ctx,r,loc+'.evidence['+i+']'));
    for(const v of values)if(v!==null){
      label(v,loc);
      need(refs.some(r=>contains(r,ctx.sourcesById.get(r.sourceId).text,v)),loc,'原文未能定位完整字段 '+v);
    }
    return refs;
  }
  function check(rule,location,ok,detail,refs=[]) {
    const spec=catalog.rules.find(r=>r.id===rule);
    need(spec && [true,false,null].includes(ok),rule,'核对项目或判断无效');
    const status=ok===null?'待核':ok?'一致':'差异';
    const record={rule,item:spec.title,location,status,detail,refs};
    checks.push(record);
    if(!ok)ctx.diagnostics.push(diagnostic(rule,location,detail,spec.decision,ok===false?'error':'warning'));
  }
  function result(extra={}) {
    const gaps=checks.filter(r=>r.status==='待核').length;
    const issues=checks.filter(r=>r.status==='差异').length;
    const unused=catalog.rules.filter(s=>!checks.some(c=>c.rule===s.id)).map(s=>s.title);
    ctx.tables.push({title:'逐项核对',columns:['编号','检查项','对象','结果','依据与计算','原文位置'],
      rows:checks.map(c=>[c.rule,c.item,c.location,c.status,c.detail,
        [...new Set(c.refs.map(r=>r.sourceId+' @ '+r.version+' · '+r.locator))].join(' / ')])});
    const summary='本次核对 '+checks.length+' 项，差异 '+issues+' 项，待核 '+gaps+' 项。'+
      (unused.length?'未覆盖 '+unused.join('、')+'。':'')+'仅供预审，须核实原件和适用范围。';
    return finish(ctx,{version:catalog.version,checks,unused,issues,gaps,professionalApproval:false,...extra},summary);
  }
  return {check,cite,result,sources:ctx.sourcesById};
}
