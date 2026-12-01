const { searchCodebase } = require("../services/codeSearchService");

const askCodebase = async (req, res) => {
  try {
    const { projectId, repositoryId, question } = req.body;

    if (!projectId || !repositoryId || !question || typeof question !== "string") {
      return res.status(400).json({
        success: false,
        message: "Project, repository, and question are required.",
      });
    }

    if (question.trim().length < 3 || question.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Question must contain 3–2000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { repository, results } = await searchCodebase({
      projectId,
      repositoryId,
      userId: req.userId,
      question: question.trim(),
    });

    if (results.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No indexed code found. Index this repository first.",
      });
    }

    const context = results.map((item, index) => `
SOURCE ${index + 1}
File: ${item.filePath}
Language: ${item.language || "Unknown"}
Lines: ${item.startLine}-${item.endLine}

${item.content}
`).join("\n");

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert software engineer helping a developer understand a codebase.

Repository: ${repository.fullName}

Answer the user's question using ONLY the retrieved source code context below.

Rules:
1. Do not invent files, functions, or implementation details.
2. If the context does not contain enough information, clearly say so.
3. Explain the relevant implementation accurately.
4. Reference source files and line numbers in your answer.
5. Distinguish facts from assumptions.

RETRIEVED CODE CONTEXT:
${context}

USER QUESTION:
${question}`,
    });

    return res.status(200).json({
      success: true,
      repository: repository.fullName,
      answer: response.text,
      sources: results.map((item) => ({
        filePath: item.filePath,
        language: item.language,
        startLine: item.startLine,
        endLine: item.endLine,
      })),
    });
  } catch (error) {
    console.error("Codebase Q&A failed:", error.message);

    return res.status(error.status || 502).json({
      success: false,
      message: error.status
        ? error.message
        : "Unable to answer your codebase question. Please try again.",
    });
  }
};

module.exports = {
  askCodebase,
};
