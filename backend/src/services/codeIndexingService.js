
const crypto = require("crypto");
const prisma = require("../config/prisma");

const { chunkCode } = require("./codeChunker");
const { detectLanguage } = require("./codeFileFilter");
const { generateEmbeddings } = require("./embeddingService");

const EMBEDDING_BATCH_SIZE = 3;
const MAX_CHUNKS_PER_REPOSITORY = 3000;

function calculateHash(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

async function indexRepositoryFiles(
  repositoryId,
  files,
  { scanComplete = false } = {}
) {
  if (!repositoryId || !Array.isArray(files)) {
    throw new Error("Repository ID and files are required");
  }

  const existingDocuments = await prisma.codeDocument.findMany({
    where: { repositoryId },
    select: {
      id: true,
      filePath: true,
      fileHash: true,
    },
  });

  const existingMap = new Map(
    existingDocuments.map((doc) => [doc.filePath, doc])
  );

  const currentPaths = new Set(files.map((file) => file.path));

  const documentsToIndex = [];
  let skippedFiles = 0;

  // Identify new and modified files.
  for (const file of files) {
    const fileHash = calculateHash(file.content);
    const existing = existingMap.get(file.path);

    // Skip unchanged files.
    if (existing && existing.fileHash === fileHash) {
      skippedFiles++;
      continue;
    }

    const chunks = chunkCode(file.content);

    if (chunks.length === 0) {
      // Defer removal until the entire indexing operation succeeds.
      skippedFiles++;
      continue;
    }

    documentsToIndex.push({
      file,
      fileHash,
      chunks,
      language: detectLanguage(file.path),
    });
  }

  // Enforce repository chunk limit.
  const totalChunks = documentsToIndex.reduce(
    (total, doc) => total + doc.chunks.length,
    0
  );

  if (totalChunks > MAX_CHUNKS_PER_REPOSITORY) {
    throw new Error(
      `Indexing limit exceeded: ${totalChunks} chunks. Maximum allowed: ${MAX_CHUNKS_PER_REPOSITORY}`
    );
  }

  let indexedFiles = 0;
  let indexedChunks = 0;

  // Generate embeddings and save new or modified documents.
  for (const document of documentsToIndex) {
    const embeddedChunks = [];

    for (
      let i = 0;
      i < document.chunks.length;
      i += EMBEDDING_BATCH_SIZE
    ) {
      const batch = document.chunks.slice(
        i,
        i + EMBEDDING_BATCH_SIZE
      );

      const embeddings = await generateEmbeddings(
        batch.map((chunk) => chunk.content)
      );

      if (!Array.isArray(embeddings) || embeddings.length !== batch.length) {
        throw new Error("Embedding generation returned an invalid result");
      }

      batch.forEach((chunk, index) => {
        embeddedChunks.push({
          ...chunk,
          embedding: embeddings[index],
        });
      });
    }

    // Save document and chunks atomically.
    await prisma.$transaction(async (tx) => {
      const savedDocument = await tx.codeDocument.upsert({
        where: {
          repositoryId_filePath: {
            repositoryId,
            filePath: document.file.path,
          },
        },
        update: {
          language: document.language,
          fileHash: document.fileHash,
          indexedAt: new Date(),
        },
        create: {
          repositoryId,
          filePath: document.file.path,
          language: document.language,
          fileHash: document.fileHash,
        },
      });

      // Replace old chunks.
      await tx.codeChunk.deleteMany({
        where: { documentId: savedDocument.id },
      });

      // Save chunks and their vector embeddings.
      for (let i = 0; i < embeddedChunks.length; i++) {
        const chunk = embeddedChunks[i];

        const savedChunk = await tx.codeChunk.create({
          data: {
            documentId: savedDocument.id,
            chunkIndex: i,
            content: chunk.content,
            startLine: chunk.startLine,
            endLine: chunk.endLine,
          },
        });

        const vectorString = `[${chunk.embedding.join(",")}]`;

        await tx.$executeRaw`
          UPDATE "CodeChunk"
          SET embedding = ${vectorString}::vector
          WHERE id = ${savedChunk.id}
        `;
      }
    });

    indexedFiles++;
    indexedChunks += embeddedChunks.length;
  }

  // Delete stale documents only after a complete successful scan
  // and successful indexing of every new or modified file.
  let deletedFiles = 0;

  if (scanComplete) {
    // Remove documents for files that became empty, but only after
    // every changed file has been indexed successfully.
    const emptyFilePaths = files
      .filter((file) => !file.content.trim())
      .map((file) => file.path);

    const deletedDocuments = existingDocuments.filter(
      (document) =>
        !currentPaths.has(document.filePath) ||
        emptyFilePaths.includes(document.filePath)
    );

    if (deletedDocuments.length > 0) {
      const result = await prisma.codeDocument.deleteMany({
        where: {
          repositoryId,
          filePath: {
            in: deletedDocuments.map((document) => document.filePath),
          },
        },
      });

      deletedFiles = result.count;
    }
  }

  return {
    indexedFiles,
    indexedChunks,
    skippedFiles,
    deletedFiles,
    totalFiles: files.length,
    scanComplete,
  };
}

module.exports = {
  indexRepositoryFiles,
};
