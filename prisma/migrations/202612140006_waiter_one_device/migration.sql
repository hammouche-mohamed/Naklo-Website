ALTER TABLE `StaffMember`
  ADD COLUMN `activeSessionId` VARCHAR(191) NULL;

ALTER TABLE `AuthSession`
  ADD COLUMN `staffId` VARCHAR(191) NULL,
  ADD INDEX `AuthSession_restaurantId_staffId_revokedAt_idx`(`restaurantId`, `staffId`, `revokedAt`);
