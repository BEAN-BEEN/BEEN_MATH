// 수업 전 브리핑 — 오늘 인원 · 검사 숙제 제출 · 많이 틀린 문제 (classBrief / briefHtml / briefText)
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
const DAY = '2026-12-09';
const bal = (h, tag) => (h.split('<' + tag).length - 1) === (h.split('</' + tag + '>').length - 1);

ok('스크립트가 에러 없이 올라간다', () => assert.strictEqual(T.__err, null));

const C = { id: 'a3', name: '예비고1 A3' };
set('CLASSES', [C, { id: 'x1', name: 'MP X1' }]);
const st = (id, name, extra) => Object.assign({ id, name, classIds: ['a3'], classNames: ['예비고1 A3'], status: '재원' }, extra || {});
set('STUDENTS_CACHE', [
  st('s1', '김하나'), st('s2', '이두리'), st('s3', '박세나'), st('s4', '최네모'), st('s5', '정다섯'),
  st('s6', '퇴원생', { status: '퇴원' }),
  { id: 'o1', name: '다른반', classIds: ['x1'], classNames: ['MP X1'], status: '재원' }
]);
set('ASSIGNMENTS_CACHE', [
  { id: 'h1', classId: 'a3', title: '마플시너지 공통수학1 · 나머지정리', startDate: '2026-12-04', dueDate: DAY, probLabel: '83~104, 111~114, 119, 120, 121~180' },
  { id: 'h0', classId: 'a3', title: '지난 숙제', startDate: '2026-12-02', dueDate: '2026-12-04', probStart: 1, probEnd: 50 },
  { id: 'hx', classId: 'x1', title: '다른 반 숙제', startDate: '2026-12-04', dueDate: DAY, probStart: 1, probEnd: 9 }
]);
set('SUBMISSIONS_CACHE', [
  { id: 'b1', assignmentId: 'h1', studentId: 's1', studentName: '김하나', wrongNos: [142, 150, 88] },
  { id: 'b2', assignmentId: 'h1', studentId: 's2', studentName: '이두리', wrongNos: ['142', '150', '150'] },   // 같은 번호 두 번 → 한 번만
  { id: 'b3', assignmentId: 'h1', studentId: 's3', studentName: '박세나', wrongNos: [142, 'H3'] },
  { id: 'b4', assignmentId: 'h1', studentId: 's4', studentName: '최네모', rejected: true, wrongNos: [142] },     // 반려 → 안 낸 것
  { id: 'b9', assignmentId: 'h0', studentId: 's5', studentName: '정다섯', wrongNos: [142, 142] },              // 다른 숙제 → 안 섞임
  { id: 'bx', assignmentId: 'hx', studentId: 'o1', studentName: '다른반', wrongNos: [142] }
]);
set('ABSENCES_CACHE', [{ id: 'ab1', date: DAY, studentId: 's5', classId: 'a3' }, { id: 'ab2', date: '2026-12-08', studentId: 's1', classId: 'a3' }]);

const b = T.classBrief(C, DAY, get('SUBMISSIONS_CACHE'));
ok('인원: 재원 5명 중 결석 1명 → 4명 올 예정 (퇴원생·다른 반 빠짐, 다른 날 결석 무시)', () => {
  assert.strictEqual(b.total, 5); assert.strictEqual(b.coming, 4); assert.strictEqual(b.absent.join(','), '정다섯');
});
ok('숙제: 오늘 마감인 이 반 숙제만 (지난 숙제·다른 반 숙제 제외)', () => {
  assert.strictEqual(b.hws.length, 1); assert.strictEqual(b.hws[0].a.id, 'h1');
});
ok('제출: 3/5 · 반려는 안 낸 것 · 결석생은 (결석) 표시', () => {
  const x = b.hws[0];
  assert.strictEqual(x.submitted, 3); assert.strictEqual(x.total, 5);
  assert.strictEqual(x.missing.map(m => m.name + (m.absent ? '*' : '')).join(','), '최네모,정다섯*');
});
ok('많이 틀린 문제: 142번 3명 > 150번 2명, 1명짜리는 빼고 개수만', () => {
  const x = b.hws[0];
  assert.strictEqual(x.entered, 3);
  assert.strictEqual(x.top.map(r => r.no + ':' + r.cnt).join(','), '142:3,150:2');
  assert.strictEqual(x.singles, 2);                    // 88, H3
  assert.strictEqual(x.top[0].names.join(','), '김하나,이두리,박세나');
});
ok('화면 조각: 태그 균형 · 숫자 · 이름이 보인다', () => {
  const h = T.briefHtml(b);
  assert.ok(bal(h, 'div') && bal(h, 'span'));
  assert.ok(h.includes('수업 전 브리핑') && h.includes('142번 3명') && h.includes('150번 2명') && h.includes('3명 기준'));
  assert.ok(h.includes('최네모') && h.includes('(결석)'));
});
ok('보고 글: 반 한 줄 + 숙제 + 볼 문제', () => {
  const t = T.briefText(C, DAY);
  assert.ok(t.startsWith('[예비고1 A3] 4/5명 · 결석 정다섯'), t);
  assert.ok(t.includes('3/5 제출 · 안 냄 최네모, 정다섯(결석)'), t);
  assert.ok(t.includes('볼 문제: 142번 3명, 150번 2명 (3명 기준)'), t);
});
ok('숙제가 없는 날·사진 숙제·아직 아무도 번호를 안 낸 경우', () => {
  const none = T.classBrief(C, '2026-12-10', []);
  assert.strictEqual(none.hws.length, 0);
  assert.ok(T.briefHtml(none).includes('오늘 검사할 숙제 없음'));
  set('ASSIGNMENTS_CACHE', [{ id: 'p1', classId: 'a3', title: '사진 숙제', dueDate: DAY }, { id: 'q1', classId: 'a3', title: '번호 숙제', dueDate: DAY, probStart: 1, probEnd: 5 }]);
  const pb = T.classBrief(C, DAY, [{ assignmentId: 'p1', studentId: 's1' }]);
  const h = T.briefHtml(pb);
  assert.ok(h.includes('사진 숙제라 틀린 번호가 없어요') && h.includes('틀린 번호를 낸 학생이 아직 없어요'));
  assert.strictEqual(pb.hws[0].submitted, 1);
});
ok('위험한 글자는 화면에서 이스케이프', () => {
  set('STUDENTS_CACHE', [st('z1', '<b>해킹</b>')]);
  set('ABSENCES_CACHE', [{ date: DAY, studentId: 'z1' }]);
  const h = T.briefHtml(T.classBrief(C, DAY, []));
  assert.ok(!h.includes('<b>해킹') && h.includes('&lt;b>해킹'));
});
ok('오늘 수업 반 카드 안에 브리핑이 들어간다', () => {
  set('STUDENTS_CACHE', [st('s1', '김하나')]); set('ABSENCES_CACHE', []);
  set('ASSIGNMENTS_CACHE', [{ id: 'h1', classId: 'a3', title: '숙제', dueDate: T.bmToday(), probStart: 1, probEnd: 9 }]);
  set('dashDateStr', null);
  const h = T.todayRosterHtml([C], [{ assignmentId: 'h1', studentId: 's1', studentName: '김하나', wrongNos: [3] }]);
  const i=h.indexOf('수업 전 브리핑'); assert.ok(i>0 && h.includes('1</b>/1 제출'));
});

console.log(`\n${pass} passed`);
