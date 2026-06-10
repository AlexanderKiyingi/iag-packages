import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import type { PlatformEvent } from "@iag/events";

/**
 * Broker-free test of the publish path.
 *
 * The Kafka client needs a live broker for any real connection, so we mock the
 * `kafkajs` module with a fake Producer that records the messages handed to
 * `send()`. This exercises the pure envelope/message construction inside
 * `createMessagingClient().publisher.publish` without any network.
 *
 * Requires the `--experimental-test-module-mocks` flag (set in the test script).
 */

interface RecordedSend {
  topic: string;
  messages: Array<{
    key?: string;
    value?: string;
    headers?: Record<string, string>;
  }>;
}

const sends: RecordedSend[] = [];
let producerConnects = 0;

const fakeProducer = {
  async connect() {
    producerConnects += 1;
  },
  async send(payload: RecordedSend) {
    sends.push(payload);
  },
  async disconnect() {},
};

class FakeKafka {
  producer() {
    return fakeProducer;
  }
  consumer() {
    return {
      async connect() {},
      async subscribe() {},
      async run() {},
      async disconnect() {},
    };
  }
}

mock.module("kafkajs", {
  namedExports: { Kafka: FakeKafka },
});

const { createMessagingClient } = await import("./index.js");

describe("messaging publish path", () => {
  it("constructs a Kafka message with serialized envelope, key and headers", async () => {
    sends.length = 0;
    producerConnects = 0;

    const client = createMessagingClient({
      brokers: ["broker-1:9092"],
      clientId: "iag-test",
    });

    const event: PlatformEvent<{ amount: number }> = {
      id: "evt-100",
      type: "sale.completed",
      time: "2026-01-01T00:00:00.000Z",
      source: "iag.pos",
      specversion: "1.0",
      data: { amount: 42 },
    };

    await client.publisher.publish("iag.sales", event, "order-7");

    assert.equal(sends.length, 1);
    const sent = sends[0];
    assert.equal(sent.topic, "iag.sales");
    assert.equal(sent.messages.length, 1);

    const msg = sent.messages[0];
    assert.equal(msg.key, "order-7");
    assert.deepEqual(JSON.parse(msg.value!), event);
    assert.deepEqual(msg.headers, {
      type: "sale.completed",
      source: "iag.pos",
    });
  });

  it("falls back to the event id as the message key when none is given", async () => {
    sends.length = 0;

    const client = createMessagingClient({
      brokers: ["broker-1:9092"],
      clientId: "iag-test",
    });

    const event: PlatformEvent = {
      id: "evt-keyless",
      type: "po.approved",
      time: "2026-01-01T00:00:00.000Z",
      source: "iag.erp",
      specversion: "1.0",
      data: {},
    };

    await client.publisher.publish("iag.commercial", event);

    assert.equal(sends[0].messages[0].key, "evt-keyless");
  });

  it("connects the producer lazily and reuses it across publishes", async () => {
    sends.length = 0;
    producerConnects = 0;

    const client = createMessagingClient({
      brokers: ["broker-1:9092"],
      clientId: "iag-test",
    });

    const event: PlatformEvent = {
      id: "e1",
      type: "x",
      time: "2026-01-01T00:00:00.000Z",
      source: "iag.fleet",
      specversion: "1.0",
      data: {},
    };

    await client.publisher.publish("iag.fleet", event);
    await client.publisher.publish("iag.fleet", { ...event, id: "e2" });

    // connect() must only fire once for the shared producer
    assert.equal(producerConnects, 1);
    assert.equal(sends.length, 2);
  });
});
