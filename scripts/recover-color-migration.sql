-- Run in MySQL Workbench ONLY if migrate deploy failed halfway
-- (ProductColor exists, colorId columns exist, old CartItem unique index still there)

-- 1) Mark migration rolled back in Prisma first (terminal):
--    npx prisma migrate resolve --rolled-back 20261024140000_product_color_variations

-- 2) Then run this SQL, then: npx prisma migrate deploy

ALTER TABLE `CartItem` DROP FOREIGN KEY `CartItem_cartId_fkey`;
ALTER TABLE `CartItem` DROP FOREIGN KEY `CartItem_productId_fkey`;

DROP INDEX `CartItem_cartId_productId_key` ON `CartItem`;

CREATE UNIQUE INDEX `CartItem_cartId_productId_colorId_key` ON `CartItem`(`cartId`, `productId`, `colorId`);
CREATE INDEX `CartItem_productId_idx` ON `CartItem`(`productId`);

ALTER TABLE `ProductColor` ADD CONSTRAINT `ProductColor_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `Cart`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `ProductColor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `ProductColor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 3) Mark migration applied:
--    npx prisma migrate resolve --applied 20261024140000_product_color_variations
--    npx prisma generate
