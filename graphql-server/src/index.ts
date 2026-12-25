
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer } from "http";

import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { WebSocketServer } from "ws";
import { useServer } from "graphql-ws/use/ws";
import { makeExecutableSchema } from "@graphql-tools/schema";

import { typeDefs } from "./graphql/schema.js";
import { resolvers } from "./resolvers/index.js";
import { pool } from "./config/database.js";

dotenv.config();

async function startServer() {
    const app = express();
    const httpServer = createServer(app);

    const schema = makeExecutableSchema({
        typeDefs,
        resolvers
    });

    const apolloServer = new ApolloServer({
        schema
    });

    await apolloServer.start();

    // GraphQL API
    app.use(
        "/graphql",
        cors(),
        express.json(),
        expressMiddleware(apolloServer)
    );

    // Application health check (no database dependency)
    app.get("/health", (_req, res) => {
        res.status(200).json({
            status: "healthy",
            service: "graphql-server"
        });
    });

    // Database readiness check
    app.get("/ready", async (_req, res) => {
        try {
            await pool.query("SELECT 1");

            res.status(200).json({
                status: "ready",
                database: "connected"
            });
        } catch (error) {
            console.error("Database readiness check failed:", error);

            res.status(503).json({
                status: "not ready",
                database: "disconnected"
            });
        }
    });

    // WebSocket subscriptions
    const wsServer = new WebSocketServer({
        server: httpServer,
        path: "/graphql"
    });

    const serverCleanup = useServer(
        { schema },
        wsServer
    );

    const port = Number(process.env.PORT || 4000);

    // Listen on all network interfaces
    httpServer.listen(port, "0.0.0.0", () => {
        console.log(`GraphQL server running on port ${port}`);
        console.log(`Health endpoint: /health`);
        console.log(`Readiness endpoint: /ready`);
        console.log(`WebSocket subscriptions: /graphql`);
    });

    // Graceful shutdown
    let shuttingDown = false;

    const shutdown = async () => {
        if (shuttingDown) return;
        shuttingDown = true;

        console.log("Shutting down server...");

        await serverCleanup.dispose();
        wsServer.close();
        await apolloServer.stop();

        await new Promise<void>((resolve) => {
            httpServer.close(() => resolve());
        });

        await pool.end();

        process.exit(0);
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
