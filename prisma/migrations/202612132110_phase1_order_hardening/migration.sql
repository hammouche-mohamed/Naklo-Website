-- DropIndex
DROP INDEX `Order_clientRef_key` ON `order`;

-- CreateIndex
CREATE UNIQUE INDEX `Order_restaurantId_clientRef_key` ON `Order`(`restaurantId`, `clientRef`);
