// 시즌 · 개별 숙제 — 새 시즌에 들어가면 지난 밀린 숙제가 학생 첫 화면에 쌓이면 안 된다.
//   그리고 개별 숙제는 고른 학생에게만 가야 한다(선생님 명단과 학생 화면이 같은 기준).
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const ROOT = require('path').join(__dirname, '..');

let pass = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + ' :: ' + e.message); process.exitCode = 1; } };

function load(file) {
  const html = fs.readFileSync(ROOT + '/' + file, 'utf8');
  const out = []; let i = 0;
  for (;;) {
    const s = html.indexOf('<script', i); if (s < 0) break;
    const gt = html.indexOf('>', s), head = html.slice(s, gt), e = html.indexOf('</script>', gt);
    if (e < 0) break;
    if (!head.includes('src=')) out.push(html.slice(gt + 1, e));
    i = e + 9;
  }
  const sb = {
    console, setTimeout: () => {}, clearTimeout, setInterval, clearInterval,
    document: { getElementById: () => null, addEventListener: () => {}, querySelectorAll: () => [], createElement: () => ({}), body: {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    location: { href: '', search: '', replace: () => {} },
    navigator: { userAgent: 'node' }, alert: () => {}, confirm: () => true, prompt: () => '',
    addEventListener: () => {}, removeEventListener: () => {}, matchMedia: () => ({ matches: false, addListener: () => {} }),
    firebase: { initializeApp: () => {}, firestore: Object.assign(() => ({}), { FieldValue: class {} }), auth: () => ({}), storage: () => ({}) },
    requireRole: () => {}, bmAuthReady: Promise.resolve(), showToast: () => {},
    db: { collection: () => ({ get: async () => ({ docs: [] }), doc: () => ({}), add: async () => ({}) }) }
  };
  sb.window = sb; sb.globalThis = sb; sb.self = sb;
  vm.createContext(sb);
  try { vm.runInContext(out.join('\n;\n') + '\n;globalThis.__get=(n)=>eval(n);globalThis.__set=(n,v)=>eval(n+"=v");', sb, { filename: file }); } catch (e) {}
  return sb;
}
// 📋 숙제 명단 = 검사하는 수업 날(마감일) 그 반 명단 — 2026-12-01 이후에 낸 숙제부터
//   12/5 첫 수업에 내고 12/6에 반 편성이 바뀐 MA X2: 20명이 대상인데 18명(옛 명단)으로 잡히던 문제.
const T = load('teacher.html');
const S = load('student.html');

const X2 = 'x2', X3 = 'x3';
const A_X2 = { id: 'a2', classId: X2, startDate: '2026-12-05', dueDate: '2026-12-12' };
const A_X3 = { id: 'a3', classId: X3, startDate: '2026-12-05', dueDate: '2026-12-12' };
const studs = [
  { id: 'keep', name: '그대로', classIds: [X2], status: '재원', enrollDate: '2026-12-01', classHistory: [{ classId: X2, from: '2026-12-01', to: '' }] },
  { id: 'in', name: '옮겨옴', classIds: [X2], status: '재원', enrollDate: '2026-12-01', classHistory: [{ classId: X3, from: '2026-12-01', to: '2026-12-06' }, { classId: X2, from: '2026-12-06', to: '' }] },
  { id: 'new', name: '새등록', classIds: [X2], status: '재원', enrollDate: '2026-12-06', classHistory: [{ classId: X2, from: '2026-12-06', to: '' }] },
  { id: 'out', name: '마감날옮김', classIds: [X3], status: '재원', enrollDate: '2026-12-01', classHistory: [{ classId: X2, from: '2026-12-01', to: '2026-12-12' }, { classId: X3, from: '2026-12-12', to: '' }] }
];
const names = arr => arr.map(s => s.name).sort().join(',');

console.log('\n선생님 명단');
ok('X2 — 마감일에 X2인 학생만 (옮겨온·새로 온 학생 포함, 마감날 떠난 학생 제외)', () => {
  T.__set('STUDENTS_CACHE', studs);
  assert.strictEqual(names(T.hwStudents(A_X2)), ['그대로', '새등록', '옮겨옴'].sort().join(','));
});
ok('X3 — 마감날 들어오는 학생이 X3 몫, 12/6에 나간 학생은 빠짐', () => {
  T.__set('STUDENTS_CACHE', studs);
  assert.strictEqual(names(T.hwStudents(A_X3)), '마감날옮김');
});
ok('12/1 전에 낸 숙제는 예전처럼 출제일 기준', () => {
  T.__set('STUDENTS_CACHE', [
    { id: 'm', name: '중간이동', classIds: [X3], status: '재원', classHistory: [{ classId: X2, from: '', to: '2026-09-10' }, { classId: X3, from: '2026-09-10', to: '' }] }
  ]);
  const old = { classId: X2, startDate: '2026-09-05', dueDate: '2026-09-12' };
  assert.strictEqual(names(T.hwStudents(old)), '중간이동');
  assert.strictEqual(T.hwRosterDate(old), '2026-09-05');
});
ok('마감일이 없으면 출제일로', () => {
  assert.strictEqual(T.hwRosterDate({ startDate: '2026-12-05' }), '2026-12-05');
  assert.strictEqual(T.hwRosterDate({ startDate: '2026-12-05', dueDate: '2026-12-12' }), '2026-12-12');
});
ok('마감일 뒤에 등록한 학생은 여전히 빠짐', () => {
  T.__set('STUDENTS_CACHE', [{ id: 'l', name: '늦게', classIds: [X2], status: '재원', enrollDate: '2026-12-13', classHistory: [{ classId: X2, from: '2026-12-13', to: '' }] }]);
  assert.strictEqual(T.hwStudents(A_X2).length, 0);
});

console.log('\n학생 화면도 같은 명단');
function studentSees(st, asgns) {
  S.__set('S_ASSIGNMENTS', asgns);
  S.__set('S_SUBMISSIONS', []);
  S.__set('S_CLASSHISTORY', st.classHistory);
  S.__set('S_ENROLL', st.enrollDate || '');
  const me = S.__get('STUDENT'); me.id = st.id; me.name = st.name; me.classIds = st.classIds;
  return S.getAssignments().map(a => a.id).sort().join(',');
}
for (const st of studs) {
  ok('양쪽 일치 — ' + st.name, () => {
    T.__set('STUDENTS_CACHE', studs);
    const want = [A_X2, A_X3].filter(a => T.hwStudents(a).some(s => s.id === st.id)).map(a => a.id).sort().join(',');
    assert.strictEqual(studentSees(st, [A_X2, A_X3]), want);
  });
}

console.log('\n' + pass + ' passed');
