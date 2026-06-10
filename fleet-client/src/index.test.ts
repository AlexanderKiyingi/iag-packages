import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fleetApiBaseFromEnv,
  FleetApiError,
  FleetClient,
} from "./index.js";

interface CapturedRequest {
  url: string;
  init: RequestInit;
}

/** Build a fake fetch that records calls and returns a canned Response. */
function fakeFetch(
  response: Response,
  captured: CapturedRequest[],
): typeof fetch {
  return (async (
    input: Parameters<typeof fetch>[0],
    init: RequestInit = {},
  ) => {
    captured.push({ url: String(input), init });
    return response;
  }) as typeof fetch;
}

describe("FleetClient.request", () => {
  it("sends Authorization: Bearer <token> and builds the URL", async () => {
    const captured: CapturedRequest[] = [];
    const client = new FleetClient({
      baseUrl: "http://localhost:8080/api/v1/fleet/api/",
      getAccessToken: () => "tok-123",
      fetch: fakeFetch(
        new Response(JSON.stringify([{ id: "v1" }]), { status: 200 }),
        captured,
      ),
    });

    const vehicles = await client.listVehicles();

    assert.deepEqual(vehicles, [{ id: "v1" }]);
    assert.equal(captured.length, 1);
    // trailing slash on baseUrl is stripped, path joined with a single slash
    assert.equal(
      captured[0].url,
      "http://localhost:8080/api/v1/fleet/api/vehicles",
    );

    const headers = new Headers(captured[0].init.headers);
    assert.equal(headers.get("Authorization"), "Bearer tok-123");
  });

  it("awaits an async getAccessToken", async () => {
    const captured: CapturedRequest[] = [];
    const client = new FleetClient({
      baseUrl: "http://host/api",
      getAccessToken: async () => "async-tok",
      fetch: fakeFetch(
        new Response(JSON.stringify({ mode: "platform" }), { status: 200 }),
        captured,
      ),
    });

    await client.me();
    const headers = new Headers(captured[0].init.headers);
    assert.equal(headers.get("Authorization"), "Bearer async-tok");
    assert.equal(captured[0].url, "http://host/api/users/me");
  });

  it("sets Content-Type: application/json when a body is present", async () => {
    const captured: CapturedRequest[] = [];
    const client = new FleetClient({
      baseUrl: "http://host/api",
      getAccessToken: () => "t",
      fetch: fakeFetch(new Response(null, { status: 204 }), captured),
    });

    await client.request("/things", {
      method: "POST",
      body: JSON.stringify({ a: 1 }),
    });

    const headers = new Headers(captured[0].init.headers);
    assert.equal(headers.get("Content-Type"), "application/json");
  });

  it("returns undefined for a 204 No Content response", async () => {
    const captured: CapturedRequest[] = [];
    const client = new FleetClient({
      baseUrl: "http://host/api",
      getAccessToken: () => "t",
      fetch: fakeFetch(new Response(null, { status: 204 }), captured),
    });

    const result = await client.markNotificationSeen("n-1");
    assert.equal(result, undefined);
    assert.equal(captured[0].url, "http://host/api/notifications/n-1/seen");
  });

  it("maps a non-2xx response to FleetApiError with status + body", async () => {
    const captured: CapturedRequest[] = [];
    const client = new FleetClient({
      baseUrl: "http://host/api",
      getAccessToken: () => "t",
      fetch: fakeFetch(
        new Response("forbidden", { status: 403 }),
        captured,
      ),
    });

    await assert.rejects(
      () => client.listVehicles(),
      (err: unknown) => {
        assert.ok(err instanceof FleetApiError);
        assert.equal(err.status, 403);
        assert.equal(err.body, "forbidden");
        assert.equal(err.name, "FleetApiError");
        assert.match(err.message, /Fleet API 403: forbidden/);
        return true;
      },
    );
  });

  it("throws if fetch is unavailable", () => {
    const original = globalThis.fetch;
    try {
      // @ts-expect-error force-remove for the test
      globalThis.fetch = undefined;
      assert.throws(
        () =>
          new FleetClient({
            baseUrl: "http://host/api",
            getAccessToken: () => "t",
          }),
        /fetch is not available/,
      );
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("fleetApiBaseFromEnv", () => {
  it("reads NEXT_PUBLIC_FLEET_API_URL and strips a trailing slash", () => {
    assert.equal(
      fleetApiBaseFromEnv({ NEXT_PUBLIC_FLEET_API_URL: "http://host/api/" }),
      "http://host/api",
    );
  });

  it("throws when the env var is missing", () => {
    assert.throws(
      () => fleetApiBaseFromEnv({}),
      /NEXT_PUBLIC_FLEET_API_URL is required/,
    );
  });
});
