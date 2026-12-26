import { test } from "node:test";
import assert from "node:assert/strict";

import { graphql } from "graphql";
import { makeExecutableSchema } from "@graphql-tools/schema";

import { typeDefs } from "../graphql/schema.js";
import {
    createResolvers,
    type DatabasePool,
    type TaskRow
} from "../resolvers/index.js";

function createTestEnvironment(rows: TaskRow[]) {
    const calls: Array<{
        sql: string;
        values?: unknown[];
    }> = [];

    const mockPool: DatabasePool = {
        async query(sql, values = []) {
            calls.push({ sql, values });

            if (sql.includes("INSERT")) {
                return { rows: [rows[0]] };
            }

            if (sql.includes("UPDATE")) {
                return { rows: [rows[0]] };
            }

            if (sql.includes("WHERE id")) {
                return {
                    rows: rows.filter(
                        row => String(row.id) === String(values[0])
                    )
                };
            }

            return { rows };
        }
    };

    const resolvers = createResolvers(mockPool);

    const schema = makeExecutableSchema({
        typeDefs,
        resolvers
    });

    return { schema, calls };
}

const sampleTask: TaskRow = {
    id: 1,
    title: "Learn Docker",
    status: "COMPLETED",
    created_at: new Date("2026-12-26T10:00:00Z")
};

test("GraphQL health query", async () => {
    const { schema } = createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: "{ health }"
    });

    assert.equal(
        result.data?.health,
        "GraphQL API is healthy"
    );
});

test("GraphQL tasks query", async () => {
    const { schema, calls } =
        createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: "{ tasks { id title status } }"
    });

    assert.equal(result.errors, undefined);
    assert.equal(
        (result.data?.tasks as TaskRow[])[0].title,
        "Learn Docker"
    );

    assert.equal(calls.length, 1);
});

test("GraphQL task lookup", async () => {
    const { schema, calls } =
        createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: 'query { task(id: "1") { id title } }'
    });

    assert.equal(result.errors, undefined);
    assert.equal(
        (result.data?.task as TaskRow).title,
        "Learn Docker"
    );

    assert.deepEqual(calls[0].values, ["1"]);
});

test("GraphQL task lookup returns null for missing task", async () => {
    const { schema } = createTestEnvironment([]);

    const result = await graphql({
        schema,
        source: 'query { task(id: "99") { id title } }'
    });

    assert.equal(result.errors, undefined);
    assert.equal(result.data?.task, null);
});

test("GraphQL createTask mutation", async () => {
    const { schema, calls } =
        createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: 'mutation { createTask(title: "Learn Docker") { id title } }'
    });

    assert.equal(result.errors, undefined);
    assert.equal(
        (result.data?.createTask as TaskRow).title,
        "Learn Docker"
    );

    assert.equal(calls.length, 1);
    assert.match(calls[0].sql, /INSERT INTO tasks/);
});

test("GraphQL updateTaskStatus mutation", async () => {
    const { schema, calls } =
        createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: `
            mutation {
                updateTaskStatus(id: "1", status: "COMPLETED") {
                    id
                    title
                }
            }
        `
    });

    assert.equal(result.errors, undefined);
    assert.equal(
        (result.data?.updateTaskStatus as TaskRow).title,
        "Learn Docker"
    );

    assert.match(calls[0].sql, /UPDATE tasks/);
});

test("Task createdAt returns ISO date", async () => {
    const { schema } = createTestEnvironment([sampleTask]);

    const result = await graphql({
        schema,
        source: "{ tasks { createdAt } }"
    });

    assert.equal(result.errors, undefined);

    assert.equal(
        (result.data?.tasks as Array<{ createdAt: string }>)[0]
            .createdAt,
        "2026-12-26T10:00:00.000Z"
    );
});
