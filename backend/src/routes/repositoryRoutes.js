const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  addRepository,
  getRepositories,
  deleteRepository,
} = require("../controllers/repositoryController");

router.post("/:projectId", authMiddleware, addRepository);

router.get("/:projectId", authMiddleware, getRepositories);

router.delete(
  "/:projectId/:repositoryId",
  authMiddleware,
  deleteRepository
);

module.exports = router;
