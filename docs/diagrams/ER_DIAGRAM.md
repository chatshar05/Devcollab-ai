# DevCollab AI — Database Entity Relationship Diagram

## 1. Overview

The DevCollab AI database uses PostgreSQL with Prisma ORM. The database consists of nine primary entities supporting authentication, project management, GitHub integration, URL analytics and RAG-based code search.

## 2. Entity Relationship Diagram

```mermaid
erDiagram

    USER {
        string id PK
        string name
        string email UK
        string passwordHash
        string githubId
        string githubUsername
        datetime createdAt
        datetime updatedAt
    }

    PROJECT {
        string id PK
        string name
        string description
        string ownerId FK
        datetime createdAt
        datetime updatedAt
    }

    PROJECT_MEMBER {
        string id PK
        string projectId FK
        string userId FK
        enum role
        datetime joinedAt
    }

    TASK {
        string id PK
        string title
        string description
        enum status
        enum priority
        string projectId FK
        string assigneeId FK
        string createdById FK
        datetime createdAt
        datetime updatedAt
    }

    REPOSITORY {
        string id PK
        string name
        string fullName UK
        string githubUrl
        string defaultBranch
        string projectId FK
        datetime createdAt
    }

    SHORT_URL {
        string id PK
        string code UK
        string originalUrl
        int clickCount
        string createdById FK
        string projectId FK
        datetime createdAt
    }

    URL_CLICK {
        string id PK
        string shortUrlId FK
        datetime clickedAt
        string referrer
    }

    CODE_DOCUMENT {
        string id PK
        string repositoryId FK
        string filePath
        string language
        string fileHash
        datetime indexedAt
        datetime updatedAt
    }

    CODE_CHUNK {
        string id PK
        string documentId FK
        int chunkIndex
        string content
        int startLine
        int endLine
        vector embedding
    }

    USER ||--o{ PROJECT : owns
    USER ||--o{ PROJECT_MEMBER : joins
    PROJECT ||--o{ PROJECT_MEMBER : contains

    PROJECT ||--o{ TASK : contains
    USER ||--o{ TASK : assigned_to
    USER ||--o{ TASK : creates

    PROJECT ||--o{ REPOSITORY : contains

    USER ||--o{ SHORT_URL : creates
    PROJECT o|--o{ SHORT_URL : contains
    SHORT_URL ||--o{ URL_CLICK : tracks

    REPOSITORY ||--o{ CODE_DOCUMENT : contains
    CODE_DOCUMENT ||--o{ CODE_CHUNK : contains
```

## 3. Entity Descriptions

| Entity | Description |
|---|---|
| User | Stores user accounts and authentication details |
| Project | Stores developer projects |
| ProjectMember | Manages project membership and roles |
| Task | Stores project tasks, assignments and status |
| Repository | Stores connected GitHub repositories |
| ShortUrl | Stores generated short URLs |
| UrlClick | Records short URL click analytics |
| CodeDocument | Stores indexed repository file metadata |
| CodeChunk | Stores code chunks and vector embeddings |

## 4. Relationships

1. User → Project: One user can own multiple projects.
2. User → ProjectMember: One user can join multiple projects.
3. Project → ProjectMember: One project can contain multiple members.
4. Project → Task: One project can contain multiple tasks.
5. User → Task: A user can be assigned multiple tasks or create multiple tasks.
6. Project → Repository: One project can contain multiple repositories.
7. User → ShortUrl: One user can create multiple short URLs.
8. Project → ShortUrl: A project can contain multiple short URLs.
9. ShortUrl → UrlClick: One short URL can have multiple click records.
10. Repository → CodeDocument: One repository can contain multiple indexed documents.
11. CodeDocument → CodeChunk: One document can contain multiple code chunks.

## 5. Database Technologies

- Database: PostgreSQL 16
- ORM: Prisma 6
- Vector Extension: pgvector
- Vector Dimension: 768
- Database Migrations: Prisma Migrate

## 6. Important Constraints

- User email is unique.
- Project membership has a unique projectId/userId combination.
- Repository fullName is unique.
- Short URL code is unique.
- CodeDocument has a unique repositoryId/filePath combination.
- CodeChunk has a unique documentId/chunkIndex combination.
- Foreign keys maintain relationships between entities.
- Vector embeddings are stored using PostgreSQL pgvector.
