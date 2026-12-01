const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const { askCodebase } = require("../controllers/codebaseController");

const {
  reviewCode,
  generateTests,
  fixBugs,
  explainCode,
  generateDocumentation,
  refactorCode,
} = require("../controllers/aiController");

router.post("/review", authMiddleware, reviewCode);
router.post("/generate-tests", authMiddleware, generateTests);
router.post("/fix-bugs", authMiddleware, fixBugs);
router.post("/explain", authMiddleware, explainCode);
router.post("/documentation", authMiddleware, generateDocumentation);
router.post("/refactor", authMiddleware, refactorCode);
router.post("/ask-codebase", authMiddleware, askCodebase);

module.exports = router;