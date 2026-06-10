import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  baseEnvSchema,
  kafkaEnvSchema,
  loadEnv,
  postgresEnvSchema,
} from "./index.js";

describe("loadEnv / baseEnvSchema", () => {
  it("parses a valid environment and applies defaults", () => {
    const env = loadEnv(baseEnvSchema, {
      SERVICE_NAME: "iag-test",
    } as NodeJS.ProcessEnv);

    assert.equal(env.SERVICE_NAME, "iag-test");
    assert.equal(env.NODE_ENV, "development");
    assert.equal(env.LOG_LEVEL, "info");
    assert.equal(env.PORT, 3000);
  });

  it("coerces PORT from a string to a number", () => {
    const env = loadEnv(baseEnvSchema, {
      SERVICE_NAME: "iag-test",
      PORT: "8080",
    } as NodeJS.ProcessEnv);

    assert.equal(env.PORT, 8080);
    assert.equal(typeof env.PORT, "number");
  });

  it("throws when a required field is missing", () => {
    assert.throws(
      () => loadEnv(baseEnvSchema, {} as NodeJS.ProcessEnv),
      /Invalid environment configuration/,
    );
  });

  it("throws and names the offending field for an invalid enum", () => {
    assert.throws(
      () =>
        loadEnv(baseEnvSchema, {
          SERVICE_NAME: "iag-test",
          NODE_ENV: "staging",
        } as NodeJS.ProcessEnv),
      /NODE_ENV/,
    );
  });

  it("throws for a non-positive PORT", () => {
    assert.throws(
      () =>
        loadEnv(baseEnvSchema, {
          SERVICE_NAME: "iag-test",
          PORT: "-1",
        } as NodeJS.ProcessEnv),
      /PORT/,
    );
  });
});

describe("kafkaEnvSchema", () => {
  it("defaults KAFKA_BROKERS and leaves KAFKA_CLIENT_ID optional", () => {
    const env = loadEnv(kafkaEnvSchema, {
      SERVICE_NAME: "iag-test",
    } as NodeJS.ProcessEnv);

    assert.equal(env.KAFKA_BROKERS, "localhost:9092");
    assert.equal(env.KAFKA_CLIENT_ID, undefined);
  });
});

describe("postgresEnvSchema", () => {
  it("accepts a valid DATABASE_URL", () => {
    const env = loadEnv(postgresEnvSchema, {
      SERVICE_NAME: "iag-test",
      DATABASE_URL: "postgres://user:pass@localhost:5432/db",
    } as NodeJS.ProcessEnv);

    assert.equal(env.DATABASE_URL, "postgres://user:pass@localhost:5432/db");
  });

  it("throws for a missing/invalid DATABASE_URL", () => {
    assert.throws(
      () =>
        loadEnv(postgresEnvSchema, {
          SERVICE_NAME: "iag-test",
          DATABASE_URL: "not-a-url",
        } as NodeJS.ProcessEnv),
      /DATABASE_URL/,
    );
  });
});
