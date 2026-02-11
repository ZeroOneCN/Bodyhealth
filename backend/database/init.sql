CREATE DATABASE IF NOT EXISTS body_health DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE body_health;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NULL,
  phone VARCHAR(20) NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user',
  is_banned TINYINT(1) NOT NULL DEFAULT 0,
  banned_reason TEXT NULL,
  banned_at DATETIME NULL,
  email_prompt_dismissed_at DATETIME NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  gender ENUM('male','female','other') DEFAULT 'other',
  birth_date DATE NULL,
  height DECIMAL(5,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS health_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  record_date DATE NOT NULL,
  weight DECIMAL(5,2) NULL,
  height DECIMAL(5,2) NULL,
  waist_circumference DECIMAL(5,2) NULL,
  hip_circumference DECIMAL(5,2) NULL,
  body_fat_percentage DECIMAL(5,2) NULL,
  blood_pressure_systolic INT NULL,
  blood_pressure_diastolic INT NULL,
  heart_rate INT NULL,
  body_temperature DECIMAL(4,2) NULL,
  blood_sugar DECIMAL(5,2) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_health_records_user_date (user_id, record_date),
  CONSTRAINT fk_health_records_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sleep_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  sleep_date DATE NOT NULL,
  bedtime TIME NULL,
  wake_time TIME NULL,
  sleep_duration DECIMAL(4,2) NULL,
  sleep_quality ENUM('excellent','good','fair','poor') DEFAULT 'fair',
  deep_sleep INT NULL,
  light_sleep INT NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sleep_records_user_date (user_id, sleep_date),
  CONSTRAINT fk_sleep_records_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS meal_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  meal_date DATE NOT NULL,
  meal_type ENUM('breakfast','lunch','dinner','snack') NOT NULL,
  meal_time TIME NULL,
  food_description TEXT NULL,
  calories DECIMAL(7,2) NULL,
  protein DECIMAL(7,2) NULL,
  carbohydrates DECIMAL(7,2) NULL,
  fat DECIMAL(7,2) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_meal_records_user_date (user_id, meal_date),
  CONSTRAINT fk_meal_records_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biochemical_tests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  test_date DATE NOT NULL,
  test_type VARCHAR(100) NOT NULL,
  test_name VARCHAR(100) NOT NULL,
  test_value DECIMAL(10,3) NULL,
  test_unit VARCHAR(20) NULL,
  reference_range VARCHAR(100) NULL,
  is_normal TINYINT(1) NOT NULL DEFAULT 1,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_biochemical_tests_user_date (user_id, test_date),
  CONSTRAINT fk_biochemical_tests_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biochemical_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  test_type VARCHAR(100) NOT NULL,
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  items LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_biochemical_templates_user_name (user_id, name),
  KEY idx_biochemical_templates_user (user_id),
  KEY idx_biochemical_templates_public (is_public),
  CONSTRAINT fk_biochemical_templates_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biochemical_units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  unit_code VARCHAR(50) NOT NULL,
  unit_label VARCHAR(50) NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_biochemical_units_enabled (is_enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ai_analysis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  analysis_date DATE NOT NULL,
  data_summary TEXT NULL,
  ai_suggestions TEXT NULL,
  analysis_type ENUM('daily','weekly','monthly','custom') NOT NULL DEFAULT 'daily',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_ai_analysis_user_date (user_id, analysis_date),
  CONSTRAINT fk_ai_analysis_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS system_configs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  config_key VARCHAR(100) NOT NULL,
  config_value TEXT NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_system_configs_user_key (user_id, config_key),
  CONSTRAINT fk_system_configs_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reminder_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  reminder_type ENUM('health_record','meal','sleep','biochemical_test','custom') NOT NULL,
  reminder_time TIME NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  message_template TEXT NULL,
  days_of_week VARCHAR(255) NULL,
  frequency_days INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reminder_settings_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS share_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  owner_user_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_share_groups_owner (owner_user_id),
  CONSTRAINT fk_share_groups_owner FOREIGN KEY (owner_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS share_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  user_id INT NOT NULL,
  role ENUM('owner','admin','member','viewer') NOT NULL DEFAULT 'member',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_share_members_group_user (group_id, user_id),
  KEY idx_share_members_group (group_id),
  KEY idx_share_members_user (user_id),
  CONSTRAINT fk_share_members_group FOREIGN KEY (group_id) REFERENCES share_groups(id),
  CONSTRAINT fk_share_members_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS share_invites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  inviter_user_id INT NOT NULL,
  invitee_user_id INT NOT NULL,
  role ENUM('admin','member','viewer') NOT NULL DEFAULT 'member',
  status ENUM('pending','accepted','declined','cancelled','expired') NOT NULL DEFAULT 'pending',
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_share_invites_group (group_id),
  KEY idx_share_invites_invitee (invitee_user_id),
  KEY idx_share_invites_status (status),
  CONSTRAINT fk_share_invites_group FOREIGN KEY (group_id) REFERENCES share_groups(id),
  CONSTRAINT fk_share_invites_inviter FOREIGN KEY (inviter_user_id) REFERENCES users(id),
  CONSTRAINT fk_share_invites_invitee FOREIGN KEY (invitee_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO biochemical_units (unit_code, unit_label, is_enabled, created_at, updated_at)
SELECT * FROM (
  SELECT 'μmol/L', 'μmol/L', 1, NOW(), NOW() UNION ALL
  SELECT 'mmol/L', 'mmol/L', 1, NOW(), NOW() UNION ALL
  SELECT 'g/L', 'g/L', 1, NOW(), NOW() UNION ALL
  SELECT 'U/L', 'U/L', 1, NOW(), NOW() UNION ALL
  SELECT 'mL/(min*1.73m²)', 'mL/(min*1.73m²)', 1, NOW(), NOW()
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM biochemical_units);

INSERT INTO users (
  username,
  email,
  phone,
  role,
  is_banned,
  banned_reason,
  banned_at,
  email_prompt_dismissed_at,
  password_hash,
  name,
  gender,
  birth_date,
  height,
  created_at,
  updated_at
)
SELECT
  'admin',
  'admin@qq.com',
  NULL,
  'admin',
  0,
  NULL,
  NULL,
  NULL,
  '$2a$10$t6sZJ8EO2F7ftFlW5KI5Q.IMin.4u5emirxSqGX.dlNIqKSHDXvG2',
  '管理员',
  'other',
  NULL,
  NULL,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM users WHERE email = 'admin@qq.com'
);
