import assert from "node:assert";
import { celebrate_new_year_countdown } from "../code/handler.ts";

// 2026-12-31 05:59:00 EST = 10:59:00Z -> 18h 1m before target wall time is wrong check:
// New York wall reading of 2026-12-31T10:59:00Z is 05:59:00, remaining 18:01:00.
const before = await celebrate_new_year_countdown({ current_time: "2026-12-31T10:59:00Z" });
assert.equal(before.countdown_state, "BEFORE_TARGET");
assert.deepEqual(before.remaining_time, { days: 0, hours: 18, minutes: 1, seconds: 0 });
assert.equal(before.fireworks_triggered, false);

// 2027-01-01 00:00:00 EST = 05:00:00Z exactly.
const at = await celebrate_new_year_countdown({ current_time: "2027-01-01T05:00:00Z" });
assert.equal(at.countdown_state, "AT_TARGET");
assert.equal(at.celebration_message, "Happy New Year 2027");
assert.equal(at.fireworks_triggered, true);

// 2027-01-02 in New York.
const after = await celebrate_new_year_countdown({ current_time: "2027-01-02T05:00:00Z" });
assert.equal(after.countdown_state, "AFTER_TARGET");
assert.equal(after.day_of_2027, 2);

await assert.rejects(
  () => celebrate_new_year_countdown({ current_time: "not-a-time" }),
  (e: any) => e.code === "CURRENT_TIME_UNAVAILABLE",
);
console.log("celebrate_new_year_countdown tests PASS");
