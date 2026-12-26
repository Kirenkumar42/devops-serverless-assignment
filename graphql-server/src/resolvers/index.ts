
import { PubSub } from "graphql-subscriptions";

export interface TaskRow {
    id: number;
    title: string;
    status: string;
    created_at: Date | string;
}

export interface DatabasePool {
    query(
        sql: string,
        values?: unknown[]
    ): Promise<{ rows: TaskRow[] }>;
}

interface PubSubEngine {
    publish(trigger: string, payload: unknown): Promise<void>;
    asyncIterableIterator<T>(triggers: string): AsyncIterableIterator<T>;
}

export function createResolvers(
    pool: DatabasePool,
    pubsub: PubSubEngine = new PubSub() as unknown as PubSubEngine
) {
    const TASK_CREATED = "TASK_CREATED";

    return {
        Query: {
            health: () => "GraphQL API is healthy",

            tasks: async () => {
                const result = await pool.query(
                    "SELECT * FROM tasks ORDER BY id DESC"
                );

                return result.rows;
            },

            task: async (_: unknown, { id }: { id: string }) => {
                const result = await pool.query(
                    "SELECT * FROM tasks WHERE id = $1",
                    [id]
                );

                return result.rows[0] || null;
            }
        },

        Mutation: {
            createTask: async (
                _: unknown,
                { title }: { title: string }
            ) => {
                const result = await pool.query(
                    `INSERT INTO tasks (title)
                     VALUES ($1)
                     RETURNING *`,
                    [title]
                );

                const task = result.rows[0];

       console.log(
    `[CROSS-TASK TEST] Mutation handled by ECS task: ${process.env.HOSTNAME}`
);

         await pubsub.publish(TASK_CREATED, {
                    taskCreated: task
                });

                return task;
            },

            updateTaskStatus: async (
                _: unknown,
                { id, status }: { id: string; status: string }
            ) => {
                const result = await pool.query(
                    `UPDATE tasks
                     SET status = $1
                     WHERE id = $2
                     RETURNING *`,
                    [status, id]
                );

                return result.rows[0] || null;
            }
        },

Subscription: {
    taskCreated: {
        subscribe: () => {
            console.log(
                `[CROSS-TASK TEST] Subscription handled by ECS task: ${process.env.HOSTNAME}`
            );

            return pubsub.asyncIterableIterator(TASK_CREATED);
        }
    }
},
        Task: {
            createdAt: (task: TaskRow) =>
                new Date(task.created_at).toISOString()
        }
    };
}
