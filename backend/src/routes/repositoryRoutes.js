const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  addRepository,
  getRepositories,
  deleteRepository,
  indexRepository,
  getRepositoryFiles,
  getRepositoryFile,
  commitRepositoryFile,
  getRepositoryCommits,
  createRepositoryPullRequest,
  createRepositoryBranch,
} = require("../controllers/repositoryController");

router.post("/:projectId", authMiddleware, addRepository);

router.get("/:projectId", authMiddleware, getRepositories);

router.post(
  "/:projectId/:repositoryId/index",
  authMiddleware,
  indexRepository
);

router.delete(
  "/:projectId/:repositoryId",
  authMiddleware,
  deleteRepository
);

router.get("/:projectId/:repositoryId/files", authMiddleware, getRepositoryFiles);
router.get("/:projectId/:repositoryId/file", authMiddleware, getRepositoryFile);

router.post("/:projectId/:repositoryId/commit", authMiddleware, commitRepositoryFile);

router.post("/:projectId/:repositoryId/branches", authMiddleware, createRepositoryBranch);
router.get("/:projectId/:repositoryId/commits", authMiddleware, getRepositoryCommits);
router.post("/:projectId/:repositoryId/pull-requests", authMiddleware, createRepositoryPullRequest);

module.exports = router;
