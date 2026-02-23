import Fastify, { type FastifyInstance } from "fastify";
import { registerHealthRoute } from "./routes/health.js";

export function buildServer(): FastifyInstance {
  const app = Fastify();
  registerHealthRoute(app);
  return app;
}
