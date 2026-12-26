import { CognitoJwtVerifier } from "aws-jwt-verify";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer } from "http";

import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { WebSocketServer } from "ws";
import { useServer } from "graphql-ws/use/ws";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { RedisPubSub } from "graphql-redis-subscriptions";
import { Redis } from "ioredis";
import { typeDefs } from "./graphql/schema.js";
import { createResolvers, type DatabasePool } from "./resolvers/index.js";
import { pool } from "./config/database.js";

dotenv.config();

async function startServer() {
    const redisHost = process.env.REDIS_HOST;
    const redisPassword = process.env.REDIS_PASSWORD;
    const redisUsername = process.env.REDIS_USERNAME;

    if (!redisHost || !redisPassword || !redisUsername) {
        throw new Error("Redis environment variables are missing");
    }

    const redisOptions = {
        host: redisHost,
        port: Number(process.env.REDIS_PORT || 6379),
        username: redisUsername,
        password: redisPassword,
        tls: process.env.REDIS_TLS === "true" ? {} : undefined,
        lazyConnect: true,
        maxRetriesPerRequest: null,
        retryStrategy: (times: number) =>
            Math.min(times * 500, 5000)
    };

    const publisher = new Redis(redisOptions);
    const subscriber = new Redis(redisOptions);

    publisher.on("error", (error: Error) => {
        console.error("Redis publisher error:", error.message);
    });

    subscriber.on("error", (error: Error) => {
        console.error("Redis subscriber error:", error.message);
    });

    console.log("Connecting to Valkey...");

    await Promise.all([
        publisher.connect(),
        subscriber.connect()
    ]);

    console.log("Valkey publisher and subscriber connected");

    const pubsub = new RedisPubSub({
        publisher: publisher as never,
        subscriber: subscriber as never
    });

    const app = express();
    const httpServer = createServer(app);

    const resolvers = createResolvers(
        pool as unknown as DatabasePool,
        pubsub as unknown as Parameters<typeof createResolvers>[1]
    );

    const schema = makeExecutableSchema({
        typeDefs,
        resolvers
    });

    const apolloServer = new ApolloServer({ schema });

    await apolloServer.start();

    app.use(
        "/graphql",
        cors(),
        express.json(),
        expressMiddleware(apolloServer)
    );

    app.get("/health", (_req, res) => {
        res.status(200).json({
            status: "healthy",
            service: "graphql-server"
        });
    });

    app.get("/ready", async (_req, res) => {
        try {
            await pool.query("SELECT 1");

            if (publisher.status !== "ready" ||
                subscriber.status !== "ready") {
                throw new Error("Valkey is not ready");
            }

            res.status(200).json({
                status: "ready",
                database: "connected",
                redis: "connected"
            });
        } catch (error) {
            console.error("Readiness check failed:", error);

            res.status(503).json({
                status: "not ready",
                database: "or redis disconnected"
            });
        }
    });

    const wsServer = new WebSocketServer({
        server: httpServer,
        path: "/graphql"
    });

const cognitoVerifier = CognitoJwtVerifier.create({
    userPoolId: process.env.COGNITO_USER_POOL_ID || "ap-south-1_lfVkugMrN",
    tokenUse: "access",
    clientId: process.env.COGNITO_CLIENT_ID || "6ji0fu1eubruia8drc5or27s6i"
});

const serverCleanup = useServer(
    {
        schema,
        onConnect: async (ctx) => {
            const authorization = ctx.connectionParams?.authorization;

            if (typeof authorization !== "string") {
                console.warn("WebSocket rejected: missing authentication");
                throw new Error("Unauthorized");
            }

            const token = authorization.replace(/^Bearer\s+/i, "");

            try {
                await cognitoVerifier.verify(token);
                console.log("WebSocket authenticated with Cognito");
                return true;
            } catch (error) {
                console.warn("WebSocket rejected: invalid Cognito token");
                throw new Error("Unauthorized");
            }
        }
    },
    wsServer
);
    const port = Number(process.env.PORT || 4000);

    httpServer.listen(port, "0.0.0.0", () => {
        console.log(`GraphQL server running on port ${port}`);
        console.log("Health endpoint: /health");
        console.log("Readiness endpoint: /ready");
        console.log("WebSocket subscriptions: /graphql");
    });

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

        await Promise.all([
            publisher.quit(),
            subscriber.quit()
        ]);

        await pool.end();

        console.log("Server shutdown completed");
        process.exit(0);
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
