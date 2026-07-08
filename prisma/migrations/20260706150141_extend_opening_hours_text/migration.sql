-- AlterTable
ALTER TABLE `restaurantsettings` ADD COLUMN `notifSoundAlerts` BOOLEAN NOT NULL DEFAULT true,
    MODIFY `openingHours` LONGTEXT NOT NULL DEFAULT '{}';
