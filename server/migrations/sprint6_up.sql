-- Create verification_tokens table
CREATE TABLE IF NOT EXISTS `verification_tokens` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `userId` INT NOT NULL,
  `type` VARCHAR(50) NOT NULL,
  `destination` VARCHAR(150) NOT NULL,
  `codeHash` VARCHAR(255) NOT NULL,
  `expiresAt` DATETIME NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `maxAttempts` INT NOT NULL DEFAULT 5,
  `consumedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL,
  `updatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_verification_tokens_lookup` (`destination`, `type`, `consumedAt`),
  CONSTRAINT `fk_verification_tokens_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add tokenVersion column to users table
ALTER TABLE `users` ADD COLUMN `tokenVersion` INT NOT NULL DEFAULT 0;
