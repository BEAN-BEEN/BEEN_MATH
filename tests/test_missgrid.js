// 오답 한눈에 — 반 카드의 학생 × 문항 표 (Daily Test O/X 토글, 숙제·프린트 틀린 번호)
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let pass = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + ' :: ' + e.message); process.exitCode = 1; } };

function load(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const out = []; let i = 0;
  for (;;) {
    const s = html.indexOf('<script', i); if (s < 0) break;
    const gt = html.indexOf('>', s), head = html.slice(s, gt), e = html.indexOf('</script>', gt);
    if (e < 0) break;
    if (!head.includes('src=')) out.push(html.slice(gt + 1, e));
    i = e + 9;
  }
  const src = out.join('\n;\n') + '\n;globalThis.__get=(n)=>eval(n);globalThis.__set=(n,v)=>eval(n+"=v");';
  const els = {};
  const el = (id) => { if (!els[id]) els[id] = { id, value: '', innerHTML: '' }; return els[id]; };
  const sb = {
    console, setTimeout: () => {}, clearTimeout, setInterval, clearInterval,
    document: { getElementById: (id) => el(id), addEventListener: () => {}, querySelectorAll: () => [], createElement: () => ({}), body: {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    location: { href: '', search: '', replace: () => {} },
    navigator: { userAgent: 'node' }, alert: () => {}, confirm: () => true, prompt: () => '',
    addEventListener: () => {}, removeEventListener: () => {}, matchMedia: () => ({ matches: false, addListener: () => {} }),
    firebase: { initializeApp: () => {}, firestore: Object.assign(() => ({}), { FieldValue: class {} }), auth: () => ({}), storage: () => ({}) }
  };
  sb.window = sb; sb.globalThis = sb; sb.self = sb;
  vm.createContext(sb);
  let err = null;
  try { vm.runInContext(src, sb, { filename: file }); } catch (e) { err = e; }
  sb.__els = els; sb.__err = err;
  sb.showToast = () => {};
  return sb;
}


const T = load('teacher.html');
const get = n => T.__get(n), set = (n, v) => T.__set(n, v);
const bal = (h, tag) => (h.split('<' + tag).length - 1) === (h.split('</' + tag + '>').length - 1);
ok('스크립트가 에러 없이 올라간다', () => assert.strictEqual(T.__err, null));

const C = { id: 'a3', name: '예비고1 A3' };
set('CLASSES', [C]);
const st = (id, name) => ({ id, name, classIds: ['a3'], classNames: ['예비고1 A3'], status: '재원' });
set('STUDENTS_CACHE', [st('s1', '김하나'), st('s2', '이두리'), st('s3', '박세나'), st('s4', '최네모')]);
const an = [1, 2, 3].map(n => ({ no: String(n), answer: '5', points: '1', difficulty: '중' }));
set('EXAMS_CACHE', [
  { id: 'e1', classId: 'a3', className: '예비고1 A3', title: '12월 4일 Daily Test', date: '2026-12-04', kind: '데일리', maxScore: 3, analysis: an, answerKey: { 1: '5', 2: '5', 3: '96' } },
  { id: 'e0', classId: 'a3', title: '옛 테스트', date: '2026-11-01', analysis: an, maxScore: 3 }
]);
set('EXAMSUBS_CACHE', [
  { id: 'x1', examId: 'e1', studentId: 's1', studentName: '김하나', score: 1 },                      // 점수만
  { id: 'x2', examId: 'e1', studentId: 's2', studentName: '이두리', score: 2, wrongNos: '3', oxTs: 1 }, // O/X 기록
  { id: 'x3', examId: 'e1', studentId: 's3', studentName: '박세나', score: 3, wrongNos: '', oxTs: 1 }
]);
set('ASSIGNMENTS_CACHE', [
  { id: 'p1', classId: 'a3', title: '추가 프린트 · 나머지정리', startDate: '2026-12-05', dueDate: '2026-12-09', probStart: 1, probEnd: 12 },
  { id: 'h1', classId: 'a3', title: '마플시너지 숙제', startDate: '2026-12-04', dueDate: '2026-12-09', probLabel: '83~104, 121~180' },
  { id: 'h9', classId: 'a3', title: '번호 없는 숙제', startDate: '2026-12-06', dueDate: '2026-12-09' }
]);
set('SUBMISSIONS_CACHE', [
  { id: 'u1', assignmentId: 'h1', studentId: 's1', studentName: '김하나', wrongNos: ['90', '142'] },
  { id: 'u2', assignmentId: 'h1', studentId: 's2', studentName: '이두리', wrongNos: ['142', '150'] },
  { id: 'u3', assignmentId: 'h1', studentId: 's3', studentName: '박세나', rejected: true, wrongNos: ['83'] },
  { id: 'u4', assignmentId: 'p1', studentId: 's4', studentName: '최네모', wrongNos: ['2', '7'] }
]);
set('ABSENCES_CACHE', [{ studentId: 's4', date: '2026-12-04' }]);

ok('목록 = 이 반 시험·번호 있는 숙제, 최근 순 (번호 없는 숙제는 빠짐)', () => {
  const it = T.missItems('a3');
  assert.strictEqual(it.map(x => x.type + ':' + x.id).join(','), 'a:p1,e:e1,a:h1,e:e0');
});
ok('Daily Test 표 — 문항 1~3, 점수만 있는 학생은 모름, 미응시도 줄로', () => {
  const it = T.missItems('a3').find(x => x.id === 'e1');
  const g = T.missGrid(it, 'a3');
  assert.strictEqual(g.nos.join(','), '1,2,3');
  const r = id => g.rows.find(x => x.st.id === id);
  assert.strictEqual(r('s1').known, false); assert.strictEqual(r('s1').score, 1);
  assert.strictEqual(r('s2').wrong.join(','), '3');
  assert.strictEqual(r('s3').known, true); assert.strictEqual(r('s3').wrong.length, 0);
  assert.strictEqual(r('s4').sub, null); assert.strictEqual(r('s4').absent, true);
  assert.strictEqual(g.entered, 2); assert.strictEqual(g.cnt['3'], 1); assert.strictEqual(g.top.join(','), '3');
});
ok('숙제 표 — 번호가 많으면 틀린 번호만 칸, 반려 제출은 안 셈', () => {
  const g = T.missGrid(T.missItems('a3').find(x => x.id === 'h1'), 'a3');
  assert.strictEqual(g.nos.join(','), '90,142,150');
  assert.strictEqual(g.cnt['142'], 2); assert.strictEqual(g.top[0], '142');
  assert.strictEqual(g.rows.find(x => x.st.id === 's3').known, false);
});
ok('프린트 표 — 12문제면 1~12 전부 칸', () => {
  const g = T.missGrid(T.missItems('a3').find(x => x.id === 'p1'), 'a3');
  assert.strictEqual(g.nos.length, 12); assert.strictEqual(g.nos[0], '1'); assert.strictEqual(g.nos[11], '12');
  assert.strictEqual(g.cnt['7'], 1);
});
ok('점수 계산 — 1점짜리 3문항에서 하나 틀리면 2점', () => {
  const e = get('EXAMS_CACHE')[0];
  assert.strictEqual(T.missExamScore(e, ['3'], new Set()), 2);
  assert.strictEqual(T.missExamScore(e, [], new Set()), 3);
});
ok('점수만 있어도 만점이면 다 맞음으로, 아니면 모름', () => {
  const e = get('EXAMS_CACHE')[0];
  assert.strictEqual(T.missExamWrong(e, { score: 3 }).length, 0);
  assert.strictEqual(T.missExamWrong(e, { score: '3' }).length, 0);
  assert.strictEqual(T.missExamWrong(e, { score: 2 }), null);
  assert.strictEqual(T.missExamWrong(e, null), null);
});
ok('반 카드 HTML — 태그 짝이 맞고, 고른 항목 표가 나온다', () => {
  set('dashMissSel', { a3: 'e:e1' });
  const h = T.dashMissHtml(C);
  ['div', 'table', 'tr', 'td', 'details', 'button', 'summary'].forEach(t => assert.ok(bal(h, t), t + ' 짝'));
  assert.ok(h.includes('오답 한눈에')); assert.ok(h.includes("doMissToggle('e1','s1','2')"));
  assert.ok(h.includes('번호?'));          // 점수만 있는 학생 표시
});
ok('숙제를 고르면 안 낸 학생에게 번호 입력칸', () => {
  set('dashMissSel', { a3: 'a:h1' });
  const h = T.dashMissHtml(C);
  assert.ok(h.includes("doMissHwSave('h1','s4'"));
  assert.ok(!h.includes("doMissHwSave('h1','s1'"));
});
ok('이름에 < 가 있어도 깨지지 않는다', () => {
  const s = get('STUDENTS_CACHE'); s.push(st('s5', '<b>나쁜</b>')); set('STUDENTS_CACHE', s);
  set('dashMissSel', { a3: 'e:e1' });
  assert.ok(!T.dashMissHtml(C).includes('<b>나쁜'));
});
ok('기록이 없는 반은 아무것도 안 그린다', () => {
  assert.strictEqual(T.dashMissHtml({ id: 'zz', name: '빈 반' }), '');
});

// 저장 — 가짜 db
const writes = [];
set('db', { collection: (c) => ({
  doc: (id) => ({ update: async (d) => { writes.push({ c, id, op: 'update', d }); } }),
  add: async (d) => { writes.push({ c, op: 'add', d }); return { id: 'new' + writes.length }; }
}) });
T.rDashboard = () => {};
(async () => {
  await T.doMissToggle('e1', 's1', '2');     // 점수만 있던 학생: 2번 X → 나머지 O, 2점
  const w1 = writes[0];
  ok('토글 저장 — 점수만 있던 학생은 누른 번호만 X, 점수 2', () => {
    assert.strictEqual(w1.c, 'examSubs'); assert.strictEqual(w1.id, 'x1');
    assert.strictEqual(w1.d.wrongNos, '2'); assert.strictEqual(w1.d.score, 2);
  });
  await T.doMissToggle('e1', 's2', '3');     // X였던 3번을 O로
  ok('토글 저장 — X를 다시 누르면 O, 만점', () => {
    assert.strictEqual(writes[1].d.wrongNos, ''); assert.strictEqual(writes[1].d.score, 3);
  });
  await T.doMissToggle('e1', 's4', '1');     // 기록 없는 학생 → 새 문서
  ok('토글 저장 — 기록 없던 학생은 새로 만든다', () => {
    assert.strictEqual(writes[2].op, 'add'); assert.strictEqual(writes[2].d.studentId, 's4'); assert.strictEqual(writes[2].d.examId, 'e1');
  });
  const n0 = writes.length;
  await T.doMissHwSave('h1', 's4', '85, 200');
  ok('숙제 번호 — 범위 밖 번호(200)면 저장 안 함', () => assert.strictEqual(writes.length, n0));
  await T.doMissHwSave('h1', 's4', '85, 121~123');
  ok('숙제 번호 — 범위 안이면 선생님 검사로 새 제출', () => {
    const w = writes[writes.length - 1];
    assert.strictEqual(w.op, 'add'); assert.strictEqual(w.d.wrongNos.join(','), '85,121,122,123'); assert.strictEqual(w.d.byTeacher, true);
  });
  await T.doMissHwSave('h1', 's3', '0');     // 반려된 제출만 있음 → 새로
  ok('숙제 번호 — 0이면 다 맞음(빈 목록)', () => {
    const w = writes[writes.length - 1]; assert.strictEqual(w.d.wrongNos.length, 0);
  });
  console.log(`\n${pass} passed`);
})();
