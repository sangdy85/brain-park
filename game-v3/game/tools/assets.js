// 그림 에셋 검사 + 적용 목록 만들기 (node만 있으면 됨, 설치할 것 없음)
//   node tools/assets.js          검사하고 assets/present.js 를 새로 만든다 (앱이 이 목록의 그림을 자동으로 씀)
//   node tools/assets.js --check  검사만 한다 (파일을 쓰지 않음)
//   node tools/assets.js --json   결과를 JSON으로 출력
// 검사: 목록에 없는 파일(잘못된 이름·폴더, 비슷한 이름 제안), 깨진 파일(그림 형식 아님), 확장자와 내용 불일치, 크기·비율, 투명 배경 여부, 빠진 그림 수
// 같은 이름의 .webp, 모바일용 작은 그림(-m.png / -m.webp)도 함께 인식한다
// 오류(잘못된 이름, 깨진 파일)가 있으면 종료 코드 1. 오류인 파일은 present.js 에 넣지 않는다.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=process.env.BP_ROOT||path.join(__dirname,'..');
const AS=path.join(ROOT,'assets');const args=process.argv.slice(2);
const SKIP=new Set(['manifest.json','present.js','README.md','.gitkeep']);

function walk(d,o=[]){if(!fs.existsSync(d))return o;for(const f of fs.readdirSync(d,{withFileTypes:true})){if(f.name.startsWith('.'))continue;const p=path.join(d,f.name);if(f.isDirectory())walk(p,o);else o.push(p)}return o}
// 그림 머리 읽기: 형식, 크기, 투명(알파) 여부
function probe(buf){
 if(buf.length>24&&buf.readUInt32BE(0)===0x89504e47&&buf.toString('ascii',12,16)==='IHDR'){const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20),ct=buf[25];let alpha=ct===4||ct===6;
  if(!alpha){let i=8;while(i+8<buf.length){const len=buf.readUInt32BE(i),t=buf.toString('ascii',i+4,i+8);if(t==='tRNS'){alpha=true;break}if(t==='IDAT'||t==='IEND')break;i+=12+len}}
  const ok=buf.includes(Buffer.from('IEND'));return {fmt:'png',w,h,alpha,ok}}
 if(buf.length>30&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'){const k=buf.toString('ascii',12,16);
  if(k==='VP8X')return {fmt:'webp',w:1+buf.readUIntLE(24,3),h:1+buf.readUIntLE(27,3),alpha:!!(buf[20]&0x10),ok:true};
  if(k==='VP8L'){const b=buf.readUInt32LE(21);return {fmt:'webp',w:1+(b&0x3fff),h:1+((b>>14)&0x3fff),alpha:!!((b>>28)&1),ok:true}}
  if(k==='VP8 ')return {fmt:'webp',w:buf.readUInt16LE(26)&0x3fff,h:buf.readUInt16LE(28)&0x3fff,alpha:false,ok:true}}
 if(buf.length>4&&buf[0]===0xff&&buf[1]===0xd8){let i=2;while(i+9<buf.length){if(buf[i]!==0xff){i++;continue}const m=buf[i+1],len=buf.readUInt16BE(i+2);if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return {fmt:'jpg',h:buf.readUInt16BE(i+5),w:buf.readUInt16BE(i+7),alpha:false,ok:buf[buf.length-2]===0xff&&buf[buf.length-1]===0xd9};i+=2+len}return {fmt:'jpg',ok:false}}
 return null}
const lev=(a,b)=>{const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};

// 그림 하나에 파일이 여러 개일 수 있다: 기본(목록의 .png), 같은 이름의 .webp, 모바일용 작은 그림(-m.png 또는 -m.webp)
const VARIANTS=[['png',p=>p],['webp',p=>p.replace(/\.png$/,'.webp')],['mpng',p=>p.replace(/\.png$/,'-m.png')],['mwebp',p=>p.replace(/\.png$/,'-m.webp')]];
function run(){
 const mf=path.join(AS,'manifest.json');if(!fs.existsSync(mf))return {fatal:'assets/manifest.json 이 없어요. node tools/gen-asset-manifest.js 로 만들어 주세요.'};
 const M=JSON.parse(fs.readFileSync(mf,'utf8')),byPath=new Map();
 M.assets.forEach(a=>VARIANTS.forEach(([v,f])=>byPath.set(f(a.path),{a,v})));
 const files=walk(AS).map(p=>path.relative(ROOT,p).split(path.sep).join('/')).filter(p=>!SKIP.has(path.basename(p))&&!/\.(js|md|json)$/.test(p));
 const errors=[],warnings=[],found={};
 for(const f of files){const hit=byPath.get(f);
  if(!hit){const base=path.basename(f).toLowerCase(),noext=base.replace(/\.(png|webp|jpe?g)$/,'').replace(/-m$/,'');
   const same=M.assets.find(x=>x.file.replace(/\.png$/,'')===noext);
   let hint=same?`올바른 위치: ${same.path}`:'';if(!hint){let best=null,bd=1e9;for(const x of M.assets){const d=lev(noext,x.file.replace(/\.png$/,''));if(d<bd){bd=d;best=x}}if(best&&bd<=3)hint=`비슷한 이름: ${best.path} (${best.id})`}
   if(!hint&&/\.jpe?g$/i.test(f))hint='JPG는 쓰지 않아요. PNG나 WebP로 저장해 주세요.';
   errors.push({file:f,kind:'목록에 없는 파일 (이름·폴더 확인)',hint});continue}
  const {a,v}=hit,buf=fs.readFileSync(path.join(ROOT,f)),pr=probe(buf);
  if(!pr||!pr.ok||!pr.w||!pr.h){errors.push({file:f,id:a.id,kind:'깨진 파일이거나 그림 형식(PNG·WebP)이 아니에요',hint:pr?`${pr.fmt} 파일이 끝까지 저장되지 않았어요`:'파일 머리가 그림 형식이 아니에요'});continue}
  const ext=path.extname(f).slice(1).toLowerCase();if(pr.fmt!==ext){errors.push({file:f,id:a.id,kind:`확장자는 .${ext}인데 실제 내용은 ${pr.fmt}예요`,hint:`${ext.toUpperCase()}로 다시 저장해 주세요`});continue}
  const [W,H]=a.size,mob=v[0]==='m';
  if(Math.abs(pr.w/pr.h-W/H)>0.02)warnings.push({file:f,id:a.id,kind:`비율이 달라요: ${pr.w}×${pr.h} (권장 ${mob?`${W/2}×${H/2}`:`${W}×${H}`})`});
  else if(!mob&&pr.w<W*0.5)warnings.push({file:f,id:a.id,kind:`너무 작아요: ${pr.w}×${pr.h} (권장 ${W}×${H})`});
  else if(mob&&pr.w>W*0.75)warnings.push({file:f,id:a.id,kind:`모바일용인데 커요: ${pr.w}×${pr.h} (권장 ${W/2}×${H/2})`});
  if(a.transparent&&!pr.alpha)warnings.push({file:f,id:a.id,kind:'투명 배경이 필요한데 알파 채널이 없어요'});
  const hash=crypto.createHash('sha1').update(buf).digest('hex').slice(0,8);
  (found[a.id]=found[a.id]||{a})[v]=`${f}?v=${hash}`}
 const present={},alt={};
 for(const [id,o] of Object.entries(found)){const base=o.png||o.webp;
  if(!base){warnings.push({file:(o.mpng||o.mwebp).split('?')[0],id,kind:'모바일용 그림만 있고 기본 그림이 없어서 쓰지 않아요'});continue}
  present[id]=base;const al={};if(o.png&&o.webp)al.webp=o.webp;const m=o.mpng||o.mwebp;if(m)al.m=m;if(Object.keys(al).length)alt[id]=al}
 const missing={};M.assets.forEach(a=>{if(!present[a.id]){missing[a.category]=(missing[a.category]||0)+1}});
 const total=M.assets.length,have=Object.keys(present).length;
 return {total,have,missing,errors,warnings,present,alt}}

const r=run();
if(r.fatal){console.error(r.fatal);process.exit(1)}
if(args.includes('--json'))console.log(JSON.stringify({total:r.total,have:r.have,missing:r.missing,errors:r.errors,warnings:r.warnings},null,1));
else{
 console.log(`그림 에셋: 목록 ${r.total}장 중 ${r.have}장 있음 (${r.have===r.total?'모두 있음':'나머지는 임시 리소스로 나와요'})`);
 Object.entries(r.missing).forEach(([k,n])=>console.log(`  빠진 그림 ${k}: ${n}장`));
 r.errors.forEach(e=>console.log(`  ✗ ${e.file}: ${e.kind}${e.hint?` → ${e.hint}`:''}`));
 r.warnings.forEach(w=>console.log(`  ! ${w.file}: ${w.kind}`));
 if(!r.errors.length&&!r.warnings.length)console.log('  문제 없음');
}
if(!args.includes('--check')){
 const keys=Object.keys(r.present).sort(),map=Object.fromEntries(keys.map(k=>[k,r.present[k]])),altMap=Object.fromEntries(keys.filter(k=>r.alt[k]).map(k=>[k,r.alt[k]]));
 const h=crypto.createHash('sha1');keys.forEach(k=>h.update(k+'='+map[k]+JSON.stringify(r.alt[k]||{})));
 const ver=keys.length?h.digest('hex').slice(0,10):'none';
 fs.writeFileSync(path.join(AS,'present.js'),`/* tools/assets.js가 만든 파일 (직접 고치지 마세요). assets 폴더에 있는 그림 목록 ${keys.length}장.
   앱(assets/loader.js)과 sw.js가 읽는다. 주소 끝 ?v=는 파일 내용 해시(그림이 바뀌면 새로 받음). BP_ASSETS_ALT: WebP·모바일용(-m) 그림 */
(function(g){g.BP_ASSETS=${JSON.stringify(map)};g.BP_ASSETS_ALT=${JSON.stringify(altMap)};g.BP_ASSETS_VERSION='${ver}';})(self);\n`);
 (args.includes("--json")?console.error:console.log)(`assets/present.js 저장 (${keys.length}장, 버전 ${ver})`);
}
process.exitCode=r.errors.length?1:0;
