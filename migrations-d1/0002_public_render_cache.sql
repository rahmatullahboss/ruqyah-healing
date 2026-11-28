-- Derived public HTML only; no business data is modified.
CREATE TABLE public_render_revision (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL);
INSERT INTO public_render_revision (id,revision) VALUES (1,0);
CREATE TABLE public_render_cache (
  cache_key TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  revision INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  headers TEXT NOT NULL,
  body TEXT NOT NULL
);
CREATE TRIGGER public_render_posts_insert AFTER INSERT ON posts
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_posts_update AFTER UPDATE ON posts
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_posts_delete AFTER DELETE ON posts
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_courses_insert AFTER INSERT ON courses
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_courses_update AFTER UPDATE ON courses
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_courses_delete AFTER DELETE ON courses
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_modules_insert AFTER INSERT ON course_modules
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_modules_update AFTER UPDATE ON course_modules
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_modules_delete AFTER DELETE ON course_modules
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_lessons_insert AFTER INSERT ON course_lessons
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_lessons_update AFTER UPDATE ON course_lessons
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_course_lessons_delete AFTER DELETE ON course_lessons
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_testimonials_insert AFTER INSERT ON testimonials
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_testimonials_update AFTER UPDATE ON testimonials
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_testimonials_delete AFTER DELETE ON testimonials
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_resources_insert AFTER INSERT ON resources
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_resources_update AFTER UPDATE ON resources
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
CREATE TRIGGER public_render_resources_delete AFTER DELETE ON resources
BEGIN
  UPDATE public_render_revision SET revision=revision+1 WHERE id=1;
END;
