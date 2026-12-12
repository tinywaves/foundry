CREATE TABLE `settings` (
	`module` text NOT NULL,
	`panel` text NOT NULL,
	`card` text NOT NULL,
	`row` text NOT NULL,
	`value` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	PRIMARY KEY(`module`, `panel`, `card`, `row`)
);
