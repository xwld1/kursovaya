-- =============================================================================
-- Догрузка схемы для «Курсач» (существующая БД, без удаления данных)
-- =============================================================================
-- Как применить в MAMP:
--   1. Откройте phpMyAdmin → база kusach (или ваша из backend/.env DB_NAME)
--   2. Вкладка «SQL» → вставьте этот файл или импортируйте schema-migration.sql
--   3. Выполнить
--
-- Файл идемпотентный: повторный запуск не ломает уже применённые изменения.
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Укажите имя базы (как в backend/.env → DB_NAME)
USE `kusach`;

-- -----------------------------------------------------------------------------
-- 1. Телефон пользователя (регистрация, поиск)
-- -----------------------------------------------------------------------------
SET @sql = (
  SELECT IF(
    (
      SELECT COUNT(*)
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'phone'
    ) = 0,
    'ALTER TABLE `users` ADD COLUMN `phone` VARCHAR(32) NULL UNIQUE AFTER `login`',
    'SELECT ''users.phone уже есть'' AS info'
  )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(
    (
      SELECT COUNT(*)
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND INDEX_NAME = 'idx_users_phone'
    ) = 0,
    'CREATE INDEX `idx_users_phone` ON `users` (`phone`)',
    'SELECT ''idx_users_phone уже есть'' AS info'
  )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 2. Контакты
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_contacts` (
  `owner_user_id` INT NOT NULL,
  `contact_user_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`owner_user_id`, `contact_user_id`),
  CONSTRAINT `fk_contacts_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_contacts_contact` FOREIGN KEY (`contact_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Аватар (URL загруженного файла)
-- -----------------------------------------------------------------------------
SET @sql = (
  SELECT IF(
    (
      SELECT COUNT(*)
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'avatar_url'
    ) = 0,
    'ALTER TABLE `users` ADD COLUMN `avatar_url` VARCHAR(512) NULL AFTER `avatar_color`',
    'SELECT ''users.avatar_url уже есть'' AS info'
  )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 4. Фото в сообщениях чата
-- -----------------------------------------------------------------------------
SET @sql = (
  SELECT IF(
    (
      SELECT COUNT(*)
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'messages'
        AND COLUMN_NAME = 'image_url'
    ) = 0,
    'ALTER TABLE `messages` ADD COLUMN `image_url` VARCHAR(512) NULL AFTER `body_text`',
    'SELECT ''messages.image_url уже есть'' AS info'
  )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 5. Истории (фото на 24 часа)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `stories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `title` VARCHAR(160) NOT NULL DEFAULT '',
  `image_url` VARCHAR(512) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_stories_user` (`user_id`),
  INDEX `idx_stories_expires` (`expires_at`),
  CONSTRAINT `fk_stories_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 6. Тип реакции на сообщение (лайк / дизлайк / сердце)
-- -----------------------------------------------------------------------------
SET @sql = (
  SELECT IF(
    (
      SELECT COUNT(*)
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'message_likes'
        AND COLUMN_NAME = 'reaction'
    ) = 0,
    'ALTER TABLE `message_likes` ADD COLUMN `reaction` VARCHAR(16) NOT NULL DEFAULT ''like'' AFTER `user_id`',
    'SELECT ''message_likes.reaction уже есть'' AS info'
  )
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Готово. Перезапустите backend: uvicorn backend.main:app --reload --port 8010
