-- MySQL schema for FastAPI Messenger.
-- Import in MAMP MySQL after creating/choosing database `kusach`.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS stories;
DROP TABLE IF EXISTS user_contacts;
DROP TABLE IF EXISTS message_likes;
DROP TABLE IF EXISTS chat_read_state;
DROP TABLE IF EXISTS message_hidden_for_user;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS user_chat_state;
DROP TABLE IF EXISTS chat_folders;
DROP TABLE IF EXISTS chat_members;
DROP TABLE IF EXISTS group_chat_meta;
DROP TABLE IF EXISTS chats;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT,
  login VARCHAR(64) NOT NULL UNIQUE,
  phone VARCHAR(32) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  status_text VARCHAR(255) NOT NULL DEFAULT '',
  avatar_initials VARCHAR(4) NOT NULL DEFAULT 'U',
  avatar_color VARCHAR(32) NOT NULL DEFAULT 'avatar-blue',
  avatar_url VARCHAR(512) NULL,
  last_seen_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_users_login (login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_contacts (
  owner_user_id INT NOT NULL,
  contact_user_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (owner_user_id, contact_user_id),
  CONSTRAINT fk_contacts_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_contacts_contact FOREIGN KEY (contact_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stories (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  image_url VARCHAR(512) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_stories_user (user_id),
  INDEX idx_stories_expires (expires_at),
  CONSTRAINT fk_stories_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chats (
  id INT NOT NULL AUTO_INCREMENT,
  type VARCHAR(16) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CHECK (type IN ('direct', 'group'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE group_chat_meta (
  chat_id INT NOT NULL,
  kind VARCHAR(16) NOT NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  avatar_initials VARCHAR(4) NOT NULL DEFAULT 'GC',
  avatar_color VARCHAR(32) NOT NULL DEFAULT 'avatar-indigo',
  creator_user_id INT NOT NULL,
  PRIMARY KEY (chat_id),
  CHECK (kind IN ('simple', 'complex')),
  CONSTRAINT fk_group_meta_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_group_meta_creator FOREIGN KEY (creator_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_members (
  chat_id INT NOT NULL,
  user_id INT NOT NULL,
  role VARCHAR(16) NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (chat_id, user_id),
  CHECK (role IS NULL OR role IN ('admin', 'moderator', 'member')),
  INDEX idx_chat_members_user (user_id),
  CONSTRAINT fk_chat_members_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_folders (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_chat_folders_user_name (user_id, name),
  INDEX idx_chat_folders_user (user_id),
  CONSTRAINT fk_chat_folders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_chat_state (
  user_id INT NOT NULL,
  chat_id INT NOT NULL,
  folder_id INT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  pin_order INT NULL,
  PRIMARY KEY (user_id, chat_id),
  INDEX idx_user_chat_state_folder (user_id, folder_id),
  CONSTRAINT fk_user_chat_state_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_chat_state_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_chat_state_folder FOREIGN KEY (folder_id) REFERENCES chat_folders (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE messages (
  id INT NOT NULL AUTO_INCREMENT,
  chat_id INT NOT NULL,
  sender_id INT NOT NULL,
  body_text TEXT NOT NULL,
  image_url VARCHAR(512) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at DATETIME NULL,
  deleted_for_everyone BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_for_everyone_at DATETIME NULL,
  PRIMARY KEY (id),
  INDEX idx_messages_chat_created (chat_id, created_at),
  INDEX idx_messages_chat_id (chat_id, id),
  CONSTRAINT fk_messages_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE message_hidden_for_user (
  message_id INT NOT NULL,
  user_id INT NOT NULL,
  PRIMARY KEY (message_id, user_id),
  CONSTRAINT fk_hidden_message FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE,
  CONSTRAINT fk_hidden_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE chat_read_state (
  chat_id INT NOT NULL,
  user_id INT NOT NULL,
  last_read_message_id INT NULL,
  PRIMARY KEY (chat_id, user_id),
  CONSTRAINT fk_read_chat FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_read_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_read_message FOREIGN KEY (last_read_message_id) REFERENCES messages (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE message_likes (
  message_id INT NOT NULL,
  user_id INT NOT NULL,
  reaction VARCHAR(16) NOT NULL DEFAULT 'like',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id, user_id),
  INDEX idx_message_likes_message (message_id),
  CONSTRAINT fk_likes_message FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE,
  CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
