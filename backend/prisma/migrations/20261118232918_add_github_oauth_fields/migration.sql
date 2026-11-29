-- AlterTable
ALTER TABLE "User" ADD COLUMN     "githubAccessTokenEncrypted" TEXT,
ADD COLUMN     "githubConnectedAt" TIMESTAMP(3),
ADD COLUMN     "githubUsername" TEXT;
