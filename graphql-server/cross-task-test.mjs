import { createClient } from "graphql-ws";
import WebSocket from "ws";

const ALB = "devops-graphql-alb-811447496.ap-south-1.elb.amazonaws.com";

let connectedResolve;
let connectedReject;

const connected = new Promise((resolve, reject) => {
  connectedResolve = resolve;
  connectedReject = reject;
});

const client = createClient({
  url: `ws://${ALB}/graphql`,
  webSocketImpl: WebSocket,
  connectionAckWaitTimeout: 10000,
  on: {
    connected: () => {
      console.log("WebSocket subscription connected");
      connectedResolve();
    },
    error: (error) => {
      console.error("WebSocket error:", error);
      connectedReject(error);
    }
  }
});

let eventResolve;

const eventReceived = new Promise((resolve) => {
  eventResolve = resolve;
});

const dispose = client.subscribe(
  {
    query: `subscription {
      taskCreated {
        id
        title
        status
      }
    }`
  },
  {
    next: (data) => {
      console.log("SUBSCRIPTION EVENT RECEIVED:");
      console.log(JSON.stringify(data, null, 2));
      eventResolve(data);
    },
    error: (error) => {
      console.error("Subscription error:", error);
    },
    complete: () => console.log("Subscription completed")
  }
);

try {
  await connected;
  await new Promise(resolve => setTimeout(resolve, 2000));

  const title = `Cross-task-test-${Date.now()}`;

  console.log("Sending mutation:", title);

  const response = await fetch(`http://${ALB}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `mutation($title: String!) {
        createTask(title: $title) {
          id
          title
          status
        }
      }`,
      variables: { title }
    })
  });

  console.log("MUTATION RESPONSE:");
  console.log(JSON.stringify(await response.json(), null, 2));

  const result = await Promise.race([
    eventReceived,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Subscription event timed out")), 10000)
    )
  ]);

  console.log("TEST RESULT: Subscription event received.");
} catch (error) {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
} finally {
  dispose();
  await client.dispose();
}
