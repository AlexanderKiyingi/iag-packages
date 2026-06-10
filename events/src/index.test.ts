import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createEvent,
  createNotificationRequestedEvent,
  EVENT_SPEC_VERSION,
  eventTypes,
  fleetEventTypes,
  financeEventTypes,
  pmEventTypes,
  procurementEventTypes,
  topics,
} from "./index.js";

describe("createEvent", () => {
  it("builds a CloudEvents-compatible envelope with all fields", () => {
    const event = createEvent({
      id: "evt-1",
      type: "sale.completed",
      source: "iag.pos",
      data: { amount: 100 },
    });

    assert.equal(event.id, "evt-1");
    assert.equal(event.type, "sale.completed");
    assert.equal(event.source, "iag.pos");
    assert.equal(event.specversion, EVENT_SPEC_VERSION);
    assert.deepEqual(event.data, { amount: 100 });
  });

  it("stamps specversion to the spec constant", () => {
    const event = createEvent({
      id: "evt-2",
      type: "po.approved",
      source: "iag.erp",
      data: {},
    });
    assert.equal(event.specversion, "1.0");
  });

  it("defaults time to a valid ISO-8601 string when not provided", () => {
    const event = createEvent({
      id: "evt-3",
      type: "x",
      source: "iag.fleet",
      data: {},
    });

    assert.equal(typeof event.time, "string");
    // round-trips through Date without becoming Invalid Date
    assert.equal(Number.isNaN(Date.parse(event.time)), false);
    assert.equal(new Date(event.time).toISOString(), event.time);
  });

  it("preserves an explicitly provided time", () => {
    const fixed = "2026-01-01T00:00:00.000Z";
    const event = createEvent({
      id: "evt-4",
      type: "x",
      source: "iag.fleet",
      time: fixed,
      data: {},
    });
    assert.equal(event.time, fixed);
  });

  it("passes through optional correlation/causation ids", () => {
    const event = createEvent({
      id: "evt-5",
      type: "x",
      source: "iag.fleet",
      correlationId: "corr-1",
      causationId: "cause-1",
      data: {},
    });
    assert.equal(event.correlationId, "corr-1");
    assert.equal(event.causationId, "cause-1");
  });
});

describe("createNotificationRequestedEvent", () => {
  it("creates a notification.requested envelope from source + payload", () => {
    const event = createNotificationRequestedEvent(
      "iag.fleet",
      {
        channel: "email",
        recipient: "ops@example.com",
        templateId: "tmpl-1",
        variables: { name: "Ada" },
      },
      { correlationId: "corr-9", id: "notif-1" },
    );

    assert.equal(event.type, eventTypes.notificationRequested);
    assert.equal(event.type, "notification.requested");
    assert.equal(event.source, "iag.fleet");
    assert.equal(event.id, "notif-1");
    assert.equal(event.correlationId, "corr-9");
    assert.equal(event.specversion, EVENT_SPEC_VERSION);
    assert.equal(event.data.channel, "email");
    assert.equal(event.data.recipient, "ops@example.com");
  });
});

describe("topic + eventType registries", () => {
  it("resolves expected topic names (iag.<domain>)", () => {
    assert.equal(topics.platform, "iag.platform");
    assert.equal(topics.sales, "iag.sales");
    assert.equal(topics.fleet, "iag.fleet");
    assert.equal(topics.commercial, "iag.commercial");
  });

  it("resolves fleet + finance event type strings", () => {
    assert.equal(fleetEventTypes.fuelRecorded, "fleet.fuel.recorded");
    assert.equal(financeEventTypes.saleCompleted, "sale.completed");
    assert.equal(
      financeEventTypes.fleetFuelRecorded,
      "fleet.fuel.recorded",
    );
  });

  it("re-exports pm requisition type through the procurement consumer alias", () => {
    assert.equal(
      procurementEventTypes.pmRequisitionSubmitted,
      pmEventTypes.requisitionSubmitted,
    );
    assert.equal(
      procurementEventTypes.pmRequisitionSubmitted,
      "pm.requisition.submitted",
    );
  });
});
