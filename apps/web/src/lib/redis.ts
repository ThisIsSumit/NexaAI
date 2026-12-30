import { Redis } from "@upstash/redis";

// Upstash over HTTP, for simple commands. BullMQ, pub/sub and the rate limits need the TCP
// connection from getRedis() in ./services.
export const redis = Redis.fromEnv();
