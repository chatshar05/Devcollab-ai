
const prisma = require("../config/prisma");
const redis = require("../config/redis");
const crypto = require("crypto");

// CREATE SHORT URL
const createShortUrl = async (req, res) => {
  try {
    const { originalUrl, projectId } = req.body;

    if (!originalUrl) {
      return res.status(400).json({
        success: false,
        message: "Original URL is required",
      });
    }

    try {
      const parsedUrl = new URL(originalUrl);

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
          success: false,
          message: "Only HTTP and HTTPS URLs are allowed",
        });
      }
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid URL",
      });
    }

    const code = crypto.randomBytes(4).toString("hex");

    const shortUrl = await prisma.shortUrl.create({
      data: {
        code,
        originalUrl,
        createdById: req.userId,
        projectId: projectId || null,
      },
    });

    return res.status(201).json({
      success: true,
      shortUrl: {
        ...shortUrl,
        shortLink: `${process.env.BASE_URL || "http://localhost:5001"}/s/${code}`,
      },
    });
  } catch (error) {
    console.error("Create URL error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create short URL",
    });
  }
};

// REDIRECT SHORT URL + TRACK CLICKS
const redirectUrl = async (req, res) => {
  try {
    const { code } = req.params;

    let originalUrl = await redis.get(`url:${code}`);

    if (!originalUrl) {
      const url = await prisma.shortUrl.findUnique({
        where: { code },
      });

      if (!url) {
        return res.status(404).json({
          success: false,
          message: "Short URL not found",
        });
      }

      originalUrl = url.originalUrl;

      await redis.set(`url:${code}`, originalUrl, "EX", 3600);
    }

    const urlRecord = await prisma.shortUrl.findUnique({
      where: { code },
      select: { id: true },
    });

    if (!urlRecord) {
      return res.status(404).json({
        success: false,
        message: "Short URL not found",
      });
    }

    await prisma.$transaction([
      prisma.shortUrl.update({
        where: { code },
        data: {
          clickCount: {
            increment: 1,
          },
        },
      }),

      prisma.urlClick.create({
        data: {
          shortUrlId: urlRecord.id,
          referrer: req.get("referer") || null,
        },
      }),
    ]);

    return res.redirect(originalUrl);
  } catch (error) {
    console.error("Redirect error:", error);

    return res.status(500).json({
      success: false,
      message: "Redirect failed",
    });
  }
};

// GET URL ANALYTICS (ONLY URL CREATOR)
const getUrlAnalytics = async (req, res) => {
  try {
    const { code } = req.params;

    const url = await prisma.shortUrl.findFirst({
      where: {
        code,
        createdById: req.userId,
      },
      include: {
        clicks: {
          orderBy: {
            clickedAt: "desc",
          },
          take: 20,
        },
      },
    });

    if (!url) {
      return res.status(404).json({
        success: false,
        message: "URL not found or you do not have permission to view its analytics",
      });
    }

    return res.json({
      success: true,
      analytics: {
        originalUrl: url.originalUrl,
        totalClicks: url.clickCount,
        recentClicks: url.clicks,
      },
    });
  } catch (error) {
    console.error("Analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Analytics retrieval failed",
    });
  }
};

module.exports = {
  createShortUrl,
  redirectUrl,
  getUrlAnalytics,
};
