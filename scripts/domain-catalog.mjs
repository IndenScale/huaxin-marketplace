// 每行给出稳定编号、核对项、适用条件与处理要求。用同一份清单生成发行说明和技能资源。
const ref = {sourceId:'',start:0,locator:'',quote:''};
const base = group => ({schema:'huaxin-workshop-input/1',group,fixture:false,scope:'',
  sources:[{id:'',title:'',version:'',text:''}]});
const sheet = {no:'',title:'',revision:'',evidence:ref};
const money = {project:'',tax:'',boundary:'',unit:'',evidence:ref};

export const domains = [
  {
    group:'G8',name:'drawing-register',skill:'check-drawing-register',title:'施工图目录与跨图核对',category:'engineering',
    description:'逐张对照图纸目录、标题栏和跨图索引，复算毫米尺寸链，列出缺图、错版和待核位置。',
    prompt:'使用 $check-drawing-register 核对本册施工图，列出缺图、重号、跨图索引和尺寸差异，标出原页。',
    purpose:'适用于同一子项、专业和发布批次的施工图册。先确定本册范围，按图号定位，不按装订顺序猜图号。',
    workflow:`1. 把本册目录逐行录入 register，把每张成品的标题栏录入 sheets。no 是本册内的完整图号，title 是图名，revision 是版次。保留重号行和图号中的连字符。仅在整册收齐且每张图号已核实时将 closed 设为 true，局部材料或有图号未读清时设为 false。图名、版次无法辨清时写 null。
2. sheets 每行增加 links。逐个记录正文跨图索引的 target 图号和索引原文 evidence。明确没有本册索引时用 []，未读全时用 null。跨册引用另外列明范围，不映射为同名图。
3. chains 逐条录入所在图号 sheet、链名 id、连续分段 parts、同起止点的总尺寸 overall 及 evidence，仅接收以毫米标注的同轴尺寸，按千分之一毫米精度原值比较。排除标高、比例尺测量值与非闭合链。无可比链填 []。
4. 交付每条目录差异、引用目标与分段合计。图号缺失的页面列入未识别清单，先补证再运行。对照成品页核实箭头指向及尺寸端点。`,
    boundary:'本工具核对转录后的图表。图像辨识、几何求解、制图标准符合性与专业签审由相应工具和责任人完成。',
    template:{...base('G8'),closed:false,register:[sheet],sheets:[{...sheet,links:[{target:'',evidence:ref}]}],
      chains:[{id:'',sheet:'',parts:['',''],overall:'',evidence:ref}]},
    rules:[
      ['DWG-01','图号齐套','同一子项同批图册的目录和成品标题栏','逐号双向清点。每号各一张，重号单列，缺图或未列图只在完整图册判为差异。图册不全时保留待核。'],
      ['DWG-02','图名一致','目录与成品能按图号唯一配对','逐字比对图名，缺值待核，差异同时列出两处原值。'],
      ['DWG-03','版次一致','同号图纸的目录版次和标题栏版次','按本批次逐字比对版次，缺失时回查发图记录，不按日期推断。'],
      ['DWG-04','跨图引用','成品正文明确指向本册某个图号','索引目标在目录和成品均应唯一。图册未收齐时缺目标待核，索引未读全也保留待核。'],
      ['DWG-05','尺寸链闭合','同一张图、同轴同端点、连续分段和总尺寸均以毫米明示','相加各分段，与总尺寸精确比对。差异回查端点和漏段，缺值或所属图不明时暂停。']
    ]
  },
  {
    group:'G9',name:'bid-evidence',skill:'check-bid-evidence',title:'商务标业绩与证照核对',category:'documents',
    description:'按标段条款核对逐项证明、装订页码、订单归属、重复列报及证照有效期。',
    prompt:'使用 $check-bid-evidence 依据本标段生效条款，列出业绩证明缺件、引用错页、重复计数风险及证照到期情况。',
    purpose:'适用于要求逐笔证明的一个标段。先核实招标文件和最新澄清中的材料清单、证照和审查基准日。各要求必须有可定位的原文。',
    workflow:`1. 从有效条款填 requirement，types 为每笔业绩均须提供的证明种类，certificates 为必需证照名称，asOf 为基准日。多份条款可用 evidence 数组。证照无要求时 certificates 填 []。
2. entries 按业绩表逐行录入，id 是行标识，order 是用作计数依据的订单编号。每行只记一个订单。proofs 中 entry 为关联行标识，type 为证明种类，order 为证明本身载明的订单号，无法核实写 null。
3. 每份证明提供一处 evidence，所属 sources 另填总页数 pages。from、to 按该文件物理页从 1 起算，双端包含。locator 另写页内位置。只对照当前装订版本。
4. certificates 填 name、validFrom、validTo、evidence。日期均用 YYYY-MM-DD。只列明示有效区间的证照，起止日均计入。缺证时保留要求，实际清单可以为空。
5. 对照招标要求、证明原件和装订本，逐项交付差异。不同条款允许替代证明或合并计数时，先拆分范围或交专业复核。`,
    boundary:'仅预审已确认的适用条款。页码检查只验证范围，证明效力、资质等效性、是否得分及废标认定需另行复核。',
    template:{...base('G9'),sources:[{...base('G9').sources[0],pages:null}],
      requirement:{asOf:'',types:[''],certificates:[''],evidence:ref},entries:[{id:'',order:'',evidence:ref}],
      proofs:[{entry:'',type:'',order:'',from:null,to:null,evidence:ref}],
      certificates:[{name:'',validFrom:'',validTo:'',evidence:ref}]},
    rules:[
      ['BID-01','逐笔证明齐套','有效条款明确同一组必交证明且已列业绩','按业绩行与证明种类逐一核对，列出每一处缺件，保留招标条款和业绩行出处。'],
      ['BID-02','证明页码','证明文件已装订且能核对总页数','起止物理页从一开始，起页不晚于止页，止页不越过本文件页数。缺总页数或索引时补证。'],
      ['BID-03','订单归属','业绩索引指向同一订单的证明','证明载明的订单编号应与业绩行一致，编号缺失时待核，不凭近似名称归并。'],
      ['BID-04','重复列报','本次核对以订单编号区分业绩','同号订单出现在多个业绩行时列出所有行号，复核计数口径。同一行附多份证明不重复计数。'],
      ['BID-05','证照时效','条款指定必需证照和审查基准日','逐种证照检查明示有效区间是否覆盖基准日，含首尾。缺证、起止不明或同名多件待核，不代判资格。']
    ]
  },
  {
    group:'G10',name:'feasibility-investment',skill:'check-feasibility-investment',title:'可研工作量与投资复核',category:'engineering',
    description:'分开核对申报与核定人天，按工价复算开发费、总投资和预算余额，标出税基、范围与费用缺口。',
    prompt:'使用 $check-feasibility-investment 复算可研投资，逐项说明核定量、费用缺口和预算差额的来源。',
    purpose:'适用于按核定人天计价的单项目可研。先核实本期有效工程号、费用清单和批准预算，保留供应商申报与咨询核定的区别。',
    workflow:`1. basis 填项目编号 project、税基 tax（含税或不含税）、费用边界 boundary、开发费以外应列的 feeNames（没有时填 []）及依据。遇到同级有效版本冲突先列出冲突，暂停选值。
2. work 只录模块明细。每项提供唯一 id、project、申报人天 submitted、核定人天 approved 和依据。不得叠加小计与合计。approvedTotal 单列本项目核定合计 value。人月换算和其他计价方式另核。
3. rate 填每人天单价 value，fees 逐个填 name、value，budget 填批准额度 value，report 填成稿开发费 development、总投资 total 和余额 balance。上述四类记录均填写 project、tax、boundary、unit（元或万元），各自引文覆盖所填值、编号、单位和口径。单价按每人天计。
4. 费用缺失写 null，已明确为零写 "0"。不得把供应商报价作为批准预算、把余额倒推为缺失费用或虚构费率。按分精确计算，遇到分以下尾差交由业务确认。
5. 交付成稿值与复算值、未决费用、差异和补证动作。预算和投资不同口径时停止余额比较。超预算标记调整，不替代签批。`,
    boundary:'本工具对给定口径复算，不选择优先文件，不认定价格合理性或批准项目。费用清单的完整性须据本项目有效要求复核。',
    template:{...base('G10'),basis:{project:'',tax:'',boundary:'',feeNames:[''],evidence:ref},
      work:[{id:'',project:'',submitted:'',approved:'',evidence:ref}],approvedTotal:{project:'',value:'',evidence:ref},
      rate:{...money,value:''},fees:[{...money,name:'',value:''}],budget:{...money,value:''},
      report:{...money,development:'',total:'',balance:''}},
    rules:[
      ['FEA-01','归属与口径','同一项目本期可研工作量、单价、费用、成稿及预算','逐项核对工程号。金额另核税基和费用范围，按原单位换算至分。归属或口径未能对齐时暂停相关计算。'],
      ['FEA-02','核定工作量','按人天核定且有模块明细和合计','申报、核定分列，明细只计一次。核定明细之和应等于核定合计，缺值或冲突时暂停计价。'],
      ['FEA-03','开发费','核定人天与适用的每人天单价均有依据','按核定人天乘工价，与报告开发费比对。不得套用申报人天，分以下尾差保留待核。'],
      ['FEA-04','总投资','费用清单明确开发费外每项费用','逐笔核对必列项、重项和额外项，按复算开发费加其他费用比对总投资。明确零值可用，缺费不合计。'],
      ['FEA-05','预算余额','批准预算与复算总投资同口径','预算减复算总投资，核对报告余额并单列超预算风险。预算缺失或无法比较时保留待核。']
    ]
  }
];
