import { query } from "./db.mjs";
import { createResolver } from "./resolver-core.mjs";

export const handler = createResolver(query);
