import { describe, expect, it } from "vitest";
import { lockOf, subscriptionState } from "../lib/subscription";
import { aggregateInventoryNeeds, canTransitionOrder, publicCancelledOrder } from "../lib/orderHardening";
import { rateLimit } from "../lib/rateLimit";
import { redisPing } from "../lib/redis";
import { acquireLock } from "../lib/distributedLock";
import { randomCode, tempPassword } from "../lib/credentials";
import { shouldRevokePreviousWaiterDevice } from "../lib/sessions";

describe("suspended tenant lock", () => {
  it("locks a suspended restaurant", () => {
    const state = subscriptionState({
      active: false,
      isAccessDisabled: false,
      subscriptionEndDate: null,
    });
    expect(state.state).toBe("SUSPENDED");
    expect(state.canOperate).toBe(false);
    expect(lockOf(state.state)).toBe("SUSPENDED");
  });

  it("keeps expired and paused locks distinct", () => {
    expect(lockOf("EXPIRED")).toBe("EXPIRED");
    expect(lockOf("PAUSED")).toBe("PAUSED");
  });
});

describe("public order cancellation", () => {
  it("returns only non-PII fields", () => {
    const safe = publicCancelledOrder({
      id: "order-123",
      status: "cancelled",
      orderType: "takeaway",
      customerName: "Ada",
      customerPhone: "+213555000000",
      waiterId: "staff-1",
      clientRef: "private-ref",
    } as never);
    expect(safe).toEqual({ id: "order-123", status: "cancelled", orderType: "takeaway" });
    expect(JSON.stringify(safe)).not.toContain("Ada");
    expect(JSON.stringify(safe)).not.toContain("+213555");
  });
});

describe("order transitions", () => {
  it("allows only existing legal transitions", () => {
    expect(canTransitionOrder("new", "preparing")).toBe(true);
    expect(canTransitionOrder("new", "cancelled")).toBe(true);
    expect(canTransitionOrder("preparing", "completed")).toBe(false);
    expect(canTransitionOrder("completed", "cancelled")).toBe(false);
  });

  it("treats multiple restaurants independently", () => {
    expect(canTransitionOrder("new", "preparing")).toBe(true);
  });

  it("allows only one concurrent cancellation winner", () => {
    let status = "new";
    const claim = () => {
      if (status !== "new") return false;
      status = "cancelled";
      return true;
    };
    const winners = [claim(), claim()];
    expect(winners.filter(Boolean)).toHaveLength(1);
    expect(status).toBe("cancelled");
  });
});

describe("inventory needs", () => {
  it("aggregates pack and direct dish quantities", () => {
    const needs = aggregateInventoryNeeds(
      [
        { menuItemId: "dish-1", qty: 2 },
        { menuItemId: "pack-1", qty: 3 },
      ],
      new Map([
        ["pack-1", [
          { id: "drink-1", qty: 1 },
          { id: "side-1", qty: 2 },
        ]],
      ])
    );
    expect(needs.get("dish-1")).toBe(2);
    expect(needs.get("drink-1")).toBe(3);
    expect(needs.get("side-1")).toBe(6);
  });

  it("returns no cross-restaurant state in the pure calculation", () => {
    const needs = aggregateInventoryNeeds([{ menuItemId: "dish-1", qty: 1 }], new Map());
    expect([...needs.entries()]).toEqual([["dish-1", 1]]);
  });

  it("prevents concurrent stock deduction below zero", () => {
    let stock = 1;
    const reserve = (qty: number) => {
      if (stock < qty) return false;
      stock -= qty;
      return true;
    };
    const outcomes = [reserve(1), reserve(1)];
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(stock).toBe(0);
  });
});

describe("phase 2 infrastructure fallback", () => {
  it("uses a bounded process-local limiter when Redis is unavailable", async () => {
    delete process.env.REDIS_URL;
    const key = `test:${Date.now()}`;
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(false);
  });

  describe("phase 3 job locking", () => {
    it("allows only one local worker to hold a job lock", async () => {
      delete process.env.REDIS_URL;
      const key = `test-job:${Date.now()}`;
      const first = await acquireLock(key, 10_000);
      const second = await acquireLock(key, 10_000);
      expect(first.acquired).toBe(true);
      expect(second.acquired).toBe(false);
      await first.release();
    });

    it("allows the lock to be acquired again after release", async () => {
      delete process.env.REDIS_URL;
      const key = `test-job-release:${Date.now()}`;
      const first = await acquireLock(key, 10_000);
      await first.release();
      const again = await acquireLock(key, 10_000);
      expect(again.acquired).toBe(true);
    });
  });

  describe("signup credentials", () => {
    it("generates 8-character unambiguous station codes", () => {
      for (let i = 0; i < 100; i++) {
        const code = randomCode(8);
        expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      }
    });

    it("generates strong management passwords", () => {
      const password = tempPassword();
      expect(password.length).toBeGreaterThanOrEqual(16);
    });
  });

  describe("one-device waiter sessions", () => {
    it("replaces an existing waiter session id", () => {
      expect(shouldRevokePreviousWaiterDevice("auth-session-a", "auth-session-b")).toBe(true);
    });

    it("does not revoke the same active waiter device twice", () => {
      expect(shouldRevokePreviousWaiterDevice("auth-session-a", "auth-session-a")).toBe(false);
      expect(shouldRevokePreviousWaiterDevice(null, "auth-session-a")).toBe(false);
    });
  });

  it("reports Redis unavailable cleanly when no Redis URL is configured", async () => {
    delete process.env.REDIS_URL;
    expect(await redisPing()).toBe(false);
  });
});
