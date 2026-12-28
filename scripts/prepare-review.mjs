import {copyFileSync,cpSync,mkdirSync,realpathSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {domains} from './domain-catalog.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const [group,file,target]=process.argv.slice(2);
const d=domains.find(entry=>entry.group===group);
if(!d||!file||!target||process.argv.length!==5)throw Error('用法 bun scripts/prepare-review.mjs G8|G9|G10 输入.json 新工程目录');
const source=realpathSync(file),out=resolve(target);
if(!statSync(source).isFile()||statSync(source).size>4194304)throw Error('输入须为不超过 4 MiB 的普通文件');
const skill=join(root,'plugins',d.name,'skills',d.skill);
process.umask(0o077);
mkdirSync(out);
for(const item of ['atomdocs.yaml','domain.py','policies','drafts','presentation']){
  cpSync(join(root,'atomdocs',item),join(out,item),{recursive:true});
}
for(const item of ['scripts/run.mjs','scripts/common.mjs','scripts/review.mjs','assets/rules.json']){
  mkdirSync(join(out,item.split('/')[0]),{recursive:true});
  copyFileSync(join(skill,item),join(out,item));
}
copyFileSync(join(root,'LICENSE'),join(out,'LICENSE'));
copyFileSync(source,join(out,'input.json'));
console.log('已准备'+d.title+'工程。请在受信环境中执行 atomdocs build '+JSON.stringify(out)+' --json');
