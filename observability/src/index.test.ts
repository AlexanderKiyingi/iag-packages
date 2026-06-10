import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLogger } from "./index.js";

describe("createLogger", () => {
  it("returns a logger exposing info/warn/error/debug methods", () => {
    const logger = createLogger({ serviceName: "iag-test" });

    assert.equal(typeof logger.info, "function");
    assert.equal(typeof logger.warn, "function");
    assert.equal(typeof logger.error, "function");
    assert.equal(typeof logger.debug, "function");
  });

  it("does not throw when logging at each level", () => {
    const logger = createLogger({ serviceName: "iag-test", level: "trace" });
    assert.doesNotThrow(() => {
      logger.info({ a: 1 }, "info message");
      logger.warn("warn message");
      logger.error(new Error("boom"), "error message");
    });
  });

  it("honours an explicit level config", () => {
    const logger = createLogger({ serviceName: "iag-test", level: "warn" });
    assert.equal(logger.level, "warn");
  });
});
