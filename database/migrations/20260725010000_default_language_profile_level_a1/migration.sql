UPDATE `user_language_profiles`
SET `current_cefr_level` = 'A1'
WHERE `current_cefr_level` = 'A0';

ALTER TABLE `user_language_profiles`
  MODIFY `current_cefr_level` ENUM('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')
  NOT NULL DEFAULT 'A1';
