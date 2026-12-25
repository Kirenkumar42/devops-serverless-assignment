export const handler = async (event) => {
    try {
        const body = typeof event.body === "string"
            ? JSON.parse(event.body)
            : event.body;

        if (!body?.query) {
            return {
                statusCode: 400,
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ error: "GraphQL query is required" })
            };
        }

        const response = await fetch(process.env.GRAPHQL_URL, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body)
        });

        const result = await response.text();

        return {
            statusCode: response.status,
            headers: {
                "content-type": "application/json",
                "access-control-allow-origin": "*",
                "access-control-allow-headers": "content-type",
                "access-control-allow-methods": "POST,OPTIONS"
            },
            body: result
        };
    } catch (error) {
        console.error("GraphQL proxy error:", error);

        return {
            statusCode: 502,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ error: "GraphQL backend unavailable" })
        };
    }
};
