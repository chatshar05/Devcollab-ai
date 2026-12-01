# DevCollab AI — High-Level Design (HLD)

## 1. Introduction

DevCollab AI is an AI-powered developer collaboration and code review platform. It integrates project management, GitHub repository management, AI-powered coding assistance, real-time collaborative editing, and codebase question answering.

## 2. Project Objectives

- Provide a centralized developer collaboration platform.
- Integrate GitHub repositories and development workflows.
- Offer AI-powered code assistance.
- Enable real-time collaborative code editing.
- Provide URL shortening and click analytics.
- Support containerized deployment using Docker.

## 3. System Architecture

```mermaid
flowchart TD
    U[Developers] --> W[React Frontend]
    U --> V[VS Code Extension]
    W --> B[Node.js Express Backend]
    V --> B
    B --> AUTH[Authentication and Project APIs]
    B --> GH[GitHub Integration]
    B --> AI[AI Services]
    B --> COL[Collaboration Service]
    B --> URL[URL Shortener]
    AI --> RAG[RAG Pipeline]
    AI --> GEM[Google Gemini API]
    RAG --> PG[(PostgreSQL + pgvector)]
    AUTH --> PG
    GH --> GAPI[GitHub API]
    COL --> SOCK[Socket.IO + Yjs]
    COL --> REDIS[(Redis)]
    URL --> PG
```

## 4. Architecture Layers

### 4.1 Presentation Layer
- React-based web application.
- VS Code extension.
- Dashboard and project management interfaces.
- Repository and AI assistant interfaces.

### 4.2 Application Layer
- Node.js and Express backend.
- Authentication and project management.
- Team and task management.
- GitHub integration.
- AI assistant APIs.
- Real-time collaboration.
- URL shortener and analytics.

### 4.3 Data Layer
- PostgreSQL for persistent application data.
- Prisma ORM for database operations.
- pgvector for storing code embeddings.
- Redis for collaborative document-state persistence.

### 4.4 External Services
- GitHub OAuth and APIs.
- Google Gemini API for AI operations and embeddings.

## 5. Major System Modules

| Module | Responsibility |
|---|---|
| Authentication | Registration, login and JWT authentication |
| Project Management | Project creation and management |
| Team Management | Project members and roles |
| Task Management | Task assignment, status and priority |
| GitHub Integration | Repositories, branches, commits and pull requests |
| AI Code Assistant | Six AI-powered coding operations |
| RAG Codebase Q&A | Semantic code retrieval and contextual answers |
| Real-Time Collaboration | Collaborative editing using Socket.IO and Yjs |
| URL Shortener | Short links and click analytics |
| VS Code Extension | AI assistance inside the editor |

## 6. AI Architecture

The platform provides six AI operations:

1. AI Code Review
2. AI Test Generation
3. AI Bug Fixing
4. AI Code Explanation
5. AI Documentation Generation
6. AI Code Refactoring

Google Gemini processes code-related requests and generates responses.

## 7. RAG Architecture

The codebase question-answering pipeline consists of:

1. Fetch repository files from GitHub.
2. Filter unsupported and unsafe files.
3. Split source code into chunks.
4. Generate embeddings using Gemini.
5. Store chunks and vectors in PostgreSQL with pgvector.
6. Generate an embedding for the user's question.
7. Retrieve relevant code chunks using semantic similarity.
8. Send retrieved context to Gemini.
9. Return answers with relevant file and line references.

## 8. Real-Time Collaboration Architecture

- Socket.IO manages real-time communication.
- Yjs provides conflict-free collaborative document synchronization.
- Redis persists shared document state.
- The backend validates collaboration access.

## 9. Database Overview

The main database entities are:

- User
- Project
- ProjectMember
- Task
- Repository
- ShortUrl
- UrlClick
- CodeDocument
- CodeChunk

## 10. Deployment Architecture

Docker Compose manages the following containers:

- Frontend container.
- Backend container.
- PostgreSQL container.
- Redis container.

The frontend communicates with the backend through HTTP APIs. The backend communicates with PostgreSQL and Redis.

## 11. Security Architecture

- JWT-based authentication.
- Password hashing.
- Encrypted GitHub access tokens.
- Repository path validation.
- Sensitive
