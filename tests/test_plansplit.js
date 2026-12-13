// 📅 SYLLABUS 요일별 열 — 주 2회 반(A3 수·금)의 한 주 계획 "수 … / 금 …"을 요일별로 나누고 다시 합친다
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'teacher.html'), 'utf8');

let pass = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + ' :: ' + e.message); process.exitCode = 1; } };

const grab = (re) => { const m = html.match(re); if (!m) throw new Error('못 찾음: ' + re); return m[0]; };
const src = [
  grab(/const WD_LABEL=\{[^\n]*\};/),
  grab(/function clsDays\(c\)\{[^\n]*\}/),
  grab(/function planSplit\(c, content\)\{[\s\S]*?\n  return out;\r?\n\}/),
  grab(/function planJoin\(c, parts\)\{[^\n]*\}/),
  grab(/function planDayText\(c, content, dateStr\)\{[\s\S]*?\n\}/),
].join('\n') + '\n;globalThis.T={planSplit,planJoin,planDayText};';
const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
const { planSplit, planJoin, planDayText } = ctx.T;
const A3 = { weekdays: ['wed', 'fri'] }, ONE = { weekdays: ['sat'] };
const eq = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

ok('수·금 계획을 요일별로 나눈다', () => {
  eq(planSplit(A3, '수 3회 항등식과 나머지정리① / 금 4회 항등식과 나머지정리②'), { wed: '3회 항등식과 나머지정리①', fri: '4회 항등식과 나머지정리②' });
});
ok('요일 표시가 없는 글은 첫 요일 칸으로', () => {
  eq(planSplit(A3, '다항식 복습'), { wed: '다항식 복습', fri: '' });
});
ok('붙어 있는 1/2 같은 글자는 나누지 않는다', () => {
  eq(planSplit(A3, '수 1/2 확률 / 금 휴강'), { wed: '1/2 확률', fri: '휴강' });
});
ok('다시 합치면 원래 글이 된다', () => {
  const t = '수 7회 복소수(진도만) / 금 성탄절 휴강';
  assert.strictEqual(planJoin(A3, planSplit(A3, t)), t);
});
ok('한 요일만 고치고 합치기 — 빈 요일은 빠진다', () => {
  const p = planSplit(A3, '수 5회 인수분해①'); p.fri = '6회 인수분해②';
  assert.strictEqual(planJoin(A3, p), '수 5회 인수분해① / 금 6회 인수분해②');
  p.wed = ''; assert.strictEqual(planJoin(A3, p), '금 6회 인수분해②');
});
ok('대시보드 오늘 진도 — 그날 요일 몫만', () => {
  const t = '수 3회 A / 금 4회 B';
  assert.strictEqual(planDayText(A3, t, '2026-12-09'), '3회 A');   // 수
  assert.strictEqual(planDayText(A3, t, '2026-12-11'), '4회 B');   // 금
  assert.strictEqual(planDayText(A3, t, '2026-12-10'), t);         // 수업 없는 요일 → 전체
  assert.strictEqual(planDayText(ONE, '지수', '2026-12-12'), '지수'); // 주 1회 반은 그대로
});

console.log(`plansplit: ${pass} passed`);
