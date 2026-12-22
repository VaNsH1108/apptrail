-- CreateEnum
CREATE TYPE "SenderAction" AS ENUM ('COMPANY', 'IGNORE');

-- AlterTable
ALTER TABLE "EmailRecord" DROP COLUMN "method";

-- DropEnum
DROP TYPE "ClassifierMethod";

-- CreateTable
CREATE TABLE "SenderRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "senderDomain" TEXT NOT NULL,
    "action" "SenderAction" NOT NULL,
    "company" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SenderRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SenderRule_userId_senderDomain_key" ON "SenderRule"("userId", "senderDomain");

-- AddForeignKey
ALTER TABLE "SenderRule" ADD CONSTRAINT "SenderRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

