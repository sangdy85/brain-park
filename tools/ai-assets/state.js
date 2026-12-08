// 작업 상태 저장 (작업 폴더 state/, Git에 올리지 않음)
//   registry-state.json  에셋별 생성·검수 상태와 시도 기록
//   batch.json           진행 중인 일괄 작업 (일시 중단 뒤 resume으로 이어 감)
//   PAUSE                이 파일이 있으면 일괄 작업이 지금 작업을 끝낸 뒤 멈춘다
//   run.lock             생성 작업은 한 번에 하나 (다른 창에서 동시에 실행하지 못하게)
//   errors.log           오류 기록 (JSON Lines)
//   reports/*.json       실행 결과 리포트
'use strict';
const fs = require('fs'), path = require('path');

// 화면에 보여 줄 하나의 상태 (요구 사항의 8단계)
const LABEL = { queued: '생성 대기', generating: '생성 중', generated: '생성 완료', 'pending-review': '검수 대기', approved: '승인', rejected: '반려', regenerate: '재생성', error: '오류', 'not-generated': '미생성' };
function displayStatus(s) {
  if (!s) return 'not-generated';
  if (s.generationStatus === 'error') return 'error';
  if (s.generationStatus === 'queued' || s.generationStatus === 'generating') return s.generationStatus;
  if (['approved', 'rejected', 'regenerate', 'pending-review'].includes(s.reviewStatus)) return s.reviewStatus;
  return s.generationStatus || 'not-generated';
}

class State {
  constructor(dir) {
    this.dir = dir; fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(dir, 'reports'), { recursive: true });
    this.file = path.join(dir, 'registry-state.json');
    this._stamp = null; this._data = { version: 1, assets: {} }; this.reload();
  }
  // 검수 화면과 CLI가 동시에 열려 있어도 서로의 변경을 덮어쓰지 않게, 읽기·쓰기 전에 파일이 바뀌었으면 다시 읽는다
  reload() {
    if (!fs.existsSync(this.file)) return;
    const st = fs.statSync(this.file), stamp = `${st.mtimeMs}:${st.size}`;
    if (stamp !== this._stamp) { this._data = JSON.parse(fs.readFileSync(this.file, 'utf8')); this._stamp = stamp; }
  }
  get data() { this.reload(); return this._data; }
  save() { const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this._data, null, 1)); fs.renameSync(tmp, this.file); const st = fs.statSync(this.file); this._stamp = `${st.mtimeMs}:${st.size}`; }
  get(id) { return this.data.assets[id] || null; }
  ensure(id) { return this.data.assets[id] || (this.data.assets[id] = { generationStatus: 'not-generated', reviewStatus: 'none', attempts: [] }); }
  update(id, patch) { Object.assign(this.ensure(id), patch, { updatedAt: new Date().toISOString() }); this.save(); return this.get(id); }
  addAttempt(id, att) { const s = this.ensure(id); s.attempts.push(att); s.current = att.attemptId; this.save(); return att; }
  attempt(id, attemptId) { const s = this.get(id); if (!s) return null; return s.attempts.find(a => a.attemptId === (attemptId || s.current)) || null; }
  patchAttempt(id, attemptId, patch) { const a = this.attempt(id, attemptId); if (a) { Object.assign(a, patch); this.save(); } return a; }

  // 일시 중단
  get pauseFile() { return path.join(this.dir, 'PAUSE'); }
  pause(reason = '') { fs.writeFileSync(this.pauseFile, JSON.stringify({ at: new Date().toISOString(), reason })); }
  resume() { if (fs.existsSync(this.pauseFile)) fs.unlinkSync(this.pauseFile); }
  paused() { return fs.existsSync(this.pauseFile); }

  // 일괄 작업
  get batchFile() { return path.join(this.dir, 'batch.json'); }
  readBatch() { return fs.existsSync(this.batchFile) ? JSON.parse(fs.readFileSync(this.batchFile, 'utf8')) : null; }
  writeBatch(b) { const tmp = this.batchFile + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(b, null, 1)); fs.renameSync(tmp, this.batchFile); }
  clearBatch() { if (fs.existsSync(this.batchFile)) fs.unlinkSync(this.batchFile); }

  // 실행 잠금 (프로세스 하나만 생성)
  get lockFile() { return path.join(this.dir, 'run.lock'); }
  lock() {
    if (fs.existsSync(this.lockFile)) {
      let l = {}; try { l = JSON.parse(fs.readFileSync(this.lockFile, 'utf8')); } catch (e) { /* 깨진 잠금은 지움 */ }
      let alive = false; try { if (l.pid) { process.kill(l.pid, 0); alive = true; } } catch (e) { alive = e.code === 'EPERM'; }
      const old = l.at && Date.now() - Date.parse(l.at) > 6 * 3600 * 1000;
      if (alive && !old && l.pid !== process.pid) throw Object.assign(new Error(`다른 생성 작업이 실행 중이에요 (pid ${l.pid}, ${l.at}). 동시에 하나만 실행해요`), { code: 'LOCKED' });
    }
    fs.writeFileSync(this.lockFile, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
    return () => { try { const l = JSON.parse(fs.readFileSync(this.lockFile, 'utf8')); if (l.pid === process.pid) fs.unlinkSync(this.lockFile); } catch (e) { /* 이미 지워짐 */ } };
  }

  writeReport(name, obj) { const f = path.join(this.dir, 'reports', `${name}.json`); fs.writeFileSync(f, JSON.stringify(obj, null, 1)); return f; }
  get errorLog() { return path.join(this.dir, 'errors.log'); }
}

module.exports = { State, displayStatus, LABEL };
