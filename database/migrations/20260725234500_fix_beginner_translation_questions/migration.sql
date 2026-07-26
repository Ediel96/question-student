UPDATE `questions` AS `q`
INNER JOIN `words` AS `w` ON `w`.`id` = `q`.`word_id`
INNER JOIN `languages` AS `l` ON `l`.`id` = `w`.`language_id`
INNER JOIN `exercise_types` AS `et` ON `et`.`id` = `q`.`exercise_type_id`
SET `q`.`question_text` = 'Traduce al inglés'
WHERE `et`.`exercise_code` = 'translation'
  AND `w`.`cefr_level` IN ('A1', 'A2')
  AND `l`.`language_code` = 'en';

UPDATE `questions`
SET `question_text` = REPLACE(
  REPLACE(`question_text`, 'Â«', '«'),
  'Â»',
  '»'
)
WHERE `question_text` LIKE '%Â%';
