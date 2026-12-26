
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  fetchAuthSession,
  getCurrentUser,
  signInWithRedirect,
  signOut,
} from "aws-amplify/auth";
import "./App.css";

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: string;
}

const API_URL = import.meta.env.VITE_GRAPHQL_URL;
const WS_URL = import.meta.env.VITE_GRAPHQL_WS_URL;

async function graphqlRequest(query: string, variables = {}) {
  const session = await fetchAuthSession();
  const accessToken = session.tokens?.accessToken?.toString();

  if (!accessToken) {
    throw new Error("Authentication token not found. Please log in again.");
  }

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`API request failed: HTTP ${response.status}`);
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(result.errors[0].message);
  }

  return result.data;
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [userEmail, setUserEmail] = useState("");

  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [wsConnected, setWsConnected] = useState(false);

  // Check Cognito login status.
  useEffect(() => {
    async function checkAuthentication() {
      try {
        const user = await getCurrentUser();

        setIsAuthenticated(true);
        setUserEmail(
          user.signInDetails?.loginId || user.username
        );
      } catch {
        setIsAuthenticated(false);
      } finally {
        setAuthLoading(false);
      }
    }

    void checkAuthentication();
  }, []);

  // Login with Amazon Cognito.
  async function handleLogin() {
    setError("");

    try {
      await signInWithRedirect();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start login"
      );
    }
  }

  // Logout from Amazon Cognito.
  async function handleLogout() {
    try {
      await signOut();
      setIsAuthenticated(false);
      setUserEmail("");
      setTasks([]);
      setSuccess("");
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to log out"
      );
    }
  }

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await graphqlRequest(`
        query {
          tasks {
            id
            title
            status
            createdAt
          }
        }
      `);

      setTasks(data.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load tasks");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load tasks after successful login.
  useEffect(() => {
    if (isAuthenticated) {
      void loadTasks();
    }
  }, [isAuthenticated, loadTasks]);

  // GraphQL WebSocket subscription.
  useEffect(() => {
    if (!isAuthenticated || !WS_URL) {
      return;
    }

    const socket = new WebSocket(WS_URL, "graphql-transport-ws");
    let subscriptionStarted = false;

socket.onopen = async () => {
  try {
    const session = await fetchAuthSession();
    const accessToken = session.tokens?.accessToken?.toString();

    if (!accessToken) {
      console.error("WebSocket authentication token not found");
      socket.close(4401, "Authentication required");
      return;
    }

    socket.send(
      JSON.stringify({
        type: "connection_init",
        payload: {
          authorization: `Bearer ${accessToken}`,
        },
      })
    );

    console.log("WebSocket authentication request sent");
  } catch (error) {
    console.error("Unable to authenticate WebSocket:", error);
    socket.close(4401, "Authentication failed");
  }
};
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.type === "connection_ack" && !subscriptionStarted) {
          subscriptionStarted = true;
          setWsConnected(true);

          socket.send(
            JSON.stringify({
              id: "1",
              type: "subscribe",
              payload: {
                query: `
                  subscription {
                    taskCreated {
                      id
                      title
                      status
                      createdAt
                    }
                  }
                `,
              },
            })
          );

          console.log("Task subscription started");
        }

        if (message.type === "next" && message.id === "1") {
          const newTask: Task = message.payload.data.taskCreated;

          setTasks((currentTasks) => [
            newTask,
            ...currentTasks.filter((task) => task.id !== newTask.id),
          ]);

          setSuccess(`New task received: ${newTask.title}`);
        }

        if (message.type === "ping") {
          socket.send(JSON.stringify({ type: "pong" }));
        }

        if (message.type === "error") {
          console.error("Subscription error:", message.payload);
        }
      } catch (err) {
        console.error("Unable to process WebSocket message:", err);
      }
    };

    socket.onerror = (event) => {
      console.error("GraphQL WebSocket error:", event);
      setWsConnected(false);
    };

    socket.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      if (socket.readyState === WebSocket.OPEN) {
        if (subscriptionStarted) {
          socket.send(
            JSON.stringify({
              id: "1",
              type: "complete",
            })
          );
        }
      }

      socket.close();
      setWsConnected(false);
    };
  }, [isAuthenticated]);

  // Create a task.
  async function createTask(e: FormEvent) {
    e.preventDefault();

    if (!title.trim()) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await graphqlRequest(
        `mutation CreateTask($title: String!) {
          createTask(title: $title) {
            id
            title
            status
            createdAt
          }
        }`,
        { title: title.trim() }
      );

      setTitle("");
      setSuccess("Task created successfully!");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create task");
    } finally {
      setSaving(false);
    }
  }

  // Update task status.
  async function updateStatus(id: string, status: string) {
    setError("");
    setSuccess("");

    try {
      await graphqlRequest(
        `mutation UpdateTask($id: ID!, $status: String!) {
          updateTaskStatus(id: $id, status: $status) {
            id
            title
            status
          }
        }`,
        { id, status }
      );

      setSuccess("Task status updated!");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update task");
    }
  }

  const completed = tasks.filter(
    (task) => task.status.toUpperCase() === "COMPLETED"
  ).length;

  const pending = tasks.length - completed;

  // Authentication loading screen.
  if (authLoading) {
    return (
      <main className="dashboard">
        <section className="panel">
          <h2>Checking authentication...</h2>
          <p>Please wait.</p>
        </section>
      </main>
    );
  }

  // Login screen.
  if (!isAuthenticated) {
    return (
      <main className="dashboard">
        <section className="panel">
          <h1>TaskFlow</h1>
          <h2>Welcome to Task Management</h2>
          <p>Sign in with your Amazon Cognito account to continue.</p>

          {error && <div className="message error">{error}</div>}

          <button onClick={() => void handleLogin()}>
            Login with Amazon Cognito
          </button>
        </section>
      </main>
    );
  }

  // Authenticated dashboard.
  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <h1>TaskFlow</h1>
          <p>AWS Serverless Task Management</p>
        </div>

        <div>
          <span className="connection">
            ● GraphQL API | WebSocket{" "}
            {wsConnected ? "Connected" : "Disconnected"}
          </span>
          <p>Logged in: {userEmail}</p>
          <button onClick={() => void handleLogout()}>
            Logout
          </button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <h2>Task Management Dashboard</h2>
          <p>Manage your tasks using your AWS GraphQL backend.</p>
        </div>

        <button className="refresh" onClick={() => void loadTasks()}>
          Refresh Tasks
        </button>
      </section>

      <section className="stats">
        <article className="stat-card">
          <span>Total Tasks</span>
          <strong>{tasks.length}</strong>
        </article>

        <article className="stat-card">
          <span>Pending Tasks</span>
          <strong>{pending}</strong>
        </article>

        <article className="stat-card">
          <span>Completed Tasks</span>
          <strong>{completed}</strong>
        </article>
      </section>

      <section className="panel">
        <h3>Create a New Task</h3>

        <form onSubmit={createTask} className="task-form">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter your task title..."
            maxLength={255}
          />

          <button disabled={saving || !title.trim()}>
            {saving ? "Adding..." : "Add Task"}
          </button>
        </form>
      </section>

      {error && <div className="message error">{error}</div>}
      {success && <div className="message success">{success}</div>}

      <section className="panel">
        <div className="list-heading">
          <h3>All Tasks</h3>
          <span>{tasks.length} records</span>
        </div>

        {loading ? (
          <p className="empty">Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <p className="empty">No tasks found. Create your first task!</p>
        ) : (
          <div className="task-list">
            {tasks.map((task) => (
              <article className="task-item" key={task.id}>
                <div className="task-info">
                  <strong>{task.title}</strong>

                  <small>
                    ID: {task.id} ·{" "}
                    {new Date(task.createdAt).toLocaleString()}
                  </small>
                </div>

                <div className="task-actions">
                  <span className={`status ${task.status.toLowerCase()}`}>
                    {task.status}
                  </span>

                  <select
                    aria-label={`Update status for ${task.title}`}
                    value={task.status}
                    onChange={(e) =>
                      void updateStatus(task.id, e.target.value)
                    }
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer>
        React + TypeScript · AWS ECS Fargate · GraphQL · PostgreSQL
      </footer>
    </main>
  );
}

export default App;
