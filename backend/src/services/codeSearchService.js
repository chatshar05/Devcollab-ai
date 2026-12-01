const prisma = require("../config/prisma");
const { generateQueryEmbedding } = require("./embeddingService");

async function searchCodebase({ projectId, repositoryId, userId, question }) {
  // Verify project membership.
  const membership = await prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
    },
  });

  if (!membership) {
    const error = new Error("You do not have access to this project");
    error.status = 403;
    throw error;
  }

  // Verify repository belongs to this project.
  const repository = await prisma.repository.findFirst({
    where: {
      id: repositoryId,
      projectId,
    },
    select: {
      id: true,
      name: true,
      fullName: true,
    },
  });

  if (!repository) {
    const error = new Error("Repository not found in this project");
    error.status = 404;
    throw error;
  }

  // Convert the user's question into an embedding.
  const embedding = await generateQueryEmbedding(question);
  const vectorString = `[${embedding.join(",")}]`;

  // Find the most relevant code chunks using cosine distance.
  const results = await prisma.$queryRaw`
    SELECT
      cc.id,
      cc.content,
      cc."startLine",
      cc."endLine",
      cd."filePath",
      cd.language,
      (cc.embedding <=> ${vectorString}::vector) AS distance
    FROM "CodeChunk" cc
    INNER JOIN "CodeDocument" cd
      ON cd.id = cc."documentId"
    WHERE
      cd."repositoryId" = ${repositoryId}
      AND cc.embedding IS NOT NULL
    ORDER BY cc.embedding <=> ${vectorString}::vector
    LIMIT 6
  `;

  return {
    repository,
    results,
  };
}

module.exports = {
  searchCodebase,
};
