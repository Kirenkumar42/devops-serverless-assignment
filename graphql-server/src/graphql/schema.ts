import { gql } from "graphql-tag";

export const typeDefs = gql`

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
`;
