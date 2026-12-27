## How to Run the Project Locally

### 1. Prerequisites

Make sure the following tools are installed:

- Node.js 22.x
- npm
- Docker
- Git
- AWS CLI (if testing AWS services)

### 2. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd devops-assignment
```

### 3. Start the PostgreSQL Database

Start the PostgreSQL Docker container:

```bash
docker start devops-postgres
```

Verify the container is running:

```bash
docker ps
```

### 4. Run the GraphQL Backend

Open a terminal:

```bash
cd graphql-server
npm install
```

Configure the required environment variables before starting the backend.

Run the backend using the development script defined in `package.json`:

```bash
npm run dev
```

### 5. Run the React Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend development server will display its local URL in the terminal (usually `http://localhost:5173` for Vite).

### 6. Verify the Application

- Open the frontend URL in your browser.
- Sign in using the configured Cognito authentication.
- Verify GraphQL API connectivity.
- Test task listing, task creation, and task updates.

### 7. Stop the Services

Stop the frontend and backend using `Ctrl + C`.

Stop the PostgreSQL container when it is no longer needed:

```bash
docker stop devops-postgres
```

**Note:** Configure the required environment variables and database connection settings before running the application. Do not commit `.env` files, passwords, AWS access keys, or other secrets to GitHub.
