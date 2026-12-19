CREATE TABLE `judging_rounds` (
	`phase` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`finalist_ids` text
);
--> statement-breakpoint
CREATE TABLE `judging_scorecards` (
	`phase` text NOT NULL,
	`version` integer NOT NULL,
	`round` integer NOT NULL,
	`judge_email` text NOT NULL,
	`scores` text NOT NULL,
	`finalized` integer NOT NULL,
	PRIMARY KEY(`phase`, `version`, `round`, `judge_email`)
);
