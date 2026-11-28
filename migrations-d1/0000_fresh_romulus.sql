CREATE TABLE `ai_chat_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`user_message` text NOT NULL,
	`ai_response` text NOT NULL,
	`model` text NOT NULL,
	`neurons_used` integer DEFAULT 0 NOT NULL,
	`client_ip` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_chat_logs_session_id_idx` ON `ai_chat_logs` (`session_id`);--> statement-breakpoint
CREATE INDEX `ai_chat_logs_created_at_idx` ON `ai_chat_logs` (`created_at`);--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`full_name` text NOT NULL,
	`nid` text DEFAULT '' NOT NULL,
	`age` text NOT NULL,
	`weight` text DEFAULT '' NOT NULL,
	`gender` text NOT NULL,
	`religion` text NOT NULL,
	`duration` text NOT NULL,
	`previous_treatment` integer DEFAULT false NOT NULL,
	`previous_treatment_details` text DEFAULT '' NOT NULL,
	`service_mode` text NOT NULL,
	`session_format` text NOT NULL,
	`treatment_type_key` text NOT NULL,
	`treatment_type_label` text NOT NULL,
	`sub_services` text DEFAULT '[]' NOT NULL,
	`preferred_date` text NOT NULL,
	`preferred_time` text NOT NULL,
	`address` text NOT NULL,
	`phone` text NOT NULL,
	`whatsapp` text DEFAULT '' NOT NULL,
	`problem` text NOT NULL,
	`payment_method` text NOT NULL,
	`transaction_id` text NOT NULL,
	`payment_timestamp` text NOT NULL,
	`source` text DEFAULT 'web' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`cancel_reason` text DEFAULT '' NOT NULL,
	`admin_notes` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `appointments_status_idx` ON `appointments` (`status`);--> statement-breakpoint
CREATE INDEX `appointments_created_at_idx` ON `appointments` (`created_at`);--> statement-breakpoint
CREATE INDEX `appointments_phone_idx` ON `appointments` (`phone`);--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`admin_id` text NOT NULL,
	`admin_name` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`details` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_logs_created_at_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `course_enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`source` text DEFAULT 'manual_payment' NOT NULL,
	`payment_method` text,
	`payment_number` text,
	`transaction_id` text,
	`approved_by` text,
	`approved_at` integer,
	`revoked_at` integer,
	`access_expires_at` integer,
	`completed_at` integer,
	`certificate_url` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_enrollments_user_idx` ON `course_enrollments` (`user_id`);--> statement-breakpoint
CREATE INDEX `course_enrollments_course_idx` ON `course_enrollments` (`course_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `course_enrollments_user_course_unique` ON `course_enrollments` (`user_id`,`course_id`);--> statement-breakpoint
CREATE TABLE `course_lessons` (
	`id` text PRIMARY KEY NOT NULL,
	`module_id` text NOT NULL,
	`course_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`content_type` text DEFAULT 'video' NOT NULL,
	`video_url` text DEFAULT '' NOT NULL,
	`video_provider` text DEFAULT 'youtube' NOT NULL,
	`text_content` text DEFAULT '' NOT NULL,
	`resources` text DEFAULT '[]' NOT NULL,
	`allow_resource_download` integer DEFAULT false NOT NULL,
	`duration` text DEFAULT '' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_free_preview` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_lessons_module_idx` ON `course_lessons` (`module_id`);--> statement-breakpoint
CREATE INDEX `course_lessons_course_idx` ON `course_lessons` (`course_id`);--> statement-breakpoint
CREATE INDEX `course_lessons_sort_idx` ON `course_lessons` (`module_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `course_modules` (
	`id` text PRIMARY KEY NOT NULL,
	`course_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_modules_course_idx` ON `course_modules` (`course_id`);--> statement-breakpoint
CREATE INDEX `course_modules_sort_idx` ON `course_modules` (`course_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `course_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`enrollment_id` text,
	`amount` integer DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'BDT' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`payment_method` text DEFAULT 'manual' NOT NULL,
	`transaction_id` text,
	`metadata` text DEFAULT '{}' NOT NULL,
	`paid_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_orders_user_idx` ON `course_orders` (`user_id`);--> statement-breakpoint
CREATE INDEX `course_orders_course_idx` ON `course_orders` (`course_id`);--> statement-breakpoint
CREATE INDEX `course_orders_enrollment_idx` ON `course_orders` (`enrollment_id`);--> statement-breakpoint
CREATE INDEX `course_orders_status_idx` ON `course_orders` (`status`);--> statement-breakpoint
CREATE TABLE `course_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`enrollment_id` text,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`amount` integer DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'BDT' NOT NULL,
	`method` text NOT NULL,
	`provider` text DEFAULT 'manual' NOT NULL,
	`provider_payment_id` text,
	`transaction_id` text NOT NULL,
	`payment_number` text,
	`status` text DEFAULT 'pending_verification' NOT NULL,
	`raw_payload` text DEFAULT '{}' NOT NULL,
	`verified_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_payments_order_idx` ON `course_payments` (`order_id`);--> statement-breakpoint
CREATE INDEX `course_payments_user_idx` ON `course_payments` (`user_id`);--> statement-breakpoint
CREATE INDEX `course_payments_course_idx` ON `course_payments` (`course_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `course_payments_method_transaction_unique` ON `course_payments` (`method`,`transaction_id`) WHERE "course_payments"."transaction_id" IS NOT NULL AND "course_payments"."transaction_id" <> '';--> statement-breakpoint
CREATE TABLE `course_progress` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`watched_seconds` integer DEFAULT 0 NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_progress_user_idx` ON `course_progress` (`user_id`);--> statement-breakpoint
CREATE INDEX `course_progress_course_idx` ON `course_progress` (`course_id`);--> statement-breakpoint
CREATE INDEX `course_progress_user_course_idx` ON `course_progress` (`user_id`,`course_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `course_progress_user_lesson_unique` ON `course_progress` (`user_id`,`lesson_id`);--> statement-breakpoint
CREATE TABLE `course_quiz_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`quiz_id` text NOT NULL,
	`course_id` text NOT NULL,
	`score` real DEFAULT 0 NOT NULL,
	`total_questions` integer DEFAULT 0 NOT NULL,
	`correct_answers` integer DEFAULT 0 NOT NULL,
	`answers` text DEFAULT '[]' NOT NULL,
	`passed` integer DEFAULT false NOT NULL,
	`started_at` integer,
	`completed_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_quiz_attempts_user_idx` ON `course_quiz_attempts` (`user_id`);--> statement-breakpoint
CREATE INDEX `course_quiz_attempts_quiz_idx` ON `course_quiz_attempts` (`quiz_id`);--> statement-breakpoint
CREATE INDEX `course_quiz_attempts_course_idx` ON `course_quiz_attempts` (`course_id`);--> statement-breakpoint
CREATE TABLE `course_quiz_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`quiz_id` text NOT NULL,
	`question_text` text NOT NULL,
	`question_type` text DEFAULT 'multiple_choice' NOT NULL,
	`options` text DEFAULT '[]' NOT NULL,
	`explanation` text DEFAULT '' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_quiz_questions_quiz_idx` ON `course_quiz_questions` (`quiz_id`);--> statement-breakpoint
CREATE TABLE `course_quizzes` (
	`id` text PRIMARY KEY NOT NULL,
	`module_id` text,
	`course_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`passing_score` integer DEFAULT 60 NOT NULL,
	`time_limit` integer,
	`max_attempts` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_quizzes_course_idx` ON `course_quizzes` (`course_id`);--> statement-breakpoint
CREATE INDEX `course_quizzes_module_idx` ON `course_quizzes` (`module_id`);--> statement-breakpoint
CREATE TABLE `course_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`rating` integer NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `course_reviews_course_idx` ON `course_reviews` (`course_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `course_reviews_user_course_unique` ON `course_reviews` (`user_id`,`course_id`);--> statement-breakpoint
CREATE TABLE `courses` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`instructor` text NOT NULL,
	`students` integer DEFAULT 0 NOT NULL,
	`class_count` text NOT NULL,
	`hours` text NOT NULL,
	`level` text NOT NULL,
	`price` integer,
	`sale_price` integer,
	`rating` real DEFAULT 0 NOT NULL,
	`desc` text NOT NULL,
	`short_description` text DEFAULT '' NOT NULL,
	`full_description` text DEFAULT '' NOT NULL,
	`image` text NOT NULL,
	`video_link` text DEFAULT '' NOT NULL,
	`category` text DEFAULT 'রুকইয়াহ শারইয়াহ' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`language` text DEFAULT 'বাংলা' NOT NULL,
	`outcomes` text DEFAULT '[]' NOT NULL,
	`requirements` text DEFAULT '[]' NOT NULL,
	`faq` text DEFAULT '[]' NOT NULL,
	`access_mode` text DEFAULT 'open' NOT NULL,
	`certificate_enabled` integer DEFAULT true NOT NULL,
	`total_lessons` integer DEFAULT 0 NOT NULL,
	`total_duration` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notices` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`icon` text DEFAULT '📢' NOT NULL,
	`badge` text DEFAULT 'নোটিশ' NOT NULL,
	`badge_color` text DEFAULT 'event' NOT NULL,
	`event_date` text NOT NULL,
	`urgent` integer DEFAULT false NOT NULL,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`excerpt` text NOT NULL,
	`category` text NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`date` text NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`content_html` text,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `posts_slug_unique` ON `posts` (`slug`);--> statement-breakpoint
CREATE INDEX `posts_published_date_idx` ON `posts` (`published`,`date`);--> statement-breakpoint
CREATE INDEX `posts_category_published_idx` ON `posts` (`category`,`published`);--> statement-breakpoint
CREATE INDEX `posts_slug_idx` ON `posts` (`slug`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`price` integer NOT NULL,
	`rating` real DEFAULT 5 NOT NULL,
	`benefit` text NOT NULL,
	`image` text DEFAULT '' NOT NULL,
	`badge` text,
	`category` text DEFAULT 'অন্যান্য' NOT NULL,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resources` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`file_url` text DEFAULT '' NOT NULL,
	`pages` integer DEFAULT 0 NOT NULL,
	`file_size` text DEFAULT '' NOT NULL,
	`category` text DEFAULT 'গাইড' NOT NULL,
	`language` text DEFAULT 'বাংলা' NOT NULL,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `test_results` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`test_type` text NOT NULL,
	`test_title` text NOT NULL,
	`score` integer NOT NULL,
	`total_questions` integer NOT NULL,
	`yes_count` integer DEFAULT 0 NOT NULL,
	`maybe_count` integer DEFAULT 0 NOT NULL,
	`no_count` integer DEFAULT 0 NOT NULL,
	`result_level` text NOT NULL,
	`result_text` text NOT NULL,
	`answers` text DEFAULT '[]' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `test_results_user_idx` ON `test_results` (`user_id`);--> statement-breakpoint
CREATE INDEX `test_results_created_at_idx` ON `test_results` (`created_at`);--> statement-breakpoint
CREATE TABLE `testimonials` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`image` text,
	`message` text NOT NULL,
	`rating` integer DEFAULT 5 NOT NULL,
	`role` text,
	`order_index` integer DEFAULT 0 NOT NULL,
	`published` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `testimonials_order_idx` ON `testimonials` (`order_index`);--> statement-breakpoint
CREATE INDEX `testimonials_published_idx` ON `testimonials` (`published`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`full_name` text NOT NULL,
	`email` text,
	`phone` text,
	`password_hash` text,
	`google_id` text,
	`auth_provider` text DEFAULT 'local' NOT NULL,
	`role` text DEFAULT 'patient' NOT NULL,
	`reset_token` text,
	`reset_token_expires` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_phone_unique` ON `users` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_google_id_unique` ON `users` (`google_id`);