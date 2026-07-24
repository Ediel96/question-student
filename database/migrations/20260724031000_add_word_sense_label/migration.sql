ALTER TABLE `words`
    ADD COLUMN `sense_label` VARCHAR(100) NOT NULL DEFAULT '' AFTER `lemma`,
    DROP INDEX `uq_language_word_pos`,
    ADD UNIQUE INDEX `uq_language_word_pos_sense`
        (`language_id`, `word`, `part_of_speech`, `sense_label`);
