const prisma = require("../config/prisma");

// ADD MEMBER
const addMember = async (req, res) => {
  try {
    const { email, role } = req.body;
    const { projectId } = req.params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, ownerId: req.userId },
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can add members",
      });
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const member = await prisma.projectMember.create({
      data: {
        projectId,
        userId: user.id,
        role: role === "ADMIN" ? "ADMIN" : "MEMBER",
      },
    });

    res.status(201).json({
      success: true,
      message: "Member added successfully",
      member,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Member may already exist",
    });
  }
};

// REMOVE MEMBER
const removeMember = async (req, res) => {
  try {
    const { projectId, userId } = req.params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, ownerId: req.userId },
    });

    if (!project) {
      return res.status(403).json({
        success: false,
        message: "Only the project owner can remove members",
      });
    }

    if (userId === req.userId) {
      return res.status(400).json({
        success: false,
        message: "Owner cannot remove themselves",
      });
    }

    await prisma.projectMember.delete({
      where: {
        projectId_userId: { projectId, userId },
      },
    });

    res.json({
      success: true,
      message: "Member removed successfully",
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: "Member not found",
    });
  }
};

module.exports = { addMember, removeMember };