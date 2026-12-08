// 검수 화면: 이 컴퓨터(127.0.0.1)에서만 열리는 작은 웹 서버
//   - 에셋마다 모든 시도를 보여 준다: 생성 원본(raw) ↔ 가공본(투명 배경, 체커 무늬 위) ↔ 승인본
//   - 슬라임 시범은 속성별로 "색 변형" 결과와 "img2img 재생성" 결과를 나란히 비교
//   - 승인 / 반려 / 재생성 버튼. 승인본만 approved 폴더로 복사되고, 게임 폴더는 install 명령으로만 바뀐다
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const PL = require('./pipeline');
const { displayStatus, LABEL } = require('./state');

function page() {
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brain Park 그래픽 검수</title>
<style>
body{font-family:system-ui,'Malgun Gothic',sans-serif;margin:0;background:#f4f1fa;color:#2b2140}
header{position:sticky;top:0;background:#2b2140;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;z-index:2}
header select,header input{font:inherit;padding:4px 6px;border-radius:6px;border:0}
main{padding:12px 16px;display:grid;gap:14px}
.card{background:#fff;border-radius:12px;padding:12px;box-shadow:0 1px 4px #0002}
.card h3{margin:0 0 6px;font-size:16px}.muted{color:#6b6280;font-size:12px}
.att{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;border-top:1px solid #eee;padding-top:8px;margin-top:8px}
.att.cur{background:#fbf8ff}
figure{margin:0;text-align:center;font-size:12px}
figure img{width:192px;height:192px;object-fit:contain;display:block;border-radius:8px;border:1px solid #ddd}
.chk{background:conic-gradient(#ddd 25%,#fff 0 50%,#ddd 0 75%,#fff 0) 0 0/16px 16px}
.dark{background:#2b2140}
.tag{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;background:#eee;margin-left:6px}
.tag.approved{background:#c8f5d0}.tag.rejected{background:#ffd0d0}.tag.pending-review{background:#fff0b0}.tag.error{background:#ffb0b0}.tag.regenerate{background:#d0e4ff}
button{font:inherit;border:0;border-radius:8px;padding:6px 10px;cursor:pointer;margin:2px}
.ok{background:#5fd36a}.no{background:#ff8a8a}.re{background:#8ab8ff}
pre{white-space:pre-wrap;font-size:11px;margin:4px 0;max-width:420px}
.grid5{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
</style>
<header><b>Brain Park 그래픽 검수</b>
<label>종류 <select id="type"><option value="">전체</option></select></label>
<label>상태 <select id="st"><option value="">전체</option></select></label>
<label><input type="checkbox" id="onlyAtt" checked> 결과 있는 것만</label>
<label>배경 <select id="bgm"><option value="chk">체커</option><option value="dark">어두운</option><option value="white">흰</option></select></label>
<span id="sum" class="muted" style="color:#ddd"></span></header>
<main id="m"></main>
<script>
const LABEL=${JSON.stringify(LABEL)};
let D=null;
const api=(u,b)=>fetch(u,b?{method:'POST',headers:{'Content-Type':'application/json','X-BP-Review':'1'},body:JSON.stringify(b)}:{}).then(async r=>{const j=await r.json();if(!r.ok)throw new Error(j.error||r.status);return j});
async function load(){D=await api('/api/state');const t=document.getElementById('type'),s=document.getElementById('st');
 if(t.options.length<2){[...new Set(D.assets.map(a=>a.assetType))].forEach(x=>t.add(new Option(x,x)));Object.entries(LABEL).forEach(([k,v])=>s.add(new Option(v,k)))}render()}
function img(src,cls,cap){return src?'<figure><img loading="lazy" class="'+cls+'" src="'+src+'"><figcaption>'+cap+'</figcaption></figure>':''}
function render(){const t=type.value,s=st.value,o=onlyAtt.checked,bg=bgm.value==='chk'?'chk':bgm.value==='dark'?'dark':'';
 const L=D.assets.filter(a=>(!t||a.assetType===t)&&(!s||a.status===s)&&(!o||a.attempts.length));
 sum.textContent=L.length+'개 / 전체 '+D.assets.length+'개';
 let h='';
 if(D.trial&&D.trial.length){h+='<div class="card"><h3>슬라임 시범 5종 비교 (색 변형 vs img2img)</h3><div class="grid5">'+D.trial.map(tr=>{const a=D.assets.find(x=>x.assetId===tr.assetId)||{attempts:[]};
  const rc=a.attempts.filter(x=>x.method==='recolor').slice(-1)[0],ai=a.attempts.filter(x=>x.method!=='recolor').slice(-1)[0];
  return '<div><b>'+tr.label+'</b><div class="muted">'+(tr.gameEntityId?('mon.'+tr.gameEntityId):'게임 ID 없음 (설치 안 함)')+'</div>'+img(rc&&rc.processed,bg,'색 변형')+img(ai&&ai.processed,bg,(ai?ai.method+' d='+ai.denoise:''))+'</div>'}).join('')+'</div></div>'}
 h+=L.map(a=>'<div class="card"><h3>'+a.name+' <span class="muted">'+a.assetId+' · '+a.assetType+(a.element?' · '+a.element:'')+'</span><span class="tag '+a.status+'">'+(LABEL[a.status]||a.status)+'</span></h3>'
  +(a.reviewNote?'<div class="muted">메모: '+a.reviewNote+'</div>':'')+(a.lastError?'<div class="muted" style="color:#c00">오류: '+a.lastError+'</div>':'')
  +(a.approved?'<div class="att">'+img(a.approved,bg,'승인본 (approved 폴더)')+'</div>':'')
  +a.attempts.slice().reverse().map(x=>'<div class="att'+(x.current?' cur':'')+'">'+img(x.raw,'','생성 원본')+img(x.processed,bg,'가공본 '+(x.width||'')+'×'+(x.height||''))
   +'<div><div><b>'+x.attemptId+'</b>'+(x.current?' (현재)':'')+'</div><pre>'+['방법 '+x.method,x.seed!=null?'시드 '+x.seed:'',x.denoise!=null?'denoise '+x.denoise:'',x.color?'색 '+x.color+' ← '+x.from:'','상태 '+x.status,x.error?'오류 '+x.error:'',(x.warnings||[]).join('\\n')].filter(Boolean).join('\\n')+'</pre>'
   +(x.status==='generated'?'<button class="ok" onclick="act(\\'approve\\',\\''+a.assetId+'\\',\\''+x.attemptId+'\\')">승인</button>':'')
   +'<button class="no" onclick="act(\\'reject\\',\\''+a.assetId+'\\')">반려</button><button class="re" onclick="act(\\'regenerate\\',\\''+a.assetId+'\\')">재생성 요청</button></div></div>').join('')+'</div>').join('');
 m.innerHTML=h||'<p>보여 줄 결과가 없어요. 먼저 생성 명령을 실행해 주세요.</p>'}
async function act(k,id,att){let reason='';if(k!=='approve'){reason=prompt('메모 (선택)')||''}try{await api('/api/'+k,{assetId:id,attemptId:att,reason});await load()}catch(e){alert(e.message)}}
['type','st','onlyAtt','bgm'].forEach(i=>document.getElementById(i).onchange=render);load();
</script></html>`;
}

function snapshot(ctx) {
  const files = new Map(); let n = 0;
  const reg = p => { if (!p || !fs.existsSync(p)) return null; const k = `f${n++}`; files.set(k, p); return `/file/${k}?t=${fs.statSync(p).mtimeMs | 0}`; };
  const assets = [];
  for (const a of ctx.registry.values()) {
    const s = ctx.state.get(a.assetId);
    assets.push({ assetId: a.assetId, assetType: a.assetType, name: a.name, element: a.element, status: displayStatus(s), reviewNote: s && s.reviewNote, lastError: s && s.lastError && s.lastError.message,
      approved: s && s.reviewStatus === 'approved' ? reg(s.approvedPath) : null,
      attempts: s ? s.attempts.map(x => ({ attemptId: x.attemptId, method: x.method, seed: x.seed, denoise: x.denoise, color: x.color, from: x.from, status: x.status, error: x.error, width: x.width, height: x.height,
        warnings: ((x.post || []).find(p => p.step === 'validate-alpha') || {}).warnings, current: s.current === x.attemptId, raw: reg(x.rawPath), processed: reg(x.processedPath) })) : [] });
  }
  return { assets, files, trial: ctx.trial };
}

function serve(ctx, { port = 8190, host = '127.0.0.1' } = {}) {
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) throw new Error('검수 화면은 이 컴퓨터(127.0.0.1)에서만 열어요');
  let snap = snapshot(ctx);
  const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  const srv = http.createServer((req, res) => {
    const hostHdr = (req.headers.host || '').replace(/:\d+$/, '');
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostHdr)) { res.writeHead(403); return res.end('forbidden'); }
    const u = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(page()); }
    if (req.method === 'GET' && u.pathname === '/api/state') { snap = snapshot(ctx); return send(res, 200, { assets: snap.assets, trial: snap.trial }); }
    if (req.method === 'GET' && u.pathname.startsWith('/file/')) {
      const p = snap.files.get(u.pathname.slice(6));
      if (!p || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': p.endsWith('.webp') ? 'image/webp' : 'image/png', 'Cache-Control': 'no-store' });
      return fs.createReadStream(p).pipe(res);
    }
    if (req.method === 'POST' && u.pathname.startsWith('/api/')) {
      if (req.headers['x-bp-review'] !== '1') return send(res, 403, { error: 'forbidden' });
      let body = ''; req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
      req.on('end', () => {
        try {
          const b = JSON.parse(body || '{}'), k = u.pathname.slice(5);
          if (!ctx.registry.has(b.assetId)) throw new Error('알 수 없는 에셋');
          let r;
          if (k === 'approve') r = PL.approve(ctx, b.assetId, b.attemptId);
          else if (k === 'reject') r = PL.reject(ctx, b.assetId, b.reason);
          else if (k === 'regenerate') r = PL.requestRegenerate(ctx, b.assetId, b.reason);
          else return send(res, 404, { error: 'unknown' });
          send(res, 200, { ok: true, result: r });
        } catch (e) { send(res, 400, { error: e.message }); }
      });
      return;
    }
    res.writeHead(404); res.end();
  });
  return new Promise(ok => srv.listen(port, host, () => ok(srv)));
}

module.exports = { serve, snapshot, page };
