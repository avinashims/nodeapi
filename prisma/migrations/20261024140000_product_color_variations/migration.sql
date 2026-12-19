-- CreateTable
CREATE TABLE `ProductColor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `productId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `hexCode` VARCHAR(7) NULL,
    `imageUrl` VARCHAR(191) NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductColor_productId_idx`(`productId`),
    UNIQUE INDEX `ProductColor_productId_name_key`(`productId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `CartItem` ADD COLUMN `colorId` INTEGER NULL;

-- AlterTable
ALTER TABLE `OrderItem` ADD COLUMN `colorId` INTEGER NULL,
    ADD COLUMN `colorName` VARCHAR(191) NULL;

-- DropForeignKey (required before dropping composite unique index on MySQL)
ALTER TABLE `CartItem` DROP FOREIGN KEY `CartItem_cartId_fkey`;
ALTER TABLE `CartItem` DROP FOREIGN KEY `CartItem_productId_fkey`;

-- DropIndex
DROP INDEX `CartItem_cartId_productId_key` ON `CartItem`;

-- CreateIndex
CREATE UNIQUE INDEX `CartItem_cartId_productId_colorId_key` ON `CartItem`(`cartId`, `productId`, `colorId`);
CREATE INDEX `CartItem_productId_idx` ON `CartItem`(`productId`);

-- AddForeignKey
ALTER TABLE `ProductColor` ADD CONSTRAINT `ProductColor_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `Cart`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `CartItem` ADD CONSTRAINT `CartItem_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `ProductColor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `ProductColor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
