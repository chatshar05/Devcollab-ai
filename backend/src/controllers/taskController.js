const prisma = require("../config/prisma");

// CREATE TASK
const createTask = async (req, res) => {
  try {
    const { title, description, priority, projectId, assigneeId } = req.body;

    const member = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: req.userId,
        },
      },
    });

    if (!member) {
      return res.status(403).json({
        success: false,
        message: "Not a project member",
      });
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        priority: priority || "MEDIUM",
        projectId,
        assigneeId,
        createdById: req.userId,
      },
    });

    res.status(201).json({ success: true, task });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};

// GET PROJECT TASKS
const getTasks = async (req, res) => {
  try {
    const { projectId } = req.params;

    const member = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: req.userId,
        },
      },
    });

    if (!member) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const tasks = await prisma.task.findMany({
      where: { projectId },
      include: {
        assignee: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, tasks });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch tasks" });
  }
};

// UPDATE TASK
const updateTask = async (req, res) => {
  try {
    const { status, priority, title, description, assigneeId } = req.body;

    const task = await prisma.task.findFirst({
      where: {
        id: req.params.taskId,
        project: {
          members: { some: { userId: req.userId } },
        },
      },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied",
      });
    }

    const updatedTask = await prisma.task.update({
      where: { id: task.id },
      data: { status, priority, title, description, assigneeId },
    });

    res.json({ success: true, task: updatedTask });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to update task" });
  }
};

// DELETE TASK
const deleteTask = async (req, res) => {
  try {
    const task = await prisma.task.findFirst({
      where: {
        id: req.params.taskId,
        project: {
          members: { some: { userId: req.userId } },
        },
      },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or access denied",
      });
    }

    await prisma.task.delete({ where: { id: task.id } });

    res.json({ success: true, message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete task" });
  }
};

module.exports = { createTask, getTasks, updateTask, deleteTask };