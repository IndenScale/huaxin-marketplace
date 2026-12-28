import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {domainInput} from '../tests/domain-inputs.mjs';
import {domains} from './domain-catalog.mjs';

const tmp=mkdtempSync(join(tmpdir(),'hxg-preflight-'));
const prepare=fileURLToPath(new URL('./prepare-review.mjs',import.meta.url));
const cli=process.env.ATOMDOCS_BIN||'atomdocs';
try{
  for(const d of domains){
    const {group}=d;
    const data=domainInput(group),input=join(tmp,group+'.json'),dir=join(tmp,group);
    const {run}=await import('../plugins/'+d.name+'/skills/'+d.skill+'/scripts/run.mjs');
    writeFileSync(input,JSON.stringify(data));
    execFileSync('bun',[prepare,group,input,dir]);
    const build=()=>JSON.parse(execFileSync(cli,['build',dir,'--json'],{encoding:'utf8',timeout:60000}));
    const compare=()=>{
      const direct=run(data),built=build();
      assert.equal(built.status,'succeeded');
      assert.equal(built.policy_coverage.complete,true);
      const body=readFileSync(join(dir,'dist/review.md'),'utf8');
      assert(body.includes(direct.inputSha256)&&body.includes(direct.summary));
      for(const row of direct.checks)assert(body.includes(row.rule+' '+row.item+' | '+row.location+' | '+row.status+' | '+row.detail));
      return built;
    };
    assert.equal(compare().findings.length,0);
    if(group==='G8')data.sheets.pop();
    if(group==='G9')data.proofs=[];
    if(group==='G10')data.budget=null;
    writeFileSync(join(dir,'input.json'),JSON.stringify(data));
    assert(compare().findings.some(f=>f.code==='HX-REVIEW-FINDINGS'));
    data.sources[0].text=' '+data.sources[0].text;
    writeFileSync(join(dir,'input.json'),JSON.stringify(data));
    assert.throws(build,e=>e.status>0&&String(e.stdout).includes('引文'));
    console.log(group+' 核对单与预审结果一致');
  }
} finally {rmSync(tmp,{recursive:true,force:true});}
