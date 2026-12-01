# DevCollab AI — API Documentation

## 1. Overview

DevCollab AI provides REST APIs for authentication, project management, team collaboration, task management, GitHub integration, AI-powered code assistance, repository management and URL shortening.

**Base URL:** `http://localhost:5001`

**API Prefix:** `/api`

**Content-Type:** `application/json`

**Authentication:** JWT Bearer Token

---

## 2. Authentication

Protected endpoints require:

```http
Authorization: Bearer <JWT_TOKEN>
```

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve authenticated user details |

---

## 3. Project Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/projects` | Create a project |
| GET | `/api/projects` | Retrieve user's projects |
| GET | `/api/projects/:id` | Retrieve project details |
| PUT | `/api/projects/:id` | Update project details |
| DELETE | `/api/projects/:id` | Delete a project |

---

## 4. Team Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/teams/:projectId/members` | Add a project member |
| DELETE | `/api/teams/:projectId/members/:userId` | Remove a project member |

---

## 5. Task Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/tasks` | Create a task |
| GET | `/api/tasks/:projectId` | Retrieve project tasks |
| PUT | `/api/tasks/:taskId` | Update a task |
| DELETE | `/api/tasks/:taskId` | Delete a task |

Task attributes include title, description, status, priority and assignee.

Supported task statuses:
- TODO
- IN_PROGRESS
- REVIEW
- DONE

Supported priorities:
- LOW
- MEDIUM
- HIGH

---

## 6. GitHub Integration

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/github/connect` | Initiate GitHub OAuth |
| GET | `/api/github/callback` | Handle OAuth callback |
| GET | `/api/github/status` | Check GitHub connection |
| GET | `/api/github/repositories` | Retrieve GitHub repositories |
| DELETE | `/api/github/disconnect` | Disconnect GitHub account |

---

## 7. Repository Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/repositories/:projectId` | Connect a GitHub repository |
| GET | `/api/repositories/:projectId` | List project repositories |
| GET | `/api/repositories/:projectId/:repositoryId/files` | Retrieve repository files |
| GET | `/api/repositories/:projectId/:repositoryId/file` | Retrieve file content |
| POST | `/api/repositories/:projectId/:repositoryId/commit` | Commit file changes |
| POST | `/api/repositories/:projectId/:repositoryId/branches` | Create a feature branch |
| GET | `/api/repositories/:projectId/:repositoryId/commits` | Retrieve commit history |
| POST | `/api/repositories/:projectId/:repositoryId/pull-requests` | Create a pull request |

Repository indexing also supports the RAG-based codebase question-answering workflow.

---

## 8. AI-Powered Features

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/ai/review` | AI-powered code review |
| POST | `/api/ai/generate-tests` | Generate test cases |
| POST | `/api/ai/fix-bugs` | Identify and fix code bugs |
| POST | `/api/ai/explain` | Explain source code |
| POST | `/api/ai/documentation` | Generate code documentation |
| POST | `/api/ai/refactor` | Refactor source code |
| POST | `/api/ai/ask-codebase` | Ask questions about the indexed codebase |

The AI services use Google's Gemini models.

The codebase Q&A feature uses:
- Repository ingestion
- Code chunking
- Gemini embeddings
- PostgreSQL with pgvector
- Semantic similarity search
- Context-aware answer generation

---

## 9. URL Shortener

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/urls` | Create a short URL |
| GET | `/api/urls/:code/analytics` | Retrieve URL analytics |
| GET | `/api/urls/:code` | Retrieve short URL information |

**Redirect route:**

`GET /s/:code`

The URL shortener tracks clicks and associated analytics.

---

## 10. Health Monitoring

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check backend health |
| GET | `/api/db-health` | Check database connectivity |

---

## 11. Example API Request

### User Login

**Request**

```http
POST /api/auth/login
Content-Type: application/json
```

**Body**

```json
{
  "email": "user@example.com",
  "password": "your-password"
}
```

**Response structure**

```json
{
  "success": true,
  "token": "<JWT_TOKEN>",
  "user": {
    "id": "<USER_ID>",
    "name": "Developer",
    "email": "user@example.com"
  }
}
```

### AI Code Review

**Request**

```http
POST /api/ai/review
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

The request body contains the source code and required review context.

### Health Check

**Request**

```http
GET /api/health
```

**Example Response**

```json
{
  "success": true,
  "status": "Server is healthy"
}
```

---

## 12. Error Handling

The API uses standard HTTP status codes.

| Status Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Access forbidden |
| 404 | Resource not found |
| 500 | Internal server error |

---

## 13. API Testing

The APIs can be tested using:

- Swagger/OpenAPI documentation where configured
- Postman
- cURL
- Frontend application
- Automated backend tests

**Local API Documentation:** `http://localhost:5001/api-docs` only if an API documentation route is configured.
