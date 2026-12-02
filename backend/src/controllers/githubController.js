const crypto = require("crypto");
const prisma = require("../config/prisma");
const redis = require("../config/redis");
const { encryptToken } = require("../utils/tokenEncryption");
const { decryptToken } = require("../utils/tokenEncryption");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const CALLBACK_URL =
  process.env.GITHUB_CALLBACK_URL ||
  "http://localhost:5001/api/github/callback";

// Start GitHub OAuth
const connectGitHub = async (req, res) => {
  try {
    if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
      throw new Error("GitHub OAuth credentials are not configured");
    }

    const state = crypto.randomBytes(32).toString("hex");

    await redis.set(`github:oauth:state:${state}`, req.userId, "EX", 600);

    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID,
      redirect_uri: CALLBACK_URL,
      scope: "read:user user:email repo",
      state,
    });

    return res.json({
      success: true,
      authorizationUrl: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
  } catch (error) {
    console.error("GitHub OAuth start error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to start GitHub connection",
    });
  }
};

// GitHub OAuth callback
const githubCallback = async (req, res) => {
  try {
    const { code, state, error } = req.query;

    if (error || !code || !state) {
      return res.redirect(`${FRONTEND_URL}/?github=failed`);
    }

    const stateKey = `github:oauth:state:${state}`;
    const userId = await redis.get(stateKey);

    if (!userId) {
      return res.redirect(`${FRONTEND_URL}/?github=invalid_state`);
    }

    await redis.del(stateKey);

    const tokenResponse = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: CALLBACK_URL,
        }),
      },
    );

    const tokenData = await tokenResponse.json();
    console.error("GitHub token exchange details:", {
      status: tokenResponse.status,
      error: tokenData.error,
      description: tokenData.error_description,
    });

    if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) {
      throw new Error("GitHub token exchange failed");
    }

    const accessToken = tokenData.access_token;

    const githubResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!githubResponse.ok) {
      throw new Error("Unable to fetch GitHub user");
    }

    const githubUser = await githubResponse.json();

    await prisma.user.update({
      where: { id: userId },
      data: {
        githubId: String(githubUser.id),
        githubUsername: githubUser.login,
        githubAccessTokenEncrypted: encryptToken(accessToken),
        githubConnectedAt: new Date(),
      },
    });

    return res.redirect(`${FRONTEND_URL}/?github=connected`);
  } catch (error) {
    console.error("GitHub OAuth callback error:", error.message);
    return res.redirect(`${FRONTEND_URL}/?github=failed`);
  }
};

// Check GitHub connection status
const getGitHubStatus = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        githubUsername: true,
        githubConnectedAt: true,
      },
    });

    return res.json({
      success: true,
      connected: Boolean(user?.githubUsername),
      username: user?.githubUsername || null,
      connectedAt: user?.githubConnectedAt || null,
    });
  } catch (error) {
    console.error("GitHub status error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch GitHub status",
    });
  }
};

// Disconnect GitHub
const disconnectGitHub = async (req, res) => {
  try {
    await prisma.user.update({
      where: { id: req.userId },
      data: {
        githubId: null,
        githubUsername: null,
        githubAccessTokenEncrypted: null,
        githubConnectedAt: null,
      },
    });

    return res.json({
      success: true,
      message: "GitHub disconnected successfully",
    });
  } catch (error) {
    console.error("GitHub disconnect error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to disconnect GitHub",
    });
  }
};

// Fetch authenticated user's GitHub repositories
const getGitHubRepositories = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        githubAccessTokenEncrypted: true,
      },
    });

    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({
        success: false,
        message: "Please connect your GitHub account first",
      });
    }

    const accessToken = decryptToken(user.githubAccessTokenEncrypted);

    const response = await fetch(
      "https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
    );

    if (!response.ok) {
      throw new Error("Failed to fetch repositories from GitHub");
    }

    const repositories = await response.json();

    return res.json({
      success: true,
      count: repositories.length,
      repositories: repositories.map((repo) => ({
        id: repo.id,
        name: repo.name,
        fullName: repo.full_name,
        githubUrl: repo.html_url,
        description: repo.description,
        isPrivate: repo.private,
        defaultBranch: repo.default_branch,
        language: repo.language,
        updatedAt: repo.updated_at,
      })),
    });
  } catch (error) {
    console.error("GitHub repositories error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch GitHub repositories",
    });
  }
};

module.exports = {
  connectGitHub,
  githubCallback,
  getGitHubStatus,
  disconnectGitHub,
  getGitHubRepositories,
};
