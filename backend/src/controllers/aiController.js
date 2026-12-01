const reviewCode = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to review.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert software engineer. Review the following ${language} code for bugs, security vulnerabilities, performance issues, code quality, and best practices. Explain issues clearly and suggest improvements.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      review: response.text,
    });
  } catch (error) {
    console.error("Gemini code review failed:", error.status, error.message);

    return res.status(502).json({
      success: false,
      message: "AI code review failed. Please try again.",
    });
  }
};

const generateTests = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to generate tests.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert software test engineer.

Generate comprehensive test cases for the following ${language} code.

Include:
1. Normal test cases.
2. Edge cases.
3. Boundary conditions.
4. Invalid input tests.
5. Expected outputs.
6. Recommended testing framework for the language.

Provide runnable test code where possible. Explain each test case briefly.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      testCases: response.text,
    });
  } catch (error) {
    console.error("Gemini test generation failed:", error.status, error.message);

    return res.status(502).json({
      success: false,
      message: "AI test generation failed. Please try again.",
    });
  }
};

const fixBugs = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to debug.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert software debugging engineer.

Analyze the following ${language} code.

Provide:
1. Bugs and errors identified.
2. Explanation of why each bug occurs.
3. Corrected code in a complete code block.
4. Improvements made.
5. Any remaining limitations or assumptions.

Do not invent bugs. If the code is already correct, explain that clearly.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      bugFix: response.text,
    });
  } catch (error) {
    console.error("Gemini bug fixing failed:", error.status, error.message);

    return res.status(502).json({
      success: false,
      message: "AI bug fixing failed. Please try again.",
    });
  }
};

const explainCode = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to explain.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert programming instructor.

Explain the following ${language} code in a beginner-friendly way.

Include:
1. Overall purpose of the code.
2. Line-by-line explanation.
3. Explanation of functions, classes, and important variables.
4. Step-by-step execution flow.
5. Time and space complexity (Big O).
6. Important programming concepts used.
7. A simple example of how the code works.

Keep the explanation clear, accurate, and structured.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      explanation: response.text,
    });
  } catch (error) {
    console.error("Gemini code explanation failed:", error.status, error.message);

    return res.status(502).json({
      success: false,
      message: "AI code explanation failed. Please try again.",
    });
  }
};

const generateDocumentation = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to document.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are an expert technical writer and software engineer.

Generate professional documentation for the following ${language} code.

Include:
1. Overview and purpose.
2. Function and class descriptions.
3. Parameters and return values.
4. Usage examples.
5. Important implementation details.
6. Relevant comments or documentation annotations (JSDoc, docstrings, etc.).

Keep the documentation accurate and well-structured.
Do not invent functionality that is not present in the code.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      documentation: response.text,
    });
  } catch (error) {
    console.error(
      "Gemini documentation generation failed:",
      error.status,
      error.message
    );

    return res.status(502).json({
      success: false,
      message: "Documentation generation failed. Please try again.",
    });
  }
};

const refactorCode = async (req, res) => {
  try {
    const { code, language = "javascript" } = req.body;

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide code to refactor.",
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must not exceed 20,000 characters.",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "AI service is not configured.",
      });
    }

    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `You are a senior software engineer specializing in clean code and software architecture.

Refactor the following ${language} code.

Provide:
1. Refactored complete code.
2. Explanation of improvements.
3. Readability improvements.
4. Performance improvements, if applicable.
5. Best practices applied.
6. Any remaining limitations.

Important:
- Preserve the original functionality.
- Do not introduce unnecessary complexity.
- Do not invent requirements.
- Use appropriate language conventions.

Code:
${code}`,
    });

    return res.status(200).json({
      success: true,
      refactoredCode: response.text,
    });
  } catch (error) {
    console.error(
      "Gemini code refactoring failed:",
      error.status,
      error.message
    );

    return res.status(502).json({
      success: false,
      message: "Code refactoring failed. Please try again.",
    });
  }
};

module.exports = {
  reviewCode,
  generateTests,
  fixBugs,
  explainCode,
  generateDocumentation,
  refactorCode,
};