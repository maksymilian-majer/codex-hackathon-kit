CREATE TABLE `submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`project_key` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `submissions_project_key_unique` ON `submissions` (`project_key`);