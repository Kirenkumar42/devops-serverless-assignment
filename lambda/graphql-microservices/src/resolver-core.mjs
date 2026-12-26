export function createResolver(query) {
    return async (event) => {
        const args = event.arguments || {};

        try {
            switch (process.env.FUNCTION_ACTION) {
                case "health":
                    return "GraphQL API is healthy";

                case "getTasks":
                    if (args.action === "getTask") {
                        const rows = await query(
                            "SELECT * FROM tasks WHERE id = $1",
                            [args.id]
                        );
                        return rows[0] || null;
                    }

                    return await query(
                        "SELECT * FROM tasks ORDER BY id DESC"
                    );

                case "getTask": {
                    const rows = await query(
                        "SELECT * FROM tasks WHERE id = $1",
                        [args.id]
                    );
                    return rows[0] || null;
                }

                case "createTask":
                    return (await query(
                        `INSERT INTO tasks (title)
                         VALUES ($1) RETURNING *`,
                        [args.title]
                    ))[0];

                case "updateTaskStatus":
                    return (await query(
                        `UPDATE tasks
                         SET status = $1
                         WHERE id = $2
                         RETURNING *`,
                        [args.status, args.id]
                    ))[0] || null;

                default:
                    throw new Error("Unknown resolver action");
            }
        } catch (error) {
            console.error("Resolver error:", error);
            throw error;
        }
    };
}
