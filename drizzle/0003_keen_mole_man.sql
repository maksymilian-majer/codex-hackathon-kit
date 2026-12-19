ALTER TABLE `submissions` ADD `status` text DEFAULT 'submitted' NOT NULL;--> statement-breakpoint
ALTER TABLE `submissions` ADD `draft_version` integer;--> statement-breakpoint
ALTER TABLE `submissions` ADD `submission_order` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `submissions_active_draft_unique` ON `submissions` (`user_id`) WHERE status = 'draft';--> statement-breakpoint
CREATE UNIQUE INDEX `submissions_submission_order_unique` ON `submissions` (`submission_order`);