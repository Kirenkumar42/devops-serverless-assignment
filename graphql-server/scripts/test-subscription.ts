import { createClient } from "graphql-ws";
import WebSocket from "ws";

const client = createClient({
    url: "ws://localhost:4000/graphql",
    webSocketImpl: WebSocket
});

console.log("Waiting for new task events...");

client.subscribe(
    {
        query: `
            subscription {
                taskCreated {
                    id
                    title
                    status
                    createdAt
                }
            }
        `
    },
    {
        next: (data) => {
            console.log("New task received:");
            console.log(JSON.stringify(data, null, 2));

            void client.dispose().then(() => process.exit(0));
        },

        error: (error) => {
            console.error("Subscription error:", error);
            void client.dispose().then(() => process.exit(1));
        },

        complete: () => {
            console.log("Subscription completed");
        }
    }
);
