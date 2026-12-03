CREATE TABLE `remote_calibration_grants` (
  `user_id` text PRIMARY KEY NOT NULL,
  `granted_by_user_id` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `remote_calibration_profiles` (
  `user_id` text NOT NULL,
  `device_id` text NOT NULL,
  `model_id` text NOT NULL,
  `thresholds_json` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  PRIMARY KEY(`user_id`, `device_id`, `model_id`)
);
