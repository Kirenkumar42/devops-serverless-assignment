import { pool } from "../config/database.js";
import { PubSub } from "graphql-subscriptions";

const pubsub = new PubSub();

const TASK_CREATED = "TASK_CREATED";

export const resolvers = {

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
            subscribe: () => pubsub.asyncIterableIterator(TASK_CREATED)
        }
    },

    Task: {
        createdAt: (task: { created_at: Date }) =>
            task.created_at.toISOString()
    }
};
