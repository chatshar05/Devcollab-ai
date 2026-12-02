import { useEffect, useState } from "react";
import "./App.css";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Collaboration from "./Collaboration";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

async function api(endpoint, token, options = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));

  const [githubStatus, setGithubStatus] = useState({
    connected: false,
    username: null,
  });

  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [aiCode, setAiCode] = useState("");
  const [aiLanguage, setAiLanguage] = useState("javascript");
  const [aiReview, setAiReview] = useState("");
  const [aiReviewLoading, setAiReviewLoading] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [repositories, setRepositories] = useState([]);

  const [generatedTests, setGeneratedTests] = useState("");
  const [testGenerationLoading, setTestGenerationLoading] = useState(false);

  const [bugFixResult, setBugFixResult] = useState("");
  const [bugFixLoading, setBugFixLoading] = useState(false);

  const [codeExplanation, setCodeExplanation] = useState("");
  const [explanationLoading, setExplanationLoading] = useState(false);

  const [documentation, setDocumentation] = useState("");
  const [documentationLoading, setDocumentationLoading] = useState(false);

  const [refactoredCode, setRefactoredCode] = useState("");
  const [refactoringLoading, setRefactoringLoading] = useState(false);

  // GitHub repository browser state
  const [githubRepositories, setGithubRepositories] = useState([]);
  const [githubReposLoading, setGithubReposLoading] = useState(false);
  const [importingRepoId, setImportingRepoId] = useState(null);

  const [indexingRepoId, setIndexingRepoId] = useState(null);
  const [indexingResults, setIndexingResults] = useState({});

  // Codebase Chat (RAG)
  const [selectedRepositoryId, setSelectedRepositoryId] = useState("");
  const [codebaseQuestion, setCodebaseQuestion] = useState("");
  const [codebaseAnswer, setCodebaseAnswer] = useState("");
  const [codebaseSources, setCodebaseSources] = useState([]);
  const [codebaseLoading, setCodebaseLoading] = useState(false);

  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [projectForm, setProjectForm] = useState({
    name: "",
    description: "",
  });

  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  const [repoUrl, setRepoUrl] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [shortLink, setShortLink] = useState("");

  const [memberEmail, setMemberEmail] = useState("");

  // Handle GitHub OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const githubResult = params.get("github");

    if (githubResult) {
      if (githubResult === "connected") {
        setNotice("GitHub account connected successfully!");
      } else if (githubResult === "invalid_state") {
        setError(
          "GitHub connection failed: Invalid OAuth state. Please try again.",
        );
      } else {
        setError("GitHub connection failed. Please try again.");
      }

      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Load dashboard and GitHub status after login
  useEffect(() => {
    if (token) {
      loadDashboard();
      loadGitHubStatus();
    }
  }, [token]);

  // Load project-specific data
  useEffect(() => {
    if (activeProject) {
      loadProjectData(activeProject.id);
    }
  }, [activeProject]);

  async function loadDashboard() {
    try {
      setLoading(true);

      const [me, result] = await Promise.all([
        api("/api/auth/me", token),
        api("/api/projects", token),
      ]);

      setUser(me.user);
      setProjects(result.projects || []);

      if (result.projects?.length) {
        setActiveProject(result.projects[0]);
      } else {
        setActiveProject(null);
        setTasks([]);
        setRepositories([]);
      }
    } catch (err) {
      setError(err.message);
      logout();
    } finally {
      setLoading(false);
    }
  }

  async function loadProjectData(projectId) {
    try {
      const [taskResult, repoResult] = await Promise.all([
        api(`/api/tasks/${projectId}`, token),
        api(`/api/repositories/${projectId}`, token),
      ]);

      setTasks(taskResult.tasks || []);
      setRepositories(repoResult.repositories || []);
    } catch (err) {
      setError(err.message);
    }
  }

  // Start GitHub OAuth
  async function connectGitHub() {
    try {
      setError("");
      setNotice("");

      const data = await api("/api/github/connect", token);

      window.location.href = data.authorizationUrl;
    } catch (err) {
      setError(err.message);
    }
  }

  // Fetch GitHub connection status
  async function loadGitHubStatus() {
    try {
      const data = await api("/api/github/status", token);

      setGithubStatus({
        connected: data.connected,
        username: data.username,
      });
    } catch (err) {
      console.error("GitHub status error:", err.message);
    }
  }

  // Disconnect GitHub account
  async function disconnectGitHub() {
    const confirmed = window.confirm(
      "Are you sure you want to disconnect your GitHub account?",
    );

    if (!confirmed) return;

    try {
      setError("");
      setNotice("");

      await api("/api/github/disconnect", token, {
        method: "DELETE",
      });

      setGithubStatus({
        connected: false,
        username: null,
      });

      setGithubRepositories([]);

      setNotice("GitHub account disconnected successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  // Fetch repositories from GitHub
  async function fetchGitHubRepositories() {
    try {
      setError("");
      setNotice("");
      setGithubReposLoading(true);

      const data = await api("/api/github/repositories", token);

      setGithubRepositories(data.repositories || []);

      setNotice(`Successfully fetched ${data.count} GitHub repositories.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGithubReposLoading(false);
    }
  }

  // Index GitHub repository for RAG
  async function indexRepository(repo) {
    if (!activeProject) {
      setError("Please select a project first.");
      return;
    }

    try {
      setError("");
      setNotice("");
      setIndexingRepoId(repo.id);

      const data = await api(
        `/api/repositories/${activeProject.id}/${repo.id}/index`,
        token,
        { method: "POST" },
      );

      setIndexingResults((prev) => ({
        ...prev,
        [repo.id]: data.statistics,
      }));

      setNotice(
        `${repo.fullName} indexed successfully! ` +
          `${data.statistics.indexedFiles} files and ` +
          `${data.statistics.indexedChunks} chunks processed.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setIndexingRepoId(null);
    }
  }

  // Import GitHub repository into active project
  async function importGitHubRepository(repo) {
    if (!activeProject) {
      setError("Please select a project first.");
      return;
    }

    const alreadyImported = repositories.some(
      (item) => item.fullName.toLowerCase() === repo.fullName.toLowerCase(),
    );

    if (alreadyImported) {
      setNotice("This repository is already imported into this project.");
      return;
    }

    try {
      setError("");
      setNotice("");
      setImportingRepoId(repo.id);

      await api(`/api/repositories/${activeProject.id}`, token, {
        method: "POST",
        body: JSON.stringify({
          githubUrl: repo.githubUrl,
        }),
      });

      setNotice(`${repo.fullName} imported successfully!`);

      await loadProjectData(activeProject.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setImportingRepoId(null);
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setError("");

    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";

      const data = await api(endpoint, null, {
        method: "POST",
        body: JSON.stringify(authForm),
      });

      localStorage.setItem("token", data.token);
      setToken(data.token);
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    localStorage.removeItem("token");

    setToken(null);
    setUser(null);
    setProjects([]);
    setActiveProject(null);
    setTasks([]);
    setRepositories([]);
    setGithubRepositories([]);

    setGithubStatus({
      connected: false,
      username: null,
    });

    setError("");
    setNotice("");
  }

  async function createProject(e) {
    e.preventDefault();

    try {
      await api("/api/projects", token, {
        method: "POST",
        body: JSON.stringify(projectForm),
      });

      setProjectForm({
        name: "",
        description: "",
      });

      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTask(e) {
    e.preventDefault();

    try {
      await api("/api/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          ...taskForm,
          projectId: activeProject.id,
        }),
      });

      setTaskForm({
        title: "",
        description: "",
        priority: "MEDIUM",
      });

      await loadProjectData(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function addRepository(e) {
    e.preventDefault();

    try {
      await api(`/api/repositories/${activeProject.id}`, token, {
        method: "POST",
        body: JSON.stringify({
          githubUrl: repoUrl,
        }),
      });

      setRepoUrl("");
      setNotice("Repository connected successfully!");

      await loadProjectData(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function addMember(e) {
    e.preventDefault();

    try {
      await api(`/api/teams/${activeProject.id}/members`, token, {
        method: "POST",
        body: JSON.stringify({
          email: memberEmail,
        }),
      });

      setMemberEmail("");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createShortUrl(e) {
    e.preventDefault();

    try {
      const data = await api("/api/urls", token, {
        method: "POST",
        body: JSON.stringify({
          originalUrl,
          projectId: activeProject?.id,
        }),
      });

      setShortLink(data.shortUrl.shortLink);
      setOriginalUrl("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateTaskStatus(taskId, status) {
    try {
      await api(`/api/tasks/${taskId}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
        }),
      });

      await loadProjectData(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteRepository(repositoryId) {
    try {
      await api(
        `/api/repositories/${activeProject.id}/${repositoryId}`,
        token,
        {
          method: "DELETE",
        },
      );

      setNotice("Repository disconnected successfully.");
      await loadProjectData(activeProject.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewAnalytics(code) {
    try {
      const data = await api(`/api/urls/${code}/analytics`, token);

      alert(
        `Original URL: ${data.analytics.originalUrl}\nTotal clicks: ${data.analytics.totalClicks}`,
      );
    } catch (err) {
      setError(err.message);
    }
  }

  // Submit code to the AI service for review
  async function reviewCode(e) {
    e.preventDefault();
    setAiReview("");
    setError("");
    setAiReviewLoading(true);

    try {
      const data = await api("/api/ai/review", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setAiReview(data.review || "No review was returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setAiReviewLoading(false);
    }
  }

  async function generateTests(e) {
    e.preventDefault();
    setGeneratedTests("");
    setError("");
    setTestGenerationLoading(true);

    try {
      const data = await api("/api/ai/generate-tests", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setGeneratedTests(data.testCases || "No test cases returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setTestGenerationLoading(false);
    }
  }

  async function fixBugs(e) {
    e.preventDefault();
    setBugFixResult("");
    setError("");
    setBugFixLoading(true);

    try {
      const data = await api("/api/ai/fix-bugs", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setBugFixResult(data.bugFix || "No bug-fixing result returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBugFixLoading(false);
    }
  }

  async function explainCode(e) {
    e.preventDefault();
    setCodeExplanation("");
    setError("");
    setExplanationLoading(true);

    try {
      const data = await api("/api/ai/explain", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setCodeExplanation(data.explanation || "No explanation returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setExplanationLoading(false);
    }
  }

  async function generateDocumentation(e) {
    e.preventDefault();
    setDocumentation("");
    setError("");
    setDocumentationLoading(true);

    try {
      const data = await api("/api/ai/documentation", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setDocumentation(data.documentation || "No documentation returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setDocumentationLoading(false);
    }
  }

  async function refactorCode(e) {
    e.preventDefault();
    setRefactoredCode("");
    setError("");
    setRefactoringLoading(true);

    try {
      const data = await api("/api/ai/refactor", token, {
        method: "POST",
        body: JSON.stringify({
          code: aiCode,
          language: aiLanguage,
        }),
      });

      setRefactoredCode(data.refactoredCode || "No refactored code returned.");
    } catch (err) {
      setError(err.message);
    } finally {
      setRefactoringLoading(false);
    }
  }

  async function askCodebase(e) {
    e.preventDefault();

    if (!activeProject || !selectedRepositoryId) {
      setError("Please select a repository.");
      return;
    }

    setError("");
    setCodebaseAnswer("");
    setCodebaseSources([]);
    setCodebaseLoading(true);

    try {
      const data = await api("/api/ai/ask-codebase", token, {
        method: "POST",
        body: JSON.stringify({
          projectId: activeProject.id,
          repositoryId: selectedRepositoryId,
          question: codebaseQuestion,
        }),
      });

      setCodebaseAnswer(data.answer || "No answer returned.");
      setCodebaseSources(data.sources || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCodebaseLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand">
            <span className="brand-icon">D</span>
            <span>
              DevCollab<span className="accent"> AI</span>
            </span>
          </div>

          <h1>{authMode === "login" ? "Welcome back" : "Create account"}</h1>

          <p className="muted">Your collaborative development workspace.</p>

          {error && <div className="error">{error}</div>}

          <form onSubmit={handleAuth}>
            {authMode === "register" && (
              <input
                placeholder="Full name"
                required
                value={authForm.name}
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    name: e.target.value,
                  })
                }
              />
            )}

            <input
              type="email"
              placeholder="Email address"
              required
              value={authForm.email}
              onChange={(e) =>
                setAuthForm({
                  ...authForm,
                  email: e.target.value,
                })
              }
            />

            <input
              type="password"
              placeholder="Password"
              required
              value={authForm.password}
              onChange={(e) =>
                setAuthForm({
                  ...authForm,
                  password: e.target.value,
                })
              }
            />

            <button className="primary-btn full-btn">
              {authMode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {authMode === "login" ? " Sign up" : " Sign in"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: "overview", icon: "▦", label: "Overview" },
    { id: "tasks", icon: "☑", label: "Tasks" },
    { id: "repositories", icon: "⌘", label: "Repositories" },
    { id: "team", icon: "♧", label: "Team" },
    { id: "collaboration", icon: "⌨", label: "Live Collaboration" },
    { id: "ai-review", icon: "✦", label: "AI Code Review" },
    { id: "test-generator", icon: "✓", label: "AI Test Generator" },
    { id: "bug-fixer", icon: "⚡", label: "AI Bug Fixer" },
    { id: "code-explainer", icon: "📖", label: "AI Code Explanation" },
    { id: "documentation", icon: "📝", label: "AI Documentation" },
    { id: "refactor", icon: "♻️", label: "AI Code Refactoring" },
    { id: "codebase-chat", icon: "💬", label: "Codebase Chat" },
    { id: "shortener", icon: "↗", label: "URL Shortener" },
  ];

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">D</span>
          <span>
            DevCollab<span className="accent"> AI</span>
          </span>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <div className="project-selector">
          <span className="project-dot"></span>

          <select
            value={activeProject?.id || ""}
            onChange={(e) =>
              setActiveProject(projects.find((p) => p.id === e.target.value))
            }
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        <nav>
          <div className="workspace-label">MENU</div>

          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => setPage(item.id)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-avatar">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="user-info">
            <strong>{user?.name || "Developer"}</strong>
            <span>{user?.email}</span>
          </div>

          <button className="logout-btn" onClick={logout}>
            ↪
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>{navItems.find((n) => n.id === page)?.label}</strong>
          </div>

          <div className="topbar-right">
            <span className="online-dot"></span>
            Backend connected
            <div className="top-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          </div>
        </header>

        <section className="content-area">
          {error && (
            <div className="error">
              {error}
              <button onClick={() => setError("")}>✕</button>
            </div>
          )}

          {notice && (
            <div className="success-message" role="status">
              {notice}
              <button onClick={() => setNotice("")}>✕</button>
            </div>
          )}

          {loading ? (
            <p className="muted">Loading workspace...</p>
          ) : (
            <>
              {page === "overview" && (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="eyebrow">DEVELOPER WORKSPACE</span>

                      <h1>Good to see you, {user?.name?.split(" ")[0]}.</h1>

                      <p className="muted">
                        Here's what's happening in your workspace.
                      </p>
                    </div>
                  </div>

                  <div className="stats-grid">
                    <StatCard
                      label="Projects"
                      value={projects.length}
                      icon="▦"
                    />

                    <StatCard
                      label="Total Tasks"
                      value={tasks.length}
                      icon="☑"
                    />

                    <StatCard
                      label="Repositories"
                      value={repositories.length}
                      icon="⌘"
                    />

                    <StatCard
                      label="Completed Tasks"
                      value={
                        tasks.filter((t) => t.status === "COMPLETED").length
                      }
                      icon="✓"
                    />
                  </div>

                  <div className="dashboard-grid">
                    <div className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Recent Tasks</h2>
                          <p className="muted">Your project's tasks</p>
                        </div>

                        <button
                          className="text-btn"
                          onClick={() => setPage("tasks")}
                        >
                          View all →
                        </button>
                      </div>

                      {tasks.length === 0 ? (
                        <EmptyState text="No tasks yet. Create your first task." />
                      ) : (
                        tasks
                          .slice(0, 5)
                          .map((task) => <TaskRow key={task.id} task={task} />)
                      )}
                    </div>

                    <div className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Connected Repositories</h2>
                          <p className="muted">GitHub integrations</p>
                        </div>

                        <button
                          className="text-btn"
                          onClick={() => setPage("repositories")}
                        >
                          View all →
                        </button>
                      </div>

                      {repositories.length === 0 ? (
                        <EmptyState text="No repositories connected." />
                      ) : (
                        repositories.map((repo) => (
                          <div className="repo-row" key={repo.id}>
                            <span className="repo-icon">⌘</span>

                            <div>
                              <strong>{repo.name}</strong>
                              <span>{repo.fullName}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="panel project-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Your Projects</h2>
                        <p className="muted">
                          Manage your development projects
                        </p>
                      </div>
                    </div>

                    <form className="inline-form" onSubmit={createProject}>
                      <input
                        placeholder="New project name"
                        required
                        value={projectForm.name}
                        onChange={(e) =>
                          setProjectForm({
                            ...projectForm,
                            name: e.target.value,
                          })
                        }
                      />

                      <input
                        placeholder="Description"
                        value={projectForm.description}
                        onChange={(e) =>
                          setProjectForm({
                            ...projectForm,
                            description: e.target.value,
                          })
                        }
                      />

                      <button className="primary-btn">+ New Project</button>
                    </form>

                    <div className="project-list">
                      {projects.map((project) => (
                        <button
                          className={`project-card ${
                            activeProject?.id === project.id ? "selected" : ""
                          }`}
                          key={project.id}
                          onClick={() => setActiveProject(project)}
                        >
                          <span className="project-card-icon">▦</span>

                          <strong>{project.name}</strong>

                          <span className="muted">
                            {project.description || "No description"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {page === "tasks" && (
                <PageSection
                  title="Task Management"
                  subtitle="Create, organize and track project tasks."
                >
                  {activeProject && (
                    <>
                      <form className="form-panel" onSubmit={createTask}>
                        <h3>Create a task</h3>

                        <input
                          placeholder="Task title"
                          required
                          value={taskForm.title}
                          onChange={(e) =>
                            setTaskForm({
                              ...taskForm,
                              title: e.target.value,
                            })
                          }
                        />

                        <textarea
                          placeholder="Task description"
                          value={taskForm.description}
                          onChange={(e) =>
                            setTaskForm({
                              ...taskForm,
                              description: e.target.value,
                            })
                          }
                        />

                        <select
                          value={taskForm.priority}
                          onChange={(e) =>
                            setTaskForm({
                              ...taskForm,
                              priority: e.target.value,
                            })
                          }
                        >
                          <option value="LOW">Low priority</option>
                          <option value="MEDIUM">Medium priority</option>
                          <option value="HIGH">High priority</option>
                        </select>

                        <button className="primary-btn">Create Task</button>
                      </form>

                      <div className="panel">
                        <h2>All Tasks ({tasks.length})</h2>

                        {tasks.map((task) => (
                          <div className="task-list-row" key={task.id}>
                            <div>
                              <strong>{task.title}</strong>
                              <p className="muted">{task.description}</p>
                            </div>

                            <select
                              value={task.status}
                              onChange={(e) =>
                                updateTaskStatus(task.id, e.target.value)
                              }
                            >
                              <option value="TODO">To do</option>
                              <option value="IN_PROGRESS">In progress</option>
                              <option value="COMPLETED">Completed</option>
                            </select>
                          </div>
                        ))}

                        {tasks.length === 0 && (
                          <EmptyState text="No tasks created yet." />
                        )}
                      </div>
                    </>
                  )}
                </PageSection>
              )}

              {page === "repositories" && (
                <PageSection
                  title="GitHub Repositories"
                  subtitle="Connect your GitHub account and manage project repositories."
                >
                  {activeProject ? (
                    <>
                      {/* GitHub Account Connection */}
                      <div className="panel">
                        <div className="panel-heading">
                          <div>
                            <h2>GitHub Account</h2>

                            <p className="muted">
                              {githubStatus.connected
                                ? `Connected as @${githubStatus.username}`
                                : "Authorize DevCollab AI to access your GitHub account."}
                            </p>
                          </div>

                          {githubStatus.connected ? (
                            <button
                              type="button"
                              className="danger-btn"
                              onClick={disconnectGitHub}
                            >
                              Disconnect GitHub
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="primary-btn"
                              onClick={connectGitHub}
                            >
                              Connect GitHub Account
                            </button>
                          )}
                        </div>

                        {githubStatus.connected && (
                          <p className="muted">
                            ✓ Your GitHub account is successfully connected.
                          </p>
                        )}
                      </div>

                      {/* GitHub Repository Browser */}
                      {githubStatus.connected && (
                        <div className="panel">
                          <div className="panel-heading">
                            <div>
                              <h2>Import from GitHub</h2>
                              <p className="muted">
                                Browse your GitHub repositories and import them
                                into {activeProject.name}.
                              </p>
                            </div>

                            <button
                              type="button"
                              className="primary-btn"
                              onClick={fetchGitHubRepositories}
                              disabled={githubReposLoading}
                            >
                              {githubReposLoading
                                ? "Fetching..."
                                : "↻ Fetch Repositories"}
                            </button>
                          </div>

                          {githubReposLoading && (
                            <p className="muted">
                              Fetching repositories from GitHub...
                            </p>
                          )}

                          {!githubReposLoading &&
                            githubRepositories.length === 0 && (
                              <EmptyState text="Click Fetch Repositories to browse your GitHub repositories." />
                            )}

                          <div className="github-repo-grid">
                            {githubRepositories.map((repo) => {
                              const alreadyImported = repositories.some(
                                (item) =>
                                  item.fullName?.toLowerCase() ===
                                  repo.fullName?.toLowerCase(),
                              );

                              return (
                                <div className="github-repo-card" key={repo.id}>
                                  <div className="github-repo-card-header">
                                    <span className="repo-icon">⌘</span>

                                    <span className="visibility-badge">
                                      {repo.isPrivate
                                        ? "🔒 Private"
                                        : "🌐 Public"}
                                    </span>
                                  </div>

                                  <h3>{repo.name}</h3>

                                  <p className="muted">
                                    {repo.description ||
                                      "No description available."}
                                  </p>

                                  <div className="github-repo-meta">
                                    <span>
                                      {repo.language || "Not specified"}
                                    </span>

                                    <span>
                                      Updated{" "}
                                      {repo.updatedAt
                                        ? new Date(
                                            repo.updatedAt,
                                          ).toLocaleDateString()
                                        : "N/A"}
                                    </span>
                                  </div>

                                  <div className="github-repo-actions">
                                    <a
                                      href={repo.githubUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-btn"
                                    >
                                      View ↗
                                    </a>

                                    <button
                                      type="button"
                                      className={
                                        alreadyImported
                                          ? "secondary-btn"
                                          : "primary-btn"
                                      }
                                      disabled={
                                        alreadyImported ||
                                        importingRepoId === repo.id
                                      }
                                      onClick={() =>
                                        importGitHubRepository(repo)
                                      }
                                    >
                                      {alreadyImported
                                        ? "✓ Imported"
                                        : importingRepoId === repo.id
                                          ? "Importing..."
                                          : "Import to Project"}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Manual Repository Connection */}
                      <form className="form-panel" onSubmit={addRepository}>
                        <h3>Connect a repository manually</h3>

                        <input
                          type="url"
                          placeholder="https://github.com/username/repository"
                          required
                          value={repoUrl}
                          onChange={(e) => setRepoUrl(e.target.value)}
                        />

                        <button className="primary-btn">
                          + Connect Repository
                        </button>
                      </form>

                      {/* Connected Repositories */}
                      <div className="panel">
                        <h2>Connected Repositories ({repositories.length})</h2>

                        {repositories.map((repo) => (
                          <div className="repo-row repo-detail" key={repo.id}>
                            <span className="repo-icon">⌘</span>

                            <div>
                              <strong>{repo.fullName}</strong>

                              <a
                                href={repo.githubUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Open on GitHub ↗
                              </a>
                              <button
                                className="primary-btn"
                                disabled={indexingRepoId === repo.id}
                                onClick={() => indexRepository(repo)}
                              >
                                {indexingRepoId === repo.id
                                  ? "Indexing..."
                                  : "Index Repository"}
                              </button>

                              {indexingResults[repo.id] && (
                                <p>
                                  ✓ Indexed:{" "}
                                  {indexingResults[repo.id].indexedFiles} files,{" "}
                                  {indexingResults[repo.id].indexedChunks}{" "}
                                  chunks
                                </p>
                              )}
                            </div>

                            <button
                              className="danger-btn"
                              onClick={() => deleteRepository(repo.id)}
                            >
                              Disconnect
                            </button>
                          </div>
                        ))}

                        {repositories.length === 0 && (
                          <EmptyState text="No repositories connected." />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="panel">
                      <EmptyState text="Create or select a project before connecting repositories." />
                    </div>
                  )}
                </PageSection>
              )}

              {page === "team" && (
                <PageSection
                  title="Team Management"
                  subtitle="Manage project members and collaboration."
                >
                  {activeProject && (
                    <>
                      <form className="form-panel" onSubmit={addMember}>
                        <h3>Invite a team member</h3>

                        <input
                          type="email"
                          placeholder="Member's registered email"
                          required
                          value={memberEmail}
                          onChange={(e) => setMemberEmail(e.target.value)}
                        />

                        <button className="primary-btn">Add Member</button>
                      </form>

                      <div className="panel">
                        <h2>Project Members</h2>

                        {activeProject.members?.map((member) => (
                          <div className="member-row" key={member.id}>
                            <div className="user-avatar">
                              {member.user?.name?.charAt(0)?.toUpperCase()}
                            </div>

                            <div>
                              <strong>{member.user?.name}</strong>
                              <p className="muted">{member.user?.email}</p>
                            </div>

                            <span className="role-badge">{member.role}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </PageSection>
              )}

              {page === "ai-review" && (
                <PageSection
                  title="AI Code Review"
                  subtitle="Get AI-powered feedback on bugs, security, performance, and code quality."
                >
                  <form className="form-panel" onSubmit={reviewCode}>
                    <h3>Submit code for review</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste your code here..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={aiReviewLoading}
                    >
                      {aiReviewLoading ? "Reviewing..." : "✦ Review Code"}
                    </button>
                  </form>

                  {aiReview && (
                    <div className="panel">
                      <h2>AI Review Results</h2>

                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {aiReview.replace(/\\([`*_{}\[\]()#+.!|>~-])/g, "$1")}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "test-generator" && (
                <PageSection
                  title="AI Test Generator"
                  subtitle="Generate unit tests, edge cases, and expected outputs for your code."
                >
                  <form className="form-panel" onSubmit={generateTests}>
                    <h3>Generate test cases</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste your code here..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={testGenerationLoading}
                    >
                      {testGenerationLoading
                        ? "Generating..."
                        : "✓ Generate Test Cases"}
                    </button>
                  </form>

                  {generatedTests && (
                    <div className="panel">
                      <h2>Generated Test Cases</h2>
                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {generatedTests.replace(
                            /\\([`*_{}\[\]()#+.!|>~-])/g,
                            "$1",
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "bug-fixer" && (
                <PageSection
                  title="AI Bug Fixer"
                  subtitle="Detect bugs, understand errors, and generate corrected code using AI."
                >
                  <form className="form-panel" onSubmit={fixBugs}>
                    <h3>Debug your code</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste your buggy code here..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={bugFixLoading}
                    >
                      {bugFixLoading ? "Fixing Bugs..." : "⚡ Fix My Code"}
                    </button>
                  </form>

                  {bugFixResult && (
                    <div className="panel">
                      <h2>AI Bug Fix Results</h2>

                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {bugFixResult.replace(
                            /\\([`*_{}\[\]()#+.!|>~-])/g,
                            "$1",
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "code-explainer" && (
                <PageSection
                  title="AI Code Explanation"
                  subtitle="Understand unfamiliar code with beginner-friendly explanations and complexity analysis."
                >
                  <form className="form-panel" onSubmit={explainCode}>
                    <h3>Explain your code</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste code you want explained..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={explanationLoading}
                    >
                      {explanationLoading ? "Explaining..." : "📖 Explain Code"}
                    </button>
                  </form>

                  {codeExplanation && (
                    <div className="panel">
                      <h2>AI Code Explanation</h2>
                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {codeExplanation.replace(
                            /\\([`*_{}\[\]()#+.!|>~-])/g,
                            "$1",
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "documentation" && (
                <PageSection
                  title="AI Documentation Generator"
                  subtitle="Generate professional documentation for your code automatically."
                >
                  <form className="form-panel" onSubmit={generateDocumentation}>
                    <h3>Generate code documentation</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste your code here..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={documentationLoading}
                    >
                      {documentationLoading
                        ? "Generating Documentation..."
                        : "📝 Generate Documentation"}
                    </button>
                  </form>

                  {documentation && (
                    <div className="panel">
                      <h2>Generated Documentation</h2>
                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {documentation.replace(
                            /\\([`*_{}\[\]()#+.!|>~-])/g,
                            "$1",
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "refactor" && (
                <PageSection
                  title="AI Code Refactoring"
                  subtitle="Improve code quality, readability, performance and maintainability."
                >
                  <form className="form-panel" onSubmit={refactorCode}>
                    <h3>Refactor your code</h3>

                    <select
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                      <option value="go">Go</option>
                    </select>

                    <textarea
                      placeholder="Paste code you want to refactor..."
                      value={aiCode}
                      onChange={(e) => setAiCode(e.target.value)}
                      rows={14}
                      required
                    />

                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={refactoringLoading}
                    >
                      {refactoringLoading
                        ? "Refactoring..."
                        : "♻️ Refactor Code"}
                    </button>
                  </form>

                  {refactoredCode && (
                    <div className="panel">
                      <h2>Refactoring Results</h2>
                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {refactoredCode.replace(
                            /\\([`*_{}\[\]()#+.!|>~-])/g,
                            "$1",
                          )}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </PageSection>
              )}

              {page === "collaboration" && (
                <Collaboration
                  token={token}
                  projectId={activeProject?.id}
                  userName={user?.name}
                />
              )}

              {page === "codebase-chat" && (
                <PageSection
                  title="AI Codebase Chat"
                  subtitle="Ask questions about your GitHub repository using RAG-powered code search."
                >
                  <div className="form-panel">
                    <h3>Select a repository</h3>

                    {!activeProject ? (
                      <EmptyState text="Please select a project first." />
                    ) : repositories.length === 0 ? (
                      <EmptyState text="Connect a GitHub repository first." />
                    ) : (
                      <>
                        <select
                          value={selectedRepositoryId}
                          onChange={(e) =>
                            setSelectedRepositoryId(e.target.value)
                          }
                        >
                          <option value="">Choose a repository</option>
                          {repositories.map((repo) => (
                            <option key={repo.id} value={repo.id}>
                              {repo.fullName}
                            </option>
                          ))}
                        </select>

                        <form onSubmit={askCodebase}>
                          <textarea
                            placeholder="Example: Explain the authentication flow in this project..."
                            value={codebaseQuestion}
                            onChange={(e) =>
                              setCodebaseQuestion(e.target.value)
                            }
                            rows={4}
                            minLength={3}
                            maxLength={2000}
                            required
                          />

                          <button
                            className="primary-btn"
                            type="submit"
                            disabled={codebaseLoading || !selectedRepositoryId}
                          >
                            {codebaseLoading
                              ? "Analyzing codebase..."
                              : "💬 Ask AI"}
                          </button>
                        </form>
                      </>
                    )}
                  </div>

                  {codebaseLoading && (
                    <div className="panel">
                      <p>
                        Searching repository code and generating an answer...
                      </p>
                    </div>
                  )}

                  {codebaseAnswer && (
                    <div className="panel">
                      <h2>AI Answer</h2>

                      <div className="ai-review-result">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {codebaseAnswer}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}

                  {codebaseSources.length > 0 && (
                    <div className="panel">
                      <h2>📁 Source References</h2>

                      {codebaseSources.map((source, index) => (
                        <div
                          className="repo-row"
                          key={`${source.filePath}-${index}`}
                        >
                          <div>
                            <strong>{source.filePath}</strong>
                            <p className="muted">
                              {source.language || "Code"} · Lines{" "}
                              {source.startLine}–{source.endLine}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </PageSection>
              )}

              {page === "shortener" && (
                <PageSection
                  title="URL Shortener"
                  subtitle="Create short links and track their performance."
                >
                  <form className="form-panel" onSubmit={createShortUrl}>
                    <h3>Create a short link</h3>

                    <input
                      type="url"
                      placeholder="https://example.com/long-url"
                      required
                      value={originalUrl}
                      onChange={(e) => setOriginalUrl(e.target.value)}
                    />

                    <button className="primary-btn">Generate Short URL</button>

                    {shortLink && (
                      <div className="short-result">
                        <div>
                          <span className="muted">Your short link</span>

                          <a href={shortLink} target="_blank" rel="noreferrer">
                            {shortLink}
                          </a>
                        </div>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() =>
                            navigator.clipboard.writeText(shortLink)
                          }
                        >
                          Copy
                        </button>
                      </div>
                    )}
                  </form>

                  <div className="panel">
                    <h2>Analytics</h2>

                    <p className="muted">
                      Enter a previously generated short-link code to view its
                      click analytics.
                    </p>

                    <AnalyticsLookup onView={viewAnalytics} />
                  </div>
                </PageSection>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <p className="muted">{label}</p>
      <h2>{value}</h2>
    </div>
  );
}

function PageSection({ title, subtitle, children }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">DEV COLLABORATION</span>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
      </div>

      {children}
    </>
  );
}

function TaskRow({ task }) {
  return (
    <div className="task-row">
      <div>
        <strong>{task.title}</strong>
        <span className="muted">{task.priority} priority</span>
      </div>

      <span className={`status-badge ${task.status?.toLowerCase()}`}>
        {task.status?.replace("_", " ")}
      </span>
    </div>
  );
}

function EmptyState({ text }) {
  return <div className="empty-state">{text}</div>;
}

function AnalyticsLookup({ onView }) {
  const [code, setCode] = useState("");

  return (
    <form
      className="inline-form analytics-form"
      onSubmit={(e) => {
        e.preventDefault();
        onView(code);
      }}
    >
      <input
        placeholder="Enter short URL code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
      />

      <button className="primary-btn">View Analytics</button>
    </form>
  );
}

export default App;
