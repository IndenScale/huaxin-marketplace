import {cli,list,requireValue as need,unique} from './common.mjs';
import {review,decimal,display,label} from './review.mjs';

export function run(input) {
  const {cite,check,result}=review(input);
  need(typeof input.closed==='boolean','closed','请明确整册是否收齐且图号已核实');
  const books=new Map();
  for(const side of ['register','sheets']){
    for(const [i,row] of list(input[side],side,{empty:side==='sheets'}).entries()){
      const loc=side+'['+i+']',no=label(row?.no,loc);
      const refs=cite(row,loc,no,row.title,row.revision);
      if(!books.has(no))books.set(no,{register:[],sheets:[]});
      books.get(no)[side].push({...row,refs});
    }
  }
  const paired=b=>b?.register.length===1&&b.sheets.length===1;
  const match=b=>paired(b)?true:input.closed||b?.register.length>1||b?.sheets.length>1?false:null;
  if(!input.closed)check('DWG-01','本册范围',null,'资料未收齐或存在未辨清图号',books.values().next().value.register[0].refs);
  for(const [no,b] of books){
    const refs=[...b.register,...b.sheets].flatMap(r=>r.refs);
    check('DWG-01',no,match(b),'目录 '+b.register.length+' 条，成品 '+b.sheets.length+' 张',refs);
    if(!paired(b))continue;
    for(const [field,id] of [['title','DWG-02'],['revision','DWG-03']]){
      const a=b.register[0][field],v=b.sheets[0][field];
      check(id,no,a===null||v===null?null:a===v,'目录 '+(a??'待核')+' / 标题栏 '+(v??'待核'),refs);
    }
  }
  for(const [no,b] of books){
    for(const s of b.sheets){
      if(s.links===null){check('DWG-04',no,null,'本页跨图引用未读全',s.refs);continue;}
      for(const r of list(s.links,no+'.links',{empty:true})){
        const target=label(r?.target,no+'.target'),dest=books.get(target);
        check('DWG-04',no+' → '+target,match(dest),
          '目标目录 '+(dest?.register.length??0)+' 条，成品 '+(dest?.sheets.length??0)+' 张',
          [...s.refs,...cite(r,no,target),...(dest?.sheets[0]?.refs??[])]);
      }
    }
  }
  for(const [id,row] of unique(list(input.chains,'chains',{empty:true}),'id','chains')){
    const no=label(row.sheet,id),parts=list(row.parts,id+'.parts');
    need(parts.length>=2 && parts.length<=100,id,'每条链需要 2 至 100 段');
    const refs=cite(row,id,...parts,row.overall);
    const nums=parts.map(n=>decimal(n,3,id)),total=decimal(row.overall,3,id);
    need(nums.every(n=>n===null||n>0n)&&(total===null||total>0n),id,'长度应为正数');
    const sum=nums.includes(null)?null:nums.reduce((a,b)=>a+b,0n);
    const page=books.get(no)?.sheets;
    const bound=page?.length===1 && refs.every(r=>page[0].refs.some(t=>t.sourceId===r.sourceId));
    check('DWG-05',no+' / '+id,!bound||sum===null||total===null?null:sum===total,
      (bound?'':'图号或原页归属待核。')+'分段 '+parts.map(x=>x??'?').join(' + ')+' = '+display(sum,3)+' mm，总尺寸 '+display(total,3)+' mm',
      [...refs,...(page?.[0]?.refs??[])]);
  }
  return result();
}
cli(run,import.meta.url);
