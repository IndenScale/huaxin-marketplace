import {cli,list,requireValue as need,unique} from './common.mjs';
import {review,names,label} from './review.mjs';

function date(v,loc){
  if(v===null)return null;
  need(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&
    new Date(v).toISOString().slice(0,10)===v,loc,'日期应为有效的 YYYY-MM-DD');
  return v;
}
export function run(input) {
  const {check,cite,result,sources}=review(input);
  const req=input.requirement;
  need(req,'requirement','缺少适用条款');
  const types=names(req.types,'types'),required=names(req.certificates,'certificates',true);
  const asOf=date(req.asOf,'asOf');
  const clause=cite(req,'requirement',...types,...required,asOf);
  const entries=unique(list(input.entries,'entries'),'id','entries');
  const orders=new Map(),index=new Map();
  for(const [id,row] of entries){
    const refs=cite(row,id,row.order);
    if(row.order===null)check('BID-04',id,null,'缺少订单编号',refs);
    else {
      if(!orders.has(row.order))orders.set(row.order,[]);
      orders.get(row.order).push(id);
    }
    index.set(id,{refs,types:new Map()});
  }
  for(const [order,ids] of orders){
    check('BID-04',order,ids.length===1,'业绩行 '+ids.join('、'),ids.flatMap(id=>index.get(id).refs));
  }
  for(const [i,p] of list(input.proofs,'proofs',{empty:true}).entries()){
    const item=index.get(p?.entry);
    need(item&&types.includes(p.type),'proofs['+i+']','请核对业绩行和适用的证明种类');
    need(!Array.isArray(p.evidence),'proofs['+i+']','每份证明只引用一处原页');
    const loc=p.entry+' / '+p.type+' #'+(i+1);
    const refs=cite(p,loc,p.type,p.order);
    if(!item.types.has(p.type))item.types.set(p.type,[]);
    item.types.get(p.type).push(...refs);
    const n=sources.get(refs[0].sourceId).pages;
    for(const k of [p.from,p.to,n])need(k===null||Number.isSafeInteger(k),loc,'页码及总页数须为整数，未核填 null');
    const bad=[p.from,p.to,n].some(k=>k!==null&&k<1)||
      (p.from!==null&&p.to!==null&&p.from>p.to)||
      (n!==null&&[p.from,p.to].some(k=>k!==null&&k>n));
    check('BID-02',loc,bad?false:[p.from,p.to,n].includes(null)?null:true,
      '引用 '+(p.from??'?')+' 至 '+(p.to??'?')+' 页，文件共 '+(n??'?')+' 页',refs);
    const order=entries.get(p.entry).order;
    check('BID-03',loc,order===null||p.order===null?null:order===p.order,
      '业绩表 '+(order??'待核')+' / 证明 '+(p.order??'待核'),[...item.refs,...refs]);
  }
  for(const [id,row] of index)for(const kind of types){
    const matched=row.types.get(kind)??[];
    check('BID-01',id+' / '+kind,matched.length>0,'关联证明 '+matched.length+' 份',[...clause,...row.refs,...matched]);
  }
  const certs=new Map();
  for(const c of list(input.certificates,'certificates',{empty:true})){
    const name=label(c?.name,'certificate');
    need(required.includes(name),name,'证照不在本次要求内');
    const refs=cite(c,name,c.validFrom,c.validTo);
    const a=date(c.validFrom,name),b=date(c.validTo,name);
    if(!certs.has(name))certs.set(name,[]);
    certs.get(name).push({refs,a,b});
  }
  for(const name of required){
    const hits=certs.get(name)??[],refs=[...clause,...hits.flatMap(h=>h.refs)];
    if(hits.length!==1){
      check('BID-05',name,null,'发现 '+hits.length+' 份，需确认本次适用证书',refs);continue;
    }
    const {a,b}=hits[0];
    check('BID-05',name,a&&b&&a>b?false:!asOf||!a||!b?null:a<=asOf&&asOf<=b,
      '基准日 '+(asOf??'待核')+' / 有效期 '+(a??'?')+' 至 '+(b??'?'),refs);
  }
  return result();
}
cli(run,import.meta.url);
