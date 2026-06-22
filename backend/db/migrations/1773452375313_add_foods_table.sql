-- MySQL migration: add Foods table for food energy records.

CREATE TABLE IF NOT EXISTS `Foods` (
    `id` VARCHAR(36) PRIMARY KEY NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `category` VARCHAR(32) NOT NULL,
    `weight` FLOAT NOT NULL,
    `protein` FLOAT NOT NULL,
    `fat` FLOAT NOT NULL,
    `carbs` FLOAT NOT NULL,
    `energy` FLOAT NOT NULL,
    `detected_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    INDEX `Foods_user_id_idx` (`user_id`),
    INDEX `Foods_category_idx` (`category`),
    INDEX `Foods_detected_at_idx` (`detected_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
