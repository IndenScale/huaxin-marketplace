import {cli,list,requireValue as need,unique} from './common.mjs';
import {review,decimal,display,names,label} from './review.mjs';

export function run(input){
  const {check,cite,result}=review(input);
  const b=input.basis;
  need(b,'basis','需要本次采用的工程及金额口径');
  label(b.project,'basis.project');
  const fees=names(b.feeNames,'basis.feeNames',true);
  need(!fees.includes('开发费'),'basis.feeNames','开发费不得重复列入其他费用');
  const tax=v=>[null,'含税','不含税'].includes(v);
  need(tax(b.tax),'basis.tax','税基须为含税、不含税或 null');
  const basis=cite(b,'basis',b.project,b.tax,b.boundary,...fees);
  function align(row,loc,refs,money=false){
    const fields=money?['project','tax','boundary']:['project'];
    const mismatch=fields.some(k=>b[k]!==null&&row[k]!==null&&row[k]!==b[k]);
    const pending=fields.some(k=>b[k]===null||row[k]===null)||(money&&row.unit===null);
    const ok=mismatch?false:pending?null:true;
    const describe=r=>fields.map(k=>r[k]??'?').join(' / ');
    check('FEA-01',loc,ok,'依据 '+describe(b)+'，本行 '+describe(row)+(money?'，'+(row.unit??'单位待核'):''),
      [...basis,...refs]);
    return ok===true;
  }
  function amount(row,loc,keys=['value'],extra=[]){
    if(row===null){
      check('FEA-01',loc,null,'尚无该项依据',basis);
      return {refs:[],...Object.fromEntries(keys.map(k=>[k,null]))};
    }
    need(row && tax(row.tax)&&[null,'元','万元'].includes(row.unit),loc,'请提供金额记录、元或万元和税基，未知字段填 null');
    const refs=cite(row,loc,row.project,row.tax,row.boundary,row.unit,...keys.map(k=>row[k]),...extra);
    const ok=align(row,loc,refs,true);
    const out={refs};
    for(const k of keys){
      const v=decimal(row[k],row.unit==='元'?2:6,loc+'.'+k,k==='balance');
      out[k]=ok?v:null;
    }
    return out;
  }
  const work=unique(list(input.work,'work'),'id','work');
  const proof=[];
  let sum=0n;
  for(const [id,row] of work){
    const refs=cite(row,id,id,row.project,row.approved,row.submitted);
    proof.push(...refs);
    const d=decimal(row.approved,3,id),s=decimal(row.submitted,3,id);
    const ok=align(row,id,refs);
    check('FEA-02',id,ok&&d!==null?true:null,
      '申报 '+display(s,3)+' 人天，计价只取核定 '+display(d,3)+' 人天',refs);
    sum=ok&&sum!==null&&d!==null?sum+d:null;
  }
  const t=input.approvedTotal;
  let stated=null;
  if(t!==null){
    const refs=cite(t,'核定合计',t?.project,t?.value);
    proof.push(...refs);
    if(align(t,'核定合计',refs))stated=decimal(t.value,3,'核定合计');
  }
  const reconciled=sum===null||stated===null?null:sum===stated;
  check('FEA-02','核定合计',reconciled,'明细 '+display(sum,3)+' / 核定合计 '+display(stated,3)+' 人天',proof);
  const rate=amount(input.rate,'每人天工价'),budget=amount(input.budget,'批准预算');
  const report=amount(input.report,'成稿',['development','total','balance']);
  const raw=reconciled&&rate.value!==null?sum*rate.value:null;
  const dev=raw===null||raw%1000n!==0n?null:raw/1000n;
  const compare=(x,y)=>x===null||y===null?null:x===y;
  check('FEA-03','开发费',compare(dev,report.development),
    display(sum,3)+' 人天 × '+display(rate.value)+' 元/人天，复算 '+display(dev)+' / 报告 '+display(report.development)+' 元'+
    (raw!==null&&dev===null?'，有分以下尾差':''),[...proof,...rate.refs,...report.refs]);
  const groups=new Map(fees.map(k=>[k,[]]));
  for(const [i,row] of list(input.fees,'fees',{empty:true}).entries()){
    const name=label(row?.name,'fees['+i+']');
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(amount(row,name,['value'],[name]));
  }
  let total=dev;
  const costRefs=[...basis,...proof,...rate.refs,...report.refs];
  for(const [name,rows] of groups){
    const refs=rows.flatMap(r=>r.refs);
    costRefs.push(...refs);
    const ok=!fees.includes(name)||rows.length>1?false:rows.length===0||rows[0].value===null?null:true;
    check('FEA-04',name,ok,(fees.includes(name)?'应列':'清单外')+'，记录 '+rows.length+' 条，金额 '+
      (rows.map(r=>display(r.value)).join('、')||'待核')+' 元',[...basis,...refs]);
    total=ok&&total!==null?total+rows[0].value:null;
  }
  check('FEA-04','总投资',compare(total,report.total),
    '复算 '+display(total)+' / 报告 '+display(report.total)+' 元',costRefs);
  const balance=total!==null&&budget.value!==null?budget.value-total:null;
  check('FEA-05','预算余额',compare(balance,report.balance),
    '预算 '+display(budget.value)+' − 投资 '+display(total)+' = '+display(balance)+' / 报告 '+display(report.balance)+' 元',
    [...costRefs,...budget.refs]);
  if(balance!==null&&balance<0n)check('FEA-05','超预算风险',false,'超出 '+display(-balance)+' 元，需调整或核实批准额度',[...costRefs,...budget.refs]);
  const yuan=v=>v===null?null:display(v);
  return result({yuan:{development:yuan(dev),total:yuan(total),balance:yuan(balance)}});
}
cli(run,import.meta.url);
