# DevCollab AI — Low-Level Design (LLD)

## 1. Introduction

This document describes the internal architecture, modules, APIs, database entities and implementation workflows of DevCollab AI.

## 2. Backend Structure

The backend is implemented using Node.js and Express.

| Component | Responsibility |
|---|---|
| src/app.js | Express application and route registration |
| src/server.js | Server startup and Socket.IO configuration |
| src/controllers/ | Request handling and application logic |
| src/routes/ | API route definitions |
| src/services/ | AI, GitHub, indexing and supporting services |
| src/config/ | Database and Redis configuration |
| src/utils/ | Shared utility functions |
| prisma/ | Database schema and migrations |
| tests/ | Backend tests |

## 3. Authentication Module

The authentication module supports:
- User registration.
- User login.
- Current-user information.
- JWT-based session authentication.

### Login Workflow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant D as PostgreSQL

    U->>F: Submit login details
    F->>B: POST /api/auth/login
    B->>D: Find user by email
    D-->>B: User record
    B->>B: Verify password
    B->>B: Generate JWT
    B-->>F: Return token
    F-->>U: Authenticated session
```

## 4. Project and Team Modules

### Project Operations
- Create project.
- List projects.
- Retrieve project details.
- Update project.
- Delete project.

### Team Operations
- Add members to projects.
- Remove members from projects.
- Maintain project membership and roles.

### Task Operations
- Create tasks.
- List project tasks.
- Update task information.
- Delete tasks.
- Maintain task status and priority.

## 5. GitHub Integration

GitHub integration uses OAuth and GitHub APIs.

### OAuth Workflow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant G as GitHub

    U->>F: Connect GitHub
    F->>B: Request OAuth connection
    B->>G: Redirect to GitHub OAuth
    G-->>B: OAuth callback
    B->>G: Exchange authorization code
    G-->>B: Access token
    B->>B: Encrypt and store token
    B-->>F: Connection status
```

### Repository Operations

- Connect GitHub account.
- List accessible repositories.
- Add repository to a project.
- Retrieve repository files.
- Read repository file contents.
- Create feature branches.
- Commit changes to branches.
- Retrieve commit history.
- Create pull requests.

## 6. AI Code Assistant

The platform provides six AI operations.

| Operation | API Endpoint | Purpose |
|---|---|---|
| Code Review | POST /api/ai/review | Analyze code quality and issues |
| Test Generation | POST /api/ai/generate-tests | Generate test cases |
| Bug Fixing | POST /api/ai/fix-bugs | Identify and suggest fixes |
| Code Explanation | POST /api/ai/explain | Explain source code |
| Documentation | POST /api/ai/documentation | Generate documentation |
| Refactoring | POST /api/ai/refactor | Suggest improved code structure |

The backend sends source code and instructions to Google Gemini and returns the generated response.

## 7. RAG Codebase Question Answering

RAG enables developers to ask questions about their indexed GitHub repositories.

### Indexing Workflow

```mermaid
flowchart TD
    A[GitHub Repository] --> B[Fetch Repository Files]
    B --> C[Validate and Filter Files]
    C --> D[Split Files into Chunks]
    D --> E[Generate Embeddings]
    E --> F[Store Chunks and Vectors]
    F --> G[(PostgreSQL + pgvector)]
```

### Query Workflow

```mermaid
flowchart TD
    A[User Question] --> B[Generate Query Embedding]
    B --> C[Semantic Retrieval]
    C --> D[Retrieve Relevant Code Chunks]
    D --> E[Build Context]
    E --> F[Google Gemini]
    F --> G[Answer with File References]
```

Each indexed code chunk stores its content and source line information. Vector embeddings support semantic retrieval.

## 8. Real-Time Collaboration

### Technologies
- Socket.IO for real-time communication.
- Yjs for collaborative document synchronization.
- Redis for shared document-state persistence.

### Workflow

```mermaid
sequenceDiagram
    participant A as Developer A
    participant S as Socket.IO Server
    participant R as Redis
    participant B as Developer B

    A->>S: Join collaboration session
    S->>R: Load persisted document state
    S-->>A: Shared document state
    A->>S: Send Yjs document update
    S->>S: Apply and broadcast update
    S->>R: Persist updated state
    S-->>B: Broadcast document update
```

The collaboration server validates access before allowing users to join repository collaboration sessions.

## 9. URL Shortener

The URL shortener supports:

- Creating short URLs.
- Redirecting users through short codes.
- Tracking click counts.
- Storing click timestamps and referrer information.
- Retrieving URL analytics.

The short code maps to the original URL in PostgreSQL.

## 10. Database Design

### Main Database Models

| Model | Important Fields |
|---|---|
| User | id, name, email, passwordHash, githubId |
| Project | id, name, description, ownerId |
| ProjectMember | id, projectId, userId, role |
| Task | id, title, description, status, priority, projectId, assigneeId |
| Repository | id, name, fullName, githubUrl, defaultBranch, projectId |
| ShortUrl | id, code, originalUrl, clickCount, createdById |
| UrlClick | id, shortUrlId, clickedAt, referrer |
| CodeDocument | id, repositoryId, filePath, language, fileHash |
| CodeChunk | id, documentId, chunkIndex, content, startLine, endLine, embedding |

### Database Relationships

- One User can own multiple Projects.
- One Project can have multiple ProjectMembers.
- One User can belong to multiple Projects.
- One Project can contain multiple Tasks.
- One Project can contain multiple Repositories.
- One Repository can contain multiple CodeDocuments.
- One CodeDocument can contain multiple CodeChunks.
- One Project can contain multiple ShortUrls.
- One ShortUrl can have multiple UrlClicks.

## 11. Repository Security

Repository file operations use path validation and content filtering.

The security utility checks for:

- Path traversal attempts.
- Absolute and invalid paths.
- Sensitive configuration files.
- Private keys and likely credentials.
- Unsupported file types.
- Oversized repository files.

Repository file listing also applies file-count and file-size limits.

## 12. VS Code Extension

The VS Code extension provides AI assistance directly inside the editor.

### Capabilities

- Login to DevCollab AI.
- Store authentication tokens using VS Code SecretStorage.
- Review selected code.
- Find and fix bugs.
- Explain code.
- Generate tests.
- Generate documentation.
- Refactor code.
- Ask questions about the indexed codebase.

The extension communicates with the backend through HTTP APIs.

## 13. Error Handling

The backend handles:

- Invalid input.
- Authentication failures.
- Missing resources.
- GitHub API failures.
- AI service failures.
- Database errors.
- Repository file validation failures.

## 14. Deployment

Docker Compose runs the following services:

- Frontend.
- Backend.
- PostgreSQL.
- Redis.

The backend uses Prisma to communicate with PostgreSQL and connects to Redis for supporting application functionality.

## 15. Future Enhancements

- Advanced UI/UX improvements.
- Background job processing.
