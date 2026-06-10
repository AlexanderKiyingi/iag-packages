import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { createService } from "./index.js";

describe("createService", () => {
  it("bootstraps a runtime with app, logger, start and stop", async () => {
    const svc = await createService({ serviceName: "iag-test-svc" });
    after(() => svc.stop());

    assert.ok(svc.app);
    assert.ok(svc.logger);
    assert.equal(typeof svc.start, "function");
    assert.equal(typeof svc.stop, "function");
  });

  it("responds ok on GET /health", async () => {
    const svc = await createService({ serviceName: "iag-health-svc" });
    after(() => svc.stop());

    const res = await svc.app.inject({ method: "GET", url: "/health" });

    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.service, "iag-health-svc");
    assert.equal(typeof body.timestamp, "string");
  });

  it("responds ready on GET /ready", async () => {
    const svc = await createService({ serviceName: "iag-ready-svc" });
    after(() => svc.stop());

    const res = await svc.app.inject({ method: "GET", url: "/ready" });

    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, "ready");
    assert.equal(body.service, "iag-ready-svc");
  });

  it("invokes the registerRoutes hook with the app + logger", async () => {
    let called = false;
    const svc = await createService({
      serviceName: "iag-routes-svc",
      registerRoutes: async (app, logger) => {
        called = true;
        assert.ok(app);
        assert.ok(logger);
        app.get("/custom", async () => ({ ok: true }));
      },
    });
    after(() => svc.stop());

    assert.equal(called, true);
    const res = await svc.app.inject({ method: "GET", url: "/custom" });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { ok: true });
  });
});
