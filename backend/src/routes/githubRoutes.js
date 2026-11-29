const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  connectGitHub,
  githubCallback,
  getGitHubStatus,
  disconnectGitHub,
  getGitHubRepositories,
} = require("../controllers/githubController");

// Start OAuth
router.get("/connect", authMiddleware, connectGitHub);

// OAuth callback
router.get("/callback", githubCallback);

// Check connection
router.get("/status", authMiddleware, getGitHubStatus);

// Fetch GitHub repositories
router.get("/repositories", authMiddleware, getGitHubRepositories);

// Disconnect GitHub
router.delete("/disconnect", authMiddleware, disconnectGitHub);

module.exports = router;