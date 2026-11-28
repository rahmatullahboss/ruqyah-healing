import { withLocalD1 } from './d1-local.mjs';
import {
  courses,
  courseModules,
  courseLessons,
  courseQuizzes,
  courseQuizQuestions,
} from '../src/db/schema.js';
import { getDemoCourseContentRows } from '../src/data/demo-courses.js';


function updateSet(row) {
  const { id: _id, ...set } = row;
  return set;
}

async function upsertRows(db, table, rows, label) {
  for (const row of rows) {
    await db.insert(table)
      .values(row)
      .onConflictDoUpdate({
        target: table.id,
        set: updateSet(row),
      });
  }

  console.log(`✓ ${rows.length} ${label} upserted`);
}

async function run(db) {
  const rows = getDemoCourseContentRows();

  console.log('Seeding Ruqyah Healing demo courses...');
  await upsertRows(db, courses, rows.courses, 'courses');
  await upsertRows(db, courseModules, rows.modules, 'course modules');
  await upsertRows(db, courseLessons, rows.lessons, 'course lessons');
  await upsertRows(db, courseQuizzes, rows.quizzes, 'course quizzes');
  await upsertRows(db, courseQuizQuestions, rows.quizQuestions, 'quiz questions');

  console.log('Demo courses are ready for the public Courses section.');
}

withLocalD1(run).catch((error) => {
  console.error('Error seeding demo courses:', error);
  process.exit(1);
});
