{
/* 단어 자료: [단어, 품사, 뜻풀이(표준국어대사전 바탕, 학습자용으로 쉽게 다듬음), 영어, 예문, 예문 속 형태] */
/* 단어 자료: 단어|품사(n 명사, v 동사, a 형용사, d 부사)|뜻풀이(표준국어대사전 바탕, 학습자용으로 쉽게 다듬음)|영어|예문|예문 속 형태(명사는 생략) */
const RAW = window.KV_WORDS || {beg: '', mid: '', adv: ''};
const POS = {n:'명사',v:'동사',a:'형용사',d:'부사'};
const parse = t => t.split('\n').map(l => l.trim()).filter(l => l && l[0] !== '#').map(l => { const q = l.split('|'); return [q[0], POS[q[1]], q[2], q[3], q[4], q[5] || q[0]]; });
const LEVELS = {
  beg: { name: '초급', topik: 'TOPIK I · 1~2급', desc: '일상생활 기본 어휘 · 두 문장 상황 빈칸', words: parse(RAW.beg) },
  mid: { name: '중급', topik: 'TOPIK II · 3~4급', desc: '생활·학업 어휘 · 대화체 빈칸', words: parse(RAW.mid) },
  adv: { name: '고급', topik: 'TOPIK II · 5~6급', desc: '사회·학술 어휘 · 글말(-다) 문장 빈칸', words: parse(RAW.adv) }
};
const DICT = 'https://kdict.korean.go.kr/standard/main/main.do';
const TYPES = {1:'다음 뜻에 알맞은 단어를 고르십시오.',2:'다음 단어의 뜻으로 가장 알맞은 것을 고르십시오.',3:'( )에 들어갈 가장 알맞은 것을 고르십시오.'};
const TYPE_TAG = {1:'뜻 → 단어',2:'단어 → 뜻',3:'문장 빈칸'};

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];} return b; };
const ORIG = {};
Object.entries(LEVELS).forEach(([k, L]) => { L.words.forEach((r, i) => r.push(r[0], i + 1)); ORIG[k] = L.words.map(r => r.slice()); });
const W = r => ({w:r[0],p:r[1],m:r[2],e:r[3],x:r[4],f:r[5],id:r[6],idx:r[7],ed:!!r[8]});
let EDITS = {}, DB = null, canEditWords = false, view = 'home', listLv = 'beg', listUI = {q: '', pos: '', sort: 'base'};
function applyEdits(){
  Object.entries(LEVELS).forEach(([k, L]) => {
    L.words = ORIG[k].map(o => {
      const e = EDITS[k + '-' + o[7]];
      if (!e) return o.slice();
      const w = e.w || o[0], m = e.m || o[2];
      return [w, o[1], m, o[3], o[4], o[5] === o[0] ? w : o[5], o[6], o[7], true];
    });
  });
}
const store = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
let st = null, toastTimer = null;

function toast(msg){ toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(()=>toastEl.classList.remove('on'), 2600); }

function buildQuiz(lv){
  const all = LEVELS[lv].words.map(W);
  const seen = store.get('kv-seen-' + lv) || {};
  const miss = store.get('kv-miss-' + lv) || [];
  const review = shuffle(all.filter(w => miss.includes(w.id))).slice(0, 5);
  const fresh = all.filter(w => !review.includes(w))
    .map(w => ({w, r: (seen[w.id] || 0) + Math.random()}))
    .sort((a, b) => a.r - b.r).map(o => o.w).slice(0, 20 - review.length);
  const ok3 = w => w.x.includes(w.f);
  const mixed = shuffle([...review, ...fresh]);
  const good = mixed.filter(ok3), bad = mixed.filter(w => !ok3(w));
  const pick = [...shuffle([...bad, ...good.slice(6)]), ...good.slice(0, 6)];
  return pick.map((w, k) => {
    const others = all.filter(o => o.id !== w.id);
    const rv = review.includes(w);
    if (k < 7) return {t:1, w, rv, opts: shuffle([w, ...shuffle(others).slice(0,4)])};
    if (k < 14 || !ok3(w)) return {t:2, w, rv, opts: shuffle([w, ...shuffle(others).slice(0,4)])};
    const same = shuffle(others.filter(o => o.p === w.p));
    const rest = shuffle(others.filter(o => o.p !== w.p));
    return {t:3, w, rv, opts: shuffle([w, ...[...same, ...rest].slice(0,4)])};
  });
}
const label = (q, o) => q.t === 1 ? o.w : q.t === 2 ? o.m : o.f;

function home(){
  st = null; view = 'home';
  const cards = Object.entries(LEVELS).map(([k, L]) => {
    const best = store.get('kv-best-' + k);
    const seenN = Object.keys(store.get('kv-seen-' + k) || {}).length;
    const missN = (store.get('kv-miss-' + k) || []).length;
    const pct = Math.round(seenN / L.words.length * 100);
    return `<button class="lv" data-lv="${k}"><b>${L.name}</b><span class="tp">${esc(L.topik)}</span><span>${esc(L.desc)}</span><small>단어 ${L.words.length}개 · 한 번에 20문제</small><span class="prog" aria-hidden="true"><i style="width:${pct}%"></i></span><small>공부한 단어 ${seenN} / ${L.words.length}${missN ? ' · 복습할 단어 ' + missN + '개' : ''}</small><span class="best">${best == null ? '아직 기록이 없어요' : '최고 기록 ' + best + ' / 20'}</span></button>`;
  }).join('');
  app.innerHTML = `<h2>어느 단계로 공부할까요?</h2>
  <p class="sub">단계를 고르면 바로 시작해요. 아직 안 본 단어가 먼저 나오고, 틀린 단어는 다음 시험에 다시 나와요.</p>
  <div class="levels">${cards}</div>
  <div class="howto">
    <div><strong>1~7번 · 7문제</strong>뜻을 읽고 보기 5개 중에서 단어 고르기</div>
    <div><strong>8~14번 · 7문제</strong>단어를 보고 보기 5개 중에서 뜻 고르기</div>
    <div><strong>15~20번 · 6문제</strong>문장의 빈칸에 알맞은 말을 보기 5개 중에서 고르기</div>
  </div>
  <section class="wl" aria-labelledby="wlh">
    <h3 id="wlh">단어 목록</h3>
    <p class="sub">단계별 전체 단어와 뜻, 내 정답률을 한눈에 볼 수 있어요.</p>
    <div class="wlbox">${Object.entries(LEVELS).map(([k, L]) => { const sm = summary(k); return `<button class="wb" data-wl="${k}"><b>${L.name}</b><small>단어 ${L.words.length}개</small><small>${sm.done ? '푼 단어 ' + sm.done + '개 · 평균 정답률 ' + sm.avg + '%' : '아직 푼 단어가 없어요'}</small></button>`; }).join('')}</div>
  </section>
  <p class="note">뜻풀이는 국립국어원 <a href="${DICT}" target="_blank" rel="noopener">표준국어대사전</a>(CC BY-SA 2.0 KR)을 바탕으로 학습자가 이해하기 쉽게 다듬었고, 예문은 새로 만들었습니다. 자세한 출처와 라이선스는 페이지 맨 아래에 있습니다. 단계는 TOPIK 급수(초급 1~2급, 중급 3~4급, 고급 5~6급)에 맞춰 구성했습니다.</p>`;
  app.querySelectorAll('.lv').forEach(b => b.addEventListener('click', () => start(b.dataset.lv)));
  app.querySelectorAll('.wb').forEach(b => b.addEventListener('click', () => wordList(b.dataset.wl)));
}

function start(lv){
  view = 'quiz';
  st = {lv, qs: buildQuiz(lv), i: 0, ans: [], quit: false};
  question();
}

function question(){
  const q = st.qs[st.i], n = st.i + 1, L = LEVELS[st.lv];
  let prompt = '';
  if (q.t === 1) prompt = `<div class="mean">${esc(q.w.m)}</div><div class="pos">품사: ${esc(q.w.p)}</div><button class="hint" id="hint">영어 힌트 보기</button><div class="pos" id="hintText" hidden>${esc(q.w.e)}</div>`;
  if (q.t === 2) prompt = `<div class="cells" aria-label="${esc(q.w.w)}">${[...q.w.w].map(c=>`<span>${esc(c)}</span>`).join('')}</div><div class="pos">품사: ${esc(q.w.p)}</div>`;
  if (q.t === 3) { const [a, b] = q.w.x.split(q.w.f); prompt = `<div class="sent">${esc(a)}<span class="blank">( &nbsp; )</span>${esc(b)}</div>`; }
  app.innerHTML = `<div class="top"><span><span class="tag">${L.name} · ${L.topik}</span> &nbsp;${TYPE_TAG[q.t]}${q.rv ? ' <span class="rv">복습</span>' : ''}</span><span><b style="color:var(--ink)">${n}</b> / 20</span></div>
  <div class="bar"><i style="width:${(st.i)/20*100}%"></i></div>
  <p class="qtype">${n}. ${TYPES[q.t]}</p>
  <div class="prompt">${prompt}</div>
  <div class="opts">${q.opts.map((o,j)=>`<button class="opt" data-j="${j}"><span class="n">${j+1}</span><span>${esc(label(q,o))}</span></button>`).join('')}</div>
  <p class="fb" id="fb"></p>
  <div class="row"><button class="btn" id="next" disabled>${n === 20 ? '결과 보기' : '다음 문제'}</button></div>
  <p><button class="linkbtn" id="quit">그만두고 단계 다시 고르기</button></p>`;
  app.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => choose(+b.dataset.j)));
  document.getElementById('next').addEventListener('click', next);
  document.getElementById('quit').addEventListener('click', e => {
    if (st.quit) return home();
    st.quit = true; e.target.textContent = '정말 그만둘까요? 한 번 더 누르면 처음 화면으로 가요.';
  });
  const h = document.getElementById('hint');
  if (h) h.addEventListener('click', () => { document.getElementById('hintText').hidden = false; h.remove(); });
  app.querySelector('.opt').focus({preventScroll:true});
}

function choose(j){
  if (st.ans[st.i]) return;
  const q = st.qs[st.i], picked = q.opts[j], ok = picked.id === q.w.id;
  st.ans[st.i] = {ok, picked};
  const stat = store.get('kv-stat-' + st.lv) || {};
  const r = stat[q.w.id] || [0, 0]; r[1]++; if (ok) r[0]++; stat[q.w.id] = r;
  store.set('kv-stat-' + st.lv, stat);
  app.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true;
    if (q.opts[k].id === q.w.id) b.classList.add('ok');
    else if (k === j) b.classList.add('no');
    else b.classList.add('dim');
  });
  const fb = document.getElementById('fb');
  fb.className = 'fb ' + (ok ? 'ok' : 'no');
  fb.textContent = ok ? '정답이에요! 잘했어요.' : `아쉬워요. 정답은 '${label(q, q.w)}'이에요.`;
  const nx = document.getElementById('next'); nx.disabled = false; nx.focus();
}

function next(){
  if (!st.ans[st.i]) return;
  st.i++;
  if (st.i < 20) question(); else result();
}

function hl(x, f){ const i = x.indexOf(f); if (i < 0) return esc(x); return esc(x.slice(0,i)) + '<mark>' + esc(f) + '</mark>' + esc(x.slice(i + f.length)); }

function summary(lv){
  const stat = store.get('kv-stat-' + lv) || {};
  const rs = Object.values(stat).filter(r => r[1] > 0);
  const avg = rs.length ? Math.round(rs.reduce((a, r) => a + r[0] / r[1], 0) / rs.length * 100) : 0;
  return {done: rs.length, avg};
}

function wordList(lv, keep, stay){
  st = null; view = 'list'; listLv = lv;
  const L = LEVELS[lv], stat = store.get('kv-stat-' + lv) || {}, sm = summary(lv);
  const ui = listUI = keep || {q: '', pos: '', sort: 'base'};
  const words = L.words.map(r => { const w = W(r); const s_ = stat[w.id]; w.i = w.idx; w.rate = s_ && s_[1] ? s_[0] / s_[1] : null; w.c = s_ ? s_[0] : 0; w.n = s_ ? s_[1] : 0; return w; });
  app.innerHTML = `<div class="top"><span><span class="tag">단어 목록</span></span><button class="linkbtn" id="back">← 처음 화면으로</button></div>
  <h2>${L.name} 단어 목록 <span style="font-size:.6em;color:var(--mute);font-weight:500">${esc(L.topik)}</span></h2>
  <div class="wtabs">${Object.entries(LEVELS).map(([k, M]) => `<button class="wb${k === lv ? ' on' : ''}" data-wl="${k}" aria-pressed="${k === lv}"><b>${M.name}</b><small>${M.words.length}개</small></button>`).join('')}</div>
  <div class="sum"><div><span>전체 단어</span><b>${L.words.length}</b></div><div><span>푼 단어</span><b>${sm.done}</b></div><div><span>평균 정답률</span><b>${sm.done ? sm.avg + '%' : '–'}</b></div></div>
  <div class="ctl">
    <input id="wq" type="search" placeholder="단어나 뜻으로 찾기" aria-label="단어나 뜻으로 찾기" value="${esc(ui.q)}">
    <select id="wpos" aria-label="품사"><option value="">모든 품사</option>${['명사','동사','형용사','부사'].map(p => `<option${ui.pos === p ? ' selected' : ''}>${p}</option>`).join('')}</select>
    <select id="wsort" aria-label="정렬">${[['base','기본 순서'],['abc','가나다순'],['low','정답률 낮은 순'],['high','정답률 높은 순']].map(([v, t]) => `<option value="${v}"${ui.sort === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
  </div>
  <p class="cnt" id="wcnt"></p>
  <div class="wlist${canEditWords ? ' ed' : ''}"><div class="wr hd"><span class="no">번호</span><span>단어</span><span>뜻</span><span>정답률</span>${canEditWords ? '<span>수정</span>' : ''}</div><div id="wrows"></div></div>
  <p class="note">정답률은 이 기기에서 푼 기록으로 계산해요. 같은 단어를 여러 번 풀면 맞힌 횟수 ÷ 푼 횟수로 보여 줘요.</p>`;
  const draw = () => {
    const q = ui.q.trim().toLowerCase();
    let list = words.filter(w => (!ui.pos || w.p === ui.pos) && (!q || w.w.includes(q) || w.m.includes(q) || w.e.toLowerCase().includes(q)));
    const nr = v => v == null ? -1 : v;
    if (ui.sort === 'abc') list = [...list].sort((a, b) => a.w.localeCompare(b.w, 'ko'));
    if (ui.sort === 'low') list = [...list].sort((a, b) => (a.rate == null) - (b.rate == null) || nr(a.rate) - nr(b.rate) || a.i - b.i);
    if (ui.sort === 'high') list = [...list].sort((a, b) => (a.rate == null) - (b.rate == null) || nr(b.rate) - nr(a.rate) || a.i - b.i);
    document.getElementById('wcnt').textContent = `${list.length}개 단어`;
    document.getElementById('wrows').innerHTML = list.length ? list.map(w => {
      const pct = w.rate == null ? null : Math.round(w.rate * 100);
      const rate = pct == null ? '<span class="rate none">아직 안 풀었어요</span>'
        : `<span class="rate${pct < 50 ? ' low' : ''}"><span class="rb"><i style="width:${pct}%"></i></span><b>${pct}%</b><small>${w.c}/${w.n}</small></span>`;
      return `<div class="wr"><span class="no">${w.i}</span><span class="wd">${esc(w.w)}<small>${esc(w.p)}${w.ed ? ' · <span class="edt">수정됨</span>' : ''}</small></span><span class="mn">${esc(w.m)}<em>${esc(w.e)}</em></span>${rate}${canEditWords ? `<button class="edb" data-ix="${w.idx}" aria-label="${esc(w.w)} 수정">수정</button>` : ''}</div>`;
    }).join('') : '<p class="empty">찾는 단어가 없어요.</p>';
  };
  draw();
  document.getElementById('wrows').addEventListener('click', e => { const b = e.target.closest('.edb'); if (b) editWord(lv, +b.dataset.ix); });
  document.getElementById('wq').addEventListener('input', e => { ui.q = e.target.value; draw(); });
  document.getElementById('wpos').addEventListener('change', e => { ui.pos = e.target.value; draw(); });
  document.getElementById('wsort').addEventListener('change', e => { ui.sort = e.target.value; draw(); });
  document.getElementById('back').addEventListener('click', () => { home(); window.scrollTo({top: 0}); });
  app.querySelectorAll('.wtabs .wb').forEach(b => b.addEventListener('click', () => wordList(b.dataset.wl, {q: '', pos: ui.pos, sort: ui.sort})));
  if (!stay) window.scrollTo({top: 0});
}

function editWord(lv, idx){
  view = 'edit';
  const L = LEVELS[lv], cur = W(L.words[idx - 1]), orig = W(ORIG[lv][idx - 1]);
  app.innerHTML = `<div class="top"><span><span class="tag">단어 수정</span></span><button class="linkbtn" id="back">← 단어 목록으로</button></div>
  <h2>${L.name} ${idx}번 단어 수정</h2>
  <form id="ef" class="ef" novalidate>
    <label for="ew">단어</label>
    <input id="ew" maxlength="40" autocomplete="off">
    <label for="em">뜻</label>
    <textarea id="em" rows="4" maxlength="300"></textarea>
    <dl class="ref">
      <dt>품사</dt><dd>${esc(cur.p)}</dd>
      <dt>영어</dt><dd>${esc(cur.e)}</dd>
      <dt>예문</dt><dd>${hl(cur.x, cur.f)}</dd>
      ${cur.ed ? `<dt>원래 단어</dt><dd>${esc(orig.w)}</dd><dt>원래 뜻</dt><dd>${esc(orig.m)}</dd>` : ''}
    </dl>
    <p class="err" id="eerr" role="alert"></p>
    <div class="row">
      <button type="submit" class="btn" id="esave" disabled>저장</button>
      <button type="button" class="btn ghost" id="ecancel">취소</button>
      ${cur.ed ? '<button type="button" class="linkbtn" id="erevert">처음 내용으로 되돌리기</button>' : ''}
    </div>
    <p class="note">저장하면 이 페이지를 보는 모든 사람의 화면에 바로 반영돼요. 이 단어의 정답률 기록은 그대로 유지돼요. 명사를 다른 단어로 바꾸면 예문에 그 단어가 없을 때 빈칸 문제에서는 빠져요.</p>
  </form>`;
  const ew = document.getElementById('ew'), em = document.getElementById('em'), sv = document.getElementById('esave'), er = document.getElementById('eerr');
  ew.value = cur.w; em.value = cur.m;
  const changed = () => { sv.disabled = ew.value.trim() === cur.w && em.value.trim() === cur.m; er.textContent = ''; };
  ew.addEventListener('input', changed); em.addEventListener('input', changed);
  const back = () => wordList(lv, listUI);
  document.getElementById('back').addEventListener('click', back);
  document.getElementById('ecancel').addEventListener('click', back);
  const rv = document.getElementById('erevert');
  if (rv) rv.addEventListener('click', () => { ew.value = orig.w; em.value = orig.m; changed(); ew.focus(); });
  document.getElementById('ef').addEventListener('submit', async e => {
    e.preventDefault();
    const w = ew.value.trim(), m = em.value.trim();
    if (w === cur.w && m === cur.m) return back();
    if (!w || !m) { er.textContent = '단어와 뜻을 모두 입력해 주세요.'; return; }
    const dupW = L.words.find(r => r[7] !== idx && r[0] === w);
    if (dupW) { er.textContent = `같은 단어가 이미 ${dupW[7]}번에 있어요.`; return; }
    const dupM = L.words.find(r => r[7] !== idx && r[2] === m);
    if (dupM) { er.textContent = `같은 뜻이 이미 ${dupM[7]}번(${dupM[0]})에 있어요. 보기가 겹치지 않도록 다르게 써 주세요.`; return; }
    if (!DB) { er.textContent = '지금은 저장할 수 없어요. 페이지를 새로 열어 다시 시도해 주세요.'; return; }
    sv.disabled = true; sv.textContent = '저장 중…';
    const key = lv + '-' + idx, ref = DB.doc('edits/' + key);
    try {
      if (w === orig.w && m === orig.m) { await ref.delete(); delete EDITS[key]; }
      else { await ref.set({lv, i: idx, w, m, at: Date.now()}); EDITS[key] = {w, m}; }
      applyEdits();
      wordList(lv, listUI);
      toast('저장했어요.');
    } catch (err) {
      const c = err && err.code;
      er.textContent = c === 'invalid_argument' ? '이 계정에는 단어를 수정할 권한이 없어요.' : c === 'quota_exceeded' ? '저장 공간이 가득 찼어요. 관리자에게 알려 주세요.' : '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
      sv.disabled = false; sv.textContent = '저장';
    }
  });
  ew.focus();
  window.scrollTo({top: 0});
}

function refreshView(){
  if (view === 'home') home();
  else if (view === 'list') wordList(listLv, listUI, true);
}

(async () => {
  const cl = window.claude;
  if (!cl || typeof cl.use !== 'function') return;
  try {
    const db = await cl.use('db');
    if (!db) return;
    DB = db;
    db.collection('edits').onSnapshot(snap => {
      const next = {};
      snap.docs.forEach(d => {
        const v = d.data() || {};
        if (typeof v.lv === 'string' && LEVELS[v.lv] && typeof v.i === 'number' && ORIG[v.lv][v.i - 1] && typeof v.w === 'string' && typeof v.m === 'string')
          next[v.lv + '-' + v.i] = {w: v.w.trim().slice(0, 40), m: v.m.trim().slice(0, 300)};
      });
      EDITS = next; applyEdits(); refreshView();
    }, () => {});
    const user = await cl.use('user');
    canEditWords = !!(user && await user.canEdit());
    if (canEditWords) refreshView();
  } catch (e) {}
})();

function result(){
  const L = LEVELS[st.lv];
  const right = st.qs.filter((q,i) => st.ans[i].ok);
  const wrong = st.qs.map((q,i) => ({q, a: st.ans[i], n: i+1})).filter(r => !r.a.ok);
  const score = right.length;
  const seen = store.get('kv-seen-' + st.lv) || {};
  st.qs.forEach(q => { seen[q.w.id] = (seen[q.w.id] || 0) + 1; });
  store.set('kv-seen-' + st.lv, seen);
  let miss = (store.get('kv-miss-' + st.lv) || []).filter(w => !right.some(q => q.w.id === w));
  wrong.forEach(({q}) => { if (!miss.includes(q.w.id)) miss.push(q.w.id); });
  store.set('kv-miss-' + st.lv, miss.slice(-40));
  const prev = store.get('kv-best-' + st.lv);
  if (prev == null || score > prev) store.set('kv-best-' + st.lv, score);
  const msg = score === 20 ? '완벽해요! 모든 단어를 기억하고 있어요.' : score >= 16 ? '아주 잘했어요. 틀린 단어만 한 번 더 보세요.' : score >= 11 ? '좋아요. 오답 노트로 복습하면 더 좋아질 거예요.' : '괜찮아요. 오답 노트를 천천히 읽고 다시 도전해 보세요.';
  const wrongHtml = wrong.length ? wrong.map(({q,a,n}) => `<article class="wc">
      <div class="hd"><span class="w">${esc(q.w.w)}</span><span class="p">${esc(q.w.p)} · ${n}번 · ${TYPE_TAG[q.t]}</span></div>
      <div class="en">${esc(q.w.e)}</div>
      <dl><dt>뜻</dt><dd>${esc(q.w.m)}</dd>
      <dt>사용 예</dt><dd>${hl(q.w.x, q.w.f)}</dd>
      <dt>내 답</dt><dd class="mine">${esc(label(q, a.picked))}</dd></dl>
      <a class="dict" href="${DICT}" target="_blank" rel="noopener" data-w="${esc(q.w.w)}">표준국어대사전에서 ‘${esc(q.w.w)}’ 찾아보기 ↗</a>
    </article>`).join('') : '<p class="empty">틀린 문제가 없어요. 축하해요!</p>';
  const rightHtml = right.length ? right.map(q => `<div class="rc"><b>${esc(q.w.w)}</b><span class="p">${esc(q.w.p)}</span><div>${esc(q.w.m)}</div></div>`).join('') : '<p class="empty">이번에는 맞힌 단어가 없어요. 오답 노트로 먼저 복습해 보세요.</p>';
  app.innerHTML = `<div class="top"><span><span class="tag">${L.name} · ${L.topik}</span> &nbsp;결과</span></div>
  <h2>${esc(msg)}</h2>
  <div class="score">
    <div class="stamp" aria-label="20문제 중 ${score}문제 정답"><div><b>${score}</b><small>/ 20</small></div></div>
    <div class="figs"><div class="fig"><span>정답</span><b>${score}개</b></div><div class="fig bad"><span>오답</span><b>${20-score}개</b></div></div>
  </div>
  <div class="row"><button class="btn" id="again">${L.name} 다시 풀기</button><button class="btn ghost" id="other">다른 단계 고르기</button><button class="btn ghost" id="wlist">${L.name} 단어 목록</button>${wrong.length ? '<button class="btn ghost" id="copy">오답 노트 복사</button>' : ''}</div>
  <h3>오답 노트 (${wrong.length}개)</h3>
  <div class="wrong">${wrongHtml}</div>
  <h3>맞힌 단어 (${right.length}개)</h3>
  <div class="right">${rightHtml}</div>
  <p class="note">‘찾아보기’를 누르면 단어가 복사되고 표준국어대사전이 열려요. 검색창에 붙여 넣어 자세한 뜻과 용례를 확인하세요.</p>`;
  document.getElementById('again').addEventListener('click', () => start(st.lv));
  document.getElementById('other').addEventListener('click', home);
  const lvNow = st.lv;
  document.getElementById('wlist').addEventListener('click', () => wordList(lvNow));
  const cp = document.getElementById('copy');
  if (cp) cp.addEventListener('click', () => {
    const txt = `[${L.name} 오답 노트]\n` + wrong.map(({q}) => `${q.w.w} (${q.w.p}) - ${q.w.m}\n  예) ${q.w.x}`).join('\n') + '\n\n뜻풀이 출처: 국립국어원 「표준국어대사전」(CC BY-SA 2.0 KR), 학습자용으로 일부 수정 / 예문: 한국외국어대학교 한국어문화교육원';
    navigator.clipboard.writeText(txt).then(() => toast('오답 노트를 복사했어요.')).catch(() => toast('복사할 수 없는 환경이에요.'));
  });
  app.querySelectorAll('.dict').forEach(a => a.addEventListener('click', () => {
    const w = a.dataset.w;
    try { navigator.clipboard.writeText(w).then(() => toast(`‘${w}’을(를) 복사했어요. 사전 검색창에 붙여 넣으세요.`)).catch(()=>{}); } catch(e) {}
  }));
  window.scrollTo({top: 0});
}

document.addEventListener('keydown', e => {
  if (!st || st.i >= 20 || !app.querySelector('.opt')) return;
  const k = parseInt(e.key, 10);
  if (k >= 1 && k <= st.qs[st.i].opts.length) choose(k - 1);
  else if (e.key === 'Enter' && st.ans[st.i] && document.activeElement?.id !== 'next') next();
});

home();
}
