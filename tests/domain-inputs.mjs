// 只使用最小化的合成字段验证协议和算术。
export function domainInput(group) {
  const sources=[];
  function ref(line) {
    const id='S'+(sources.length+1);
    sources.push({id,title:'合成字段 '+id,version:'T1',text:line,pages:4});
    return {sourceId:id,locator:'行 1',quote:line,start:0};
  }
  const base={schema:'huaxin-workshop-input/1',group,fixture:true,scope:'抽象字段校验',sources};
  if(group==='G8'){
    const register=['A1','A2'].map(no=>({no,title:'甲',revision:'R1',evidence:ref(no+' 甲 R1')}));
    const sheets=register.map(v=>({...v,evidence:ref(v.no+' 甲 R1'),links:[]}));
    sheets[0].links.push({target:'A2',evidence:ref('见 A2')});
    sources[2].text+='\n10 20 30';
    const evidence={sourceId:'S3',locator:'行 2',start:8,quote:'10 20 30'};
    return {...base,closed:true,register,sheets,chains:[{id:'C',sheet:'A1',parts:['10','20'],overall:'30',evidence}]};
  }
  if(group==='G9')return {...base,
    requirement:{asOf:'2026-01-01',types:['甲'],certificates:['乙'],evidence:ref('甲 乙 2026-01-01')},
    entries:[{id:'A1',order:'N1',evidence:ref('N1')}],
    proofs:[{entry:'A1',type:'甲',order:'N1',from:1,to:4,evidence:ref('甲 N1')}],
    certificates:[{name:'乙',validFrom:'2025-01-01',validTo:'2026-01-01',evidence:ref('乙 2025-01-01 2026-01-01')}]};
  const money=(value,unit='元')=>({project:'P1',tax:'不含税',boundary:'甲',unit,value,
      evidence:ref('P1 不含税 甲 '+value+' '+unit)});
  return {...base,
    basis:{project:'P1',tax:'不含税',boundary:'甲',feeNames:['乙','丙'],evidence:ref('P1 不含税 甲 乙 丙')},
    work:[{id:'N1',project:'P1',submitted:'4',approved:'2.5',evidence:ref('P1 N1 4 2.5')}],
    approvedTotal:{project:'P1',value:'2.5',evidence:ref('P1 2.5')},
    rate:money('12.04'),budget:money('0.004','万元'),
    fees:[{...money('2'),name:'乙',evidence:ref('P1 不含税 甲 乙 2 元')},
      {...money('0'),name:'丙',evidence:ref('P1 不含税 甲 丙 0 元')}],
    report:{project:'P1',tax:'不含税',boundary:'甲',unit:'元',development:'30.10',total:'32.10',balance:'7.90',
      evidence:ref('P1 不含税 甲 30.10 32.10 7.90 元')}};
}
