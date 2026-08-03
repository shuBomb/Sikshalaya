-- Drop verification_tokens table
DROP TABLE IF EXISTS `verification_tokens`;

-- Remove tokenVersion column from users table
ALTER TABLE `users` DROP COLUMN `tokenVersion`;
