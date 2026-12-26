import { buildSchema, graphql } from "graphql";
import {
  LambdaClient,
  InvokeCommand
} from "@aws-sdk/client-lambda";

const client = new LambdaClient({ region: process.env.AWS_REGION });

const schema = buildSchema(`
  type Task {
    id: ID!
    title: String!
    status: String!
    createdAt: String!
  }

  type Query {
    health: String!
    tasks: [Task!]!
    task(id: ID!): Task
  }

  type Mutation {
    createTask(title: String!): Task!
    updateTaskStatus(id: ID!, status: String!): Task
  }

  type Subscription {
    taskCreated: Task!
  }
`);

async function invoke(functionName, args = {}) {
  const result = await client.send(new InvokeCommand({
    FunctionName: functionName,
    InvocationType: "RequestResponse",
    Payload: Buffer.from(JSON.stringify({
      arguments: args
    }))
  }));

  const response = JSON.parse(
    Buffer.from(result.Payload || []).toString("utf8")
  );

  if (result.FunctionError) {
    throw new Error(response.errorMessage || "Resolver Lambda failed");
  }

  return response;
}

const rootValue = {
  health: () => invoke(process.env.HEALTH_FUNCTION),
  tasks: () => invoke(process.env.GET_TASKS_FUNCTION),
  task: (args) => invoke(process.env.GET_TASKS_FUNCTION, {
    ...args,
    action: "getTask"
  }),
  createTask: (args) => invoke(process.env.CREATE_TASK_FUNCTION, args),
  updateTaskStatus: (args) => invoke(process.env.UPDATE_TASK_FUNCTION, args)
};

export const handler = async (event) => {
  try {
    const method = event.requestContext?.http?.method;

    if (method === "OPTIONS") {
      return {
        statusCode: 200,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "content-type",
          "access-control-allow-methods": "POST,OPTIONS"
        },
        body: ""
      };
    }

    const body = typeof event.body === "string"
      ? JSON.parse(event.isBase64Encoded
          ? Buffer.from(event.body, "base64").toString("utf8")
          : event.body)
      : event.body || event;

    if (!body.query) {
      return {
        statusCode: 400,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ error: "GraphQL query is required" })
      };
    }

    const result = await graphql({
      schema,
      source: body.query,
      rootValue,
      variableValues: body.variables,
      operationName: body.operationName
    });

    return {
      statusCode: 200,
      headers: {
        "content-type": "application/json",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "content-type",
        "access-control-allow-methods": "POST,OPTIONS"
      },
      body: JSON.stringify(result)
    };
  } catch (error) {
    console.error("Router error:", error);

    return {
      statusCode: 500,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ error: "GraphQL router failed" })
    };
  }
};
