import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import * as Y from "yjs";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function Collaboration({ token, projectId, userName }) {
  const [repositories, setRepositories] = useState([]);
  const [repositoryId, setRepositoryId] = useState("");
  const [files, setFiles] = useState([]);
  const [filePath, setFilePath] = useState("");
  const [initialContent, setInitialContent] = useState(null);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("Disconnected");
  const [users, setUsers] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [commitMessage, setCommitMessage] = useState("Update file using DevCollab AI");
  const [commits, setCommits] = useState([]);
  const [activeBranch, setActiveBranch] = useState("");
  const [defaultBranch, setDefaultBranch] = useState("main");
  const [newBranch, setNewBranch] = useState("feature/devcollab-changes");
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [prTitle, setPrTitle] = useState("Code changes from DevCollab AI");
  const [prBody, setPrBody] = useState("Changes developed and reviewed using DevCollab AI.");
  const [prHead, setPrHead] = useState("");
  const [prBase, setPrBase] = useState("main");
  const [prStatus, setPrStatus] = useState("");
  const docRef = useRef(null);

  async function request(path) {
    const response = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Request failed");
    return data;
  }

  useEffect(() => {
    if (!projectId || !token) return;
    let active = true;

    request(`/api/repositories/${projectId}`)
      .then(data => {
        if (!active) return;
        setRepositories(data.repositories || []);
        if (data.repositories?.length) {
          const first = data.repositories[0];
          const base = first.defaultBranch || "main";
          setRepositoryId(first.id);
          setDefaultBranch(base);
          setActiveBranch(base);
          setPrBase(base);
        }
      })
      .catch(error => setStatus(error.message));

    return () => { active = false; };
  }, [projectId, token]);

  useEffect(() => {
    if (!repositoryId) return;
    const selectedRepo = repositories.find(repo => repo.id === repositoryId);
    const base = selectedRepo?.defaultBranch || "main";
    setDefaultBranch(base);
    setActiveBranch(base);
    setPrBase(base);
    let active = true;

    setFiles([]);
    setFilePath("");
    setInitialContent(null);
    setCode("");
    setLoading(true);

    request(`/api/repositories/${projectId}/${repositoryId}/files?branch=${encodeURIComponent(activeBranch || base)}`)
      .then(data => {
        if (!active) return;
        setFiles(data.files || []);
      })
      .catch(error => setStatus(error.message))
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [repositoryId, projectId, token, repositories]);

  useEffect(() => {
    if (!repositoryId || !filePath) return;
    let active = true;

    setInitialContent(null);
    setCode("");
    setStatus("Loading file...");

    request(`/api/repositories/${projectId}/${repositoryId}/file?path=${encodeURIComponent(filePath)}&branch=${encodeURIComponent(activeBranch)}`)
      .then(data => { if (active) setInitialContent(data.content); })
      .catch(error => { if (active) setStatus(error.message); });

    return () => { active = false; };
  }, [filePath, repositoryId, projectId, token, activeBranch]);

  useEffect(() => {
    if (!token || !projectId || !filePath || initialContent === null) return;

    const doc = new Y.Doc();
    const sharedText = doc.getText("code");
    const socket = io(API, { auth: { token } });
    docRef.current = doc;

    const onUpdate = (update, origin) => {
      setCode(sharedText.toString());
      if (origin !== "remote" && socket.connected) {
        socket.emit("collab:update", {
          projectId,
          repositoryId,
          filePath,
          update: Array.from(update)
        });
      }
    };

    doc.on("update", onUpdate);

    socket.on("connect", () => {
      setStatus("Joining file...");
      socket.emit("collab:join", { projectId, repositoryId, filePath, initialContent });
    });

    socket.on("collab:sync", update => {
      Y.applyUpdate(doc, Uint8Array.from(update), "remote");
    });

    socket.on("collab:ready", () => {
      setStatus("Connected");
      setCode(sharedText.toString());
    });

    socket.on("collab:update", update => {
      Y.applyUpdate(doc, Uint8Array.from(update), "remote");
    });

    socket.on("collab:presence", setUsers);
    socket.on("collab:error", setStatus);
    socket.on("disconnect", () => setStatus("Disconnected"));
    socket.on("connect_error", error => setStatus(error.message));

    return () => {
      socket.disconnect();
      doc.off("update", onUpdate);
      doc.destroy();
      docRef.current = null;
    };
  }, [token, projectId, filePath, initialContent]);


  async function saveToGitHub() {
    if (!repositoryId || !filePath || !docRef.current || saving) return;

    setSaving(true);
    setStatus("Committing to GitHub...");

    try {
      const response = await fetch(
        `${API}/api/repositories/${projectId}/${repositoryId}/commit`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            path: filePath,
            content: docRef.current.getText("code").toString(),
            message: commitMessage,
            branch: activeBranch
          })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "GitHub commit failed");

      setStatus("Committed successfully");
      loadCommits();
      window.alert(
        `GitHub commit successful!\\nBranch: ${data.branch}\\nFile: ${data.path}\\nCommit: ${data.commit?.slice(0, 8) || "Created"}`
      );
    } catch (error) {
      setStatus(`Commit failed: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }


  async function loadCommits() {
    if (!repositoryId) return;
    try {
      const data = await request(
        `/api/repositories/${projectId}/${repositoryId}/commits?branch=${encodeURIComponent(activeBranch)}`
      );
      setCommits(data.commits || []);
      setPrBase(defaultBranch);
      setPrHead(activeBranch);
    } catch (error) {
      setPrStatus(error.message);
    }
  }

  async function createFeatureBranch() {
    if (!repositoryId || !newBranch.trim() || creatingBranch) return;
    setCreatingBranch(true);
    setPrStatus("Creating feature branch...");
    try {
      const response = await fetch(
        `${API}/api/repositories/${projectId}/${repositoryId}/branches`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ branch: newBranch.trim() })
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Branch creation failed");

      setActiveBranch(data.branch);
      setPrHead(data.branch);
      setPrBase(defaultBranch);
      setPrStatus(`Created ${data.branch}. You can now edit and commit to it.`);
    } catch (error) {
      setPrStatus(`Branch creation failed: ${error.message}`);
    } finally {
      setCreatingBranch(false);
    }
  }

  async function createPullRequest() {
    if (!repositoryId || !prTitle.trim() || !prHead.trim() || !prBase.trim()) return;

    setPrStatus("Creating pull request...");
    try {
      const response = await fetch(
        `${API}/api/repositories/${projectId}/${repositoryId}/pull-requests`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: prTitle,
            body: prBody,
            head: prHead,
            base: prBase
          })
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Pull request failed");

      setPrStatus(`Pull request #${data.number} created successfully.`);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setPrStatus(`PR failed: ${error.message}`);
    }
  }

  function handleChange(event) {
    const doc = docRef.current;
    if (!doc) return;

    const text = doc.getText("code");
    const oldText = text.toString();
    const newText = event.target.value;

    let prefix = 0;
    while (prefix < oldText.length && prefix < newText.length &&
      oldText[prefix] === newText[prefix]) prefix++;

    let suffix = 0;
    while (suffix < oldText.length - prefix &&
      suffix < newText.length - prefix &&
      oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]) suffix++;

    const remove = oldText.length - prefix - suffix;
    const insert = newText.slice(prefix, newText.length - suffix);

    doc.transact(() => {
      if (remove) text.delete(prefix, remove);
      if (insert) text.insert(prefix, insert);
    }, "local");
  }

  if (!projectId) return <p>Select a project to start collaborating.</p>;

  return (
    <section className="collab-page">
      <div className="collab-header">
        <div>
          <h2>Real-Time Code Collaboration</h2>
          <p>File-level Yjs CRDT collaboration with Redis persistence.</p>
        </div>
        <div className="collab-status">
          <span>{status}</span>
          <span>{users} connected</span>
        </div>
      </div>

      <div className="collab-toolbar">
        <select value={repositoryId} onChange={e => setRepositoryId(e.target.value)}>
          <option value="">Select repository</option>
          {repositories.map(repo =>
            <option key={repo.id} value={repo.id}>{repo.fullName}</option>
          )}
        </select>

        <select value={filePath} onChange={e => setFilePath(e.target.value)} disabled={!files.length}>
          <option value="">Select file</option>
          {files.map(file =>
            <option key={file.path} value={file.path}>{file.path}</option>
          )}
        </select>
      </div>


      <div className="collab-commit-toolbar">
        <input
          value={newBranch}
          onChange={e => setNewBranch(e.target.value)}
          placeholder="feature/your-branch"
          maxLength={120}
          disabled={creatingBranch}
        />
        <button
          type="button"
          onClick={createFeatureBranch}
          disabled={!repositoryId || !newBranch.trim() || creatingBranch}
        >
          {creatingBranch ? "Creating..." : "Create Feature Branch"}
        </button>
        <select
          value={activeBranch}
          onChange={e => {
            setActiveBranch(e.target.value);
            setFilePath("");
            setInitialContent(null);
            setCode("");
          }}
          disabled={!repositoryId}
          aria-label="Active Git branch"
        >
          {activeBranch && <option value={activeBranch}>{activeBranch}</option>}
          {defaultBranch !== activeBranch && (
            <option value={defaultBranch}>{defaultBranch} (read only)</option>
          )}
        </select>
      </div>

      <div className="collab-commit-toolbar">
        <input
          value={commitMessage}
          onChange={e => setCommitMessage(e.target.value)}
          placeholder="Enter commit message"
          maxLength={200}
          disabled={!filePath || saving}
        />
        <button
          type="button"
          onClick={saveToGitHub}
          disabled={!filePath || status !== "Connected" || saving || !commitMessage.trim() || !activeBranch || activeBranch === defaultBranch}
        >
          {saving ? "Committing..." : "Commit to GitHub"}
        </button>
      </div>

      <div className="collab-editor-info">
        <span>Developer: {userName || "Developer"}</span>
        <span>{filePath || "No file selected"}</span>
      </div>

      {loading && <p>Loading repository files...</p>}
      {!loading && !repositories.length && <p>Connect a GitHub repository first.</p>}


      <section className="collab-github-panel">
        <h3>Pull Request</h3>
        <div className="collab-pr-grid">
          <input
            value={prTitle}
            onChange={e => setPrTitle(e.target.value)}
            placeholder="Pull request title"
          />
          <input
            value={prHead}
            onChange={e => setPrHead(e.target.value)}
            placeholder="Source branch (e.g. feature/my-changes)"
          />
          <input
            value={prBase}
            readOnly
            placeholder="Target branch"
          />
        </div>
        <textarea
          className="collab-pr-description"
          value={prBody}
          onChange={e => setPrBody(e.target.value)}
          placeholder="Describe your changes..."
        />
        <button
          type="button"
          onClick={createPullRequest}
          disabled={!repositoryId || !prTitle.trim() || !prHead.trim() || !prBase.trim()}
        >
          Create GitHub Pull Request
        </button>
        {prStatus && <p>{prStatus}</p>}

        <div className="collab-commits-heading">
          <h3>Recent GitHub Commits</h3>
          <button type="button" onClick={loadCommits}>Refresh</button>
        </div>
        {commits.length === 0 ? (
          <p>No commits loaded yet.</p>
        ) : (
          <div className="collab-commits-list">
            {commits.map(commit => (
              <div className="collab-commit-item" key={commit.sha}>
                <div>
                  <strong>{commit.message.split("\\n")[0]}</strong>
                  <small>{commit.author || "Developer"} · {new Date(commit.date).toLocaleString()}</small>
                </div>
                <a href={commit.url} target="_blank" rel="noreferrer">
                  {commit.sha.slice(0, 7)}
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      <textarea
        className="collab-code-editor"
        value={code}
        onChange={handleChange}
        placeholder="Select a repository file to start editing..."
        spellCheck={false}
        disabled={status !== "Connected" || !filePath}
      />
    </section>
  );
}
