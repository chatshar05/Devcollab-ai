const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  createShortUrl,
  redirectUrl,
  getUrlAnalytics,
} = require("../controllers/urlController");

router.post("/", authMiddleware, createShortUrl);
router.get("/:code/analytics", authMiddleware, getUrlAnalytics);
router.get("/:code", redirectUrl);

module.exports = router;