const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { addMember, removeMember } = require("../controllers/teamController");

router.use(authMiddleware);

router.post("/:projectId/members", addMember);
router.delete("/:projectId/members/:userId", removeMember);

module.exports = router;