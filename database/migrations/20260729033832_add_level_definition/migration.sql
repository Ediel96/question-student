-- CreateTable
CREATE TABLE `level_definitions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `language_id` INTEGER NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `sort_order` INTEGER NOT NULL,

    UNIQUE INDEX `uq_level_definition_code`(`language_id`, `code`),
    UNIQUE INDEX `uq_level_definition_sort_order`(`language_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `level_definitions` ADD CONSTRAINT `level_definitions_language_id_fkey` FOREIGN KEY (`language_id`) REFERENCES `languages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
