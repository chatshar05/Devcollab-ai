# DevCollab AI 🚀
### AI-Powered Developer Collaboration & Code Review Platform

DevCollab AI is a full-stack developer collaboration platform that combines project management, GitHub integration, real-time collaborative coding and AI-powered development tools into one workspace.

It helps developers collaborate on code, manage projects, review repositories and understand entire codebases using Retrieval-Augmented Generation (RAG).

---

## ✨ Key Features

### 1. Project & Team Management
- Create and manage development projects.
- Add and remove project members.
- Assign tasks and track their progress.
- Manage task priorities and statuses.

### 2. GitHub Integration
- Secure GitHub OAuth authentication.
- Connect GitHub repositories.
- Browse repository files and source code.
- Create feature branches.
- Commit code changes directly to GitHub.
- View commit history.
- Create pull requests.

### 3. AI-Powered Development Tools

Powered by Google Gemini:

| Feature | Description |
|---|---|
| AI Code Review | Analyze code and identify potential issues |
| AI Test Generator | Generate test cases for source code |
| AI Bug Fixer | Identify bugs and suggest fixes |
| Code Explanation | Explain complex code |
| Documentation Generator | Generate code documentation |
| AI Code Refactoring | Improve code structure and readability |
| RAG Codebase Q&A | Ask questions about an entire indexed repository |

### 4. Retrieval-Augmented Generation (RAG)
- Ingest source files from connected GitHub repositories.
- Filter and split code into meaningful chunks.
- Generate vector embeddings using Gemini.
- Store embeddings using PostgreSQL pgvector.
- Retrieve relevant code using semantic similarity search.
- Generate context-aware answers with file and line references.

### 5. Real-Time Collaboration
- Multiple developers can collaborate on shared code.
- Real-time synchronization using Socket.IO and Yjs.
- CRDT-based collaborative editing.
- Shared document persistence using Redis.

### 6. URL Shortener & Analytics
- Generate short URLs.
- Redirect users to original URLs.
- Track clicks and referral information.
- View URL analytics.

### 7. VS Code Extension
- Connect the extension to the DevCollab AI backend.
- Authenticate securely.
- Access AI development tools directly from VS Code.
- Ask questions about indexed codebases.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Node.js Express Backend]
    C[VS Code Extension] --> B

    B --> D[PostgreSQL]
    B --> E[Redis]
    B --> F[GitHub API]
    B --> G[Google Gemini API]

    B --> H[Socket.IO]
    H --> I[Yjs CRDT]

    B --> J[RAG Pipeline]
    J --> K[Code Chunking]
    K --> L[Gemini Embeddings]
    L --> M[PostgreSQL pgvector]
    M --> N[Semantic Retrieval]
    N --> G
```

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL 16 |
| ORM | Prisma |
| Vector Database | PostgreSQL pgvector |
| Caching & Persistence | Redis |
| AI | Google Gemini API |
| Embeddings | Gemini Embedding Models |
| Real-Time Communication | Socket.IO |
| Collaborative Editing | Yjs CRDT |
| Version Control | GitHub API, GitHub OAuth |
| Containerization | Docker, Docker Compose |
| IDE Integration | VS Code Extension, TypeScript |

---

## 📂 Project Structure

```text
devcollab-ai/
│
├── backend/
│   ├── prisma/
│   │   └── migrations/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── config/
│   │   └── utils/
│   ├── tests/
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   └── Dockerfile
│
├── vscode-extension/
│
├── docs/
│   ├── HLD.md
│   ├── LLD.md
│   ├── API.md
│   └── diagrams/
│       └── ER_DIAGRAM.md
│
├── docker-compose.yml
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites

- Node.js 20+
- Docker Desktop
- Git
- GitHub account
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd devcollab-ai
```

### 2. Configure Environment Variables

Configure the environment files required by the backend and frontend.

The backend configuration includes:

- Database connection URL
- Redis connection URL
- JWT secret
- GitHub OAuth client ID and secret
- Token encryption key
- Google Gemini API key
- Frontend application URL

Never commit actual credentials or secret keys.

### 3. Start the Application

```bash
docker compose up -d --build
```

### 4. Verify Containers

```bash
docker compose ps
```

### 5. Check Backend Health

```bash
curl http://localhost:5001/api/health
```

### 6. Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5001 |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |

---

## 📚 Documentation

Detailed technical documentation is available in the `docs/` directory.

- [High-Level Design](docs/HLD.md)
- [Low-Level Design](docs/LLD.md)
- [API Documentation](docs/API.md)
- [Database ER Diagram](docs/diagrams/ER_DIAGRAM.md)

---

## 🔐 Security

- JWT-based authentication.
- GitHub OAuth integration.
- Encrypted GitHub access tokens.
- Repository membership and access validation.
- Repository path traversal protection.
- Sensitive file filtering.
- Secret detection before repository operations.
- Environment-based configuration.

---

## 🐳 Docker Deployment

The application uses Docker Compose to run its services.

```bash
docker compose up -d --build
```

View logs:

```bash
docker compose logs -f
```

Stop services:

```bash
docker compose down
```

---

## 🚀 Future Work

- UI/UX improvements.
- Production cloud deployment.
- Advanced monitoring and observability.
- Horizontal scaling of real-time collaboration.
- Additional AI-powered developer workflows.

---

## 👨‍💻 Author

**Chaitanya Sharma**

B.Tech Computer Science Engineering
Bennett University

GitHub: [chatshar05](https://github.com/chatshar05)

---

## 📄 License

This project is developed for academic and educational purposes.
