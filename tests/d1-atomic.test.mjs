import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import { eq } from 'drizzle-orm';
import { createDb, isD1Error } from '../src/db/client.js';
import { appointments, courses, courseQuizzes, courseQuizAttempts, courseEnrollments, courseOrders, coursePayments, courseModules } from '../src/db/schema.js';

async function fixture(fn) {
  const mf = new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'ruqyah-guard-test'}});
  try {
    const binding=await mf.getD1Database('DB');
    for(const filename of ['0000_fresh_romulus.sql','0001_atomic_guards.sql']) {
      const text=await readFile(new URL('../migrations-d1/'+filename,import.meta.url),'utf8');
      await binding.batch(text.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>binding.prepare(s)));
    }
    await fn(createDb(binding));
  } finally { await mf.dispose(); }
}
const appointment=(id,date,time,transactionId,status='pending')=>({id,fullName:'Fixture',age:'30',gender:'male',religion:'fixture',duration:'fixture',serviceMode:'online',sessionFormat:'fixture',treatmentTypeKey:'fixture',treatmentTypeLabel:'Fixture',preferredDate:date,preferredTime:time,address:'Fixture',phone:'01000000000',problem:'Fixture',paymentMethod:'bkash',transactionId,paymentTimestamp:'fixture',status});
const course={id:'c',title:'Fixture',instructor:'Fixture',classCount:'1',hours:'1',level:'beginner',desc:'Fixture',image:'fixture'};
test('D1: concurrent booking prevents duplicate slot and case-insensitive payment',()=>fixture(async db=>{
  const results=await Promise.allSettled([db.insert(appointments).values(appointment('a','2030-01-01','10:00','Fixture1')),db.insert(appointments).values(appointment('b','2030-01-01','10:00','Fixture2'))]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.ok(isD1Error(results.find(x=>x.status==='rejected').reason,'APPOINTMENT_SLOT_TAKEN'));
  const saved=(await db.select().from(appointments))[0];
  await assert.rejects(db.insert(appointments).values(appointment('c','2030-01-02','10:00',saved.transactionId.toUpperCase())),e=>isD1Error(e,'APPOINTMENT_TRANSACTION_USED'));
  await db.insert(appointments).values(appointment('d','2030-01-01','10:00','Fixture3','cancelled'));
  await assert.rejects(db.update(appointments).set({status:'pending'}).where(eq(appointments.id,'d')),e=>isD1Error(e,'APPOINTMENT_SLOT_TAKEN'));
  await db.update(appointments).set({status:'cancelled'}).where(eq(appointments.id,saved.id));
  await db.update(appointments).set({status:'pending'}).where(eq(appointments.id,'d'));
  assert.equal((await db.select().from(appointments).where(eq(appointments.id,'d')))[0].status,'pending');
}));
test('D1: simultaneous quiz submissions enforce maximum attempts',()=>fixture(async db=>{
  await db.insert(courses).values(course);
  await db.insert(courseQuizzes).values({id:'q',courseId:'c',title:'Quiz',maxAttempts:1});
  const results=await Promise.allSettled(['a','b'].map(id=>db.insert(courseQuizAttempts).values({id,userId:'u',courseId:'c',quizId:'q'})));
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.ok(isD1Error(results.find(x=>x.status==='rejected').reason,'MAX_ATTEMPTS_REACHED'));
}));
test('D1: enrollment payment batch rollback and deletion history guard',()=>fixture(async db=>{
  await db.insert(courses).values(course);
  const add=(id,u,txn)=>db.batch([
    db.insert(courseEnrollments).values({id,userId:u,courseId:'c'}),
    db.insert(courseOrders).values({id:'o'+id,userId:u,courseId:'c',enrollmentId:id}),
    db.insert(coursePayments).values({id:'p'+id,userId:u,courseId:'c',enrollmentId:id,orderId:'o'+id,method:'bkash',transactionId:txn}),
  ]);
  await add('e1','u1','fixture-payment');
  await assert.rejects(add('e2','u2','fixture-payment'));
  assert.equal((await db.select().from(courseEnrollments)).length,1);
  assert.equal((await db.select().from(courseOrders)).length,1);
  assert.equal((await db.select().from(coursePayments)).length,1);
  await db.batch([db.update(courseEnrollments).set({status:'approved'}).where(eq(courseEnrollments.id,'e1')),db.update(courseOrders).set({status:'paid'}).where(eq(courseOrders.enrollmentId,'e1')),db.update(coursePayments).set({status:'verified'}).where(eq(coursePayments.enrollmentId,'e1'))]);
  assert.equal((await db.select().from(courseEnrollments))[0].status,'approved');
  assert.equal((await db.select().from(courseOrders))[0].status,'paid');
  assert.equal((await db.select().from(coursePayments))[0].status,'verified');
  await db.insert(courseModules).values({id:'m',courseId:'c',title:'Fixture'});
  await assert.rejects(db.batch([db.delete(courseModules).where(eq(courseModules.courseId,'c')),db.delete(courses).where(eq(courses.id,'c'))]),e=>isD1Error(e,'COURSE_HAS_HISTORY'));
  assert.equal((await db.select().from(courseModules)).length,1);
}));
