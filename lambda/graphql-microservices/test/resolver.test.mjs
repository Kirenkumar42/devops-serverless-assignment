import { test } from "node:test";
import assert from "node:assert/strict";

import { createResolver } from "../src/resolver-core.mjs";

const sampleTask = {
    id: 1,
    title: "Learn Docker",
    status: "COMPLETED"
};

test("Lambda health resolver", async () => {
    process.env.FUNCTION_ACTION = "health";

    const handler = createResolver(async () => []);

    assert.equal(
        await handler({}),
        "GraphQL API is healthy"
    );
});

test("Lambda getTasks resolver", async () => {
    process.env.FUNCTION_ACTION = "getTasks";

    const handler = createResolver(async () => [sampleTask]);

    const result = await handler({});

    assert.equal(result[0].title, "Learn Docker");
});

test("Lambda getTask resolver", async () => {
    process.env.FUNCTION_ACTION = "getTask";

    const handler = createResolver(async () => [sampleTask]);

    const result = await handler({
        arguments: { id: "1" }
    });

    assert.equal(result.id, 1);
});

test("Lambda createTask resolver", async () => {
    process.env.FUNCTION_ACTION = "createTask";

    const handler = createResolver(async () => [sampleTask]);

    const result = await handler({
        arguments: { title: "Learn Docker" }
    });

    assert.equal(result.title, "Learn Docker");
});

test("Lambda updateTaskStatus resolver", async () => {
    process.env.FUNCTION_ACTION = "updateTaskStatus";

    const handler = createResolver(async () => [sampleTask]);

    const result = await handler({
        arguments: {
            id: "1",
            status: "COMPLETED"
        }
    });

    assert.equal(result.status, "COMPLETED");
});

test("Lambda unknown action returns an error", async () => {
    process.env.FUNCTION_ACTION = "unknown";

    const handler = createResolver(async () => []);

    await assert.rejects(
        handler({}),
        /Unknown resolver action/
    );
});
