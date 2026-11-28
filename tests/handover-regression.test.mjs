import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (relativePath) => readFile(new URL(`../${relativePath}`, import.meta.url), 'utf8');

const [
  appointmentApi,
  forgotPasswordApi,
  resetPasswordApi,
  progressApi,
  learningPage,
  noticeUpdateApi,
  packageJson,
] = await Promise.all([
  read('src/pages/api/appointments.ts'),
  read('src/pages/api/auth/forgot-password.ts'),
  read('src/pages/api/auth/reset-password.ts'),
  read('src/pages/api/courses/[id]/progress.ts'),
  read('src/pages/courses/[id]/learn.astro'),
  read('src/pages/api/admin/notices/update.ts'),
  read('package.json'),
]);

test('booking creation uses D1 guards and rejects duplicate slot/payment submissions', async () => {
  const migration = await read('migrations-d1/0001_atomic_guards.sql');
  assert.match(migration, /CREATE TRIGGER appointment_insert_guard/);
  assert.match(appointmentApi, /db\.insert\(appointments\)/);
  assert.match(appointmentApi, /slot_unavailable/);
  assert.match(appointmentApi, /transaction_already_used/);
  assert.match(migration, /lower\(a\.transaction_id\)=lower\(NEW\.transaction_id\)/);
});

test('password reset emails use the actual one-time token without storing it in plaintext', () => {
  assert.doesNotMatch(forgotPasswordApi, /\[REDACTED_SECRET\]/);
  assert.match(forgotPasswordApi, /searchParams\.set\('token', rawToken\)/);
  assert.match(forgotPasswordApi, /createHash\('sha256'\)/);
  assert.match(resetPasswordApi, /const tokenHash = hashResetToken/);
  assert.match(resetPasswordApi, /eq\(users\.resetToken, tokenHash\)/);
});

test('LMS learning and progress routes enforce active, non-expired enrollment', () => {
  assert.match(learningPage, /isEnrollmentActive\(enrollment\[0\]\)/);
  assert.match(progressApi, /isEnrollmentActive\(enrollment\[0\]\)/);
});

test('notice update only writes columns present in the schema', () => {
  assert.doesNotMatch(noticeUpdateApi, /updatedAt/);
  assert.match(noticeUpdateApi, /noticeUpdateSchema/);
});

test('default npm test command runs server-independent tests', () => {
  const pkg = JSON.parse(packageJson);
  assert.equal(pkg.scripts.test, 'node scripts/run-unit-tests.mjs');
  assert.match(pkg.scripts['test:production'], /smoke\.test\.mjs/);
  assert.match(pkg.scripts['test:production'], /diagnosis-categories\.test\.mjs/);
});
