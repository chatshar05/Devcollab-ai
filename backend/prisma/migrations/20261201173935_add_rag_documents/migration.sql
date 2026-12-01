
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "CodeDocument" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "language" TEXT,
    "fileHash" TEXT NOT NULL,
    "indexedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CodeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodeChunk" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "startLine" INTEGER NOT NULL,
    "endLine" INTEGER NOT NULL,
    "embedding" vector(768),

    CONSTRAINT "CodeChunk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CodeDocument_repositoryId_idx"
ON "CodeDocument"("repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "CodeDocument_repositoryId_filePath_key"
ON "CodeDocument"("repositoryId", "filePath");

-- CreateIndex
CREATE INDEX "CodeChunk_documentId_idx"
ON "CodeChunk"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "CodeChunk_documentId_chunkIndex_key"
ON "CodeChunk"("documentId", "chunkIndex");

-- AddForeignKey
ALTER TABLE "CodeDocument"
ADD CONSTRAINT "CodeDocument_repositoryId_fkey"
FOREIGN KEY ("repositoryId")
REFERENCES "Repository"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodeChunk"
ADD CONSTRAINT "CodeChunk_documentId_fkey"
FOREIGN KEY ("documentId")
REFERENCES "CodeDocument"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
