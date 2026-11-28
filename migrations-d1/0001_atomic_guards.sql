-- Apply after historical import and verification. Existing duplicates are retained.
-- These guards reject only new booking conflicts or slot-changing/reactivating edits.
CREATE TRIGGER appointment_insert_guard BEFORE INSERT ON appointments
BEGIN
  SELECT CASE WHEN NEW.status IN ('pending','confirmed','completed') AND EXISTS (
    SELECT 1 FROM appointments a WHERE a.preferred_date=NEW.preferred_date AND a.preferred_time=NEW.preferred_time
      AND a.status IN ('pending','confirmed','completed')
  ) THEN RAISE(ABORT,'APPOINTMENT_SLOT_TAKEN') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM appointments a WHERE a.payment_method=NEW.payment_method AND lower(a.transaction_id)=lower(NEW.transaction_id)
  ) THEN RAISE(ABORT,'APPOINTMENT_TRANSACTION_USED') END;
END;
--> statement-breakpoint
CREATE TRIGGER appointment_update_slot_guard BEFORE UPDATE OF preferred_date,preferred_time,status ON appointments
WHEN NEW.status IN ('pending','confirmed','completed') AND
  (OLD.status NOT IN ('pending','confirmed','completed') OR NEW.preferred_date<>OLD.preferred_date OR NEW.preferred_time<>OLD.preferred_time)
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM appointments a WHERE a.id<>OLD.id AND a.preferred_date=NEW.preferred_date AND a.preferred_time=NEW.preferred_time
      AND a.status IN ('pending','confirmed','completed')
  ) THEN RAISE(ABORT,'APPOINTMENT_SLOT_TAKEN') END;
END;
--> statement-breakpoint
CREATE TRIGGER appointment_update_payment_guard BEFORE UPDATE OF payment_method,transaction_id ON appointments
WHEN NEW.payment_method<>OLD.payment_method OR lower(NEW.transaction_id)<>lower(OLD.transaction_id)
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM appointments a WHERE a.id<>OLD.id AND a.payment_method=NEW.payment_method AND lower(a.transaction_id)=lower(NEW.transaction_id)
  ) THEN RAISE(ABORT,'APPOINTMENT_TRANSACTION_USED') END;
END;
--> statement-breakpoint
CREATE TRIGGER quiz_attempt_limit_guard BEFORE INSERT ON course_quiz_attempts
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM course_quizzes q WHERE q.id=NEW.quiz_id AND q.course_id=NEW.course_id
  ) THEN RAISE(ABORT,'QUIZ_NOT_FOUND') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM course_quizzes q WHERE q.id=NEW.quiz_id AND q.max_attempts>0 AND
      (SELECT count(*) FROM course_quiz_attempts a WHERE a.user_id=NEW.user_id AND a.quiz_id=NEW.quiz_id)>=q.max_attempts
  ) THEN RAISE(ABORT,'MAX_ATTEMPTS_REACHED') END;
END;
--> statement-breakpoint
CREATE TRIGGER course_delete_history_guard BEFORE DELETE ON courses
WHEN EXISTS (SELECT 1 FROM course_enrollments e WHERE e.course_id=OLD.id)
  OR EXISTS (SELECT 1 FROM course_orders o WHERE o.course_id=OLD.id)
  OR EXISTS (SELECT 1 FROM course_payments p WHERE p.course_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'COURSE_HAS_HISTORY');
END;
--> statement-breakpoint
CREATE TRIGGER enrollment_course_guard BEFORE INSERT ON course_enrollments
WHEN NOT EXISTS (SELECT 1 FROM courses c WHERE c.id=NEW.course_id)
BEGIN
  SELECT RAISE(ABORT,'COURSE_NOT_FOUND');
END;
