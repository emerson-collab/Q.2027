import assert from "node:assert";
import { keep_new_year_wishes_and_greetings } from "../code/handler.ts";

let r = await keep_new_year_wishes_and_greetings({
  action: "RECORD_WISH",
  wish: { person_name: "Lucas Wang", wish_text: "Learn to ride a bike without training wheels", category: "health" },
});
assert.equal(r.kept_record?.kind, "WISH");
assert.equal((r.kept_record as any).state, "OPEN");
const ref = r.kept_record!.record_reference;

r = await keep_new_year_wishes_and_greetings({
  action: "RECORD_GREETING",
  greeting: { addressed_to: "Maggie", greeting_text: "Happy New Year 2027!", sender_name: "Zhongbo Wang" },
}, r.store);
assert.equal(r.kept_record?.kind, "GREETING");

r = await keep_new_year_wishes_and_greetings({ action: "LIST_RECORDS" }, r.store);
assert.equal(r.records?.length, 2);

r = await keep_new_year_wishes_and_greetings({ action: "MARK_WISH_ACHIEVED", wish_reference: ref }, r.store);
assert.equal(r.updated_wish?.state, "ACHIEVED");

await assert.rejects(
  () => keep_new_year_wishes_and_greetings({ action: "RECORD_WISH", wish: { person_name: "Aiden Wang", wish_text: "  " } }),
  (e: any) => e.code === "RECORD_TEXT_EMPTY",
);
await assert.rejects(
  () => keep_new_year_wishes_and_greetings({ action: "MARK_WISH_ACHIEVED", wish_reference: "wish-999" }),
  (e: any) => e.code === "WISH_NOT_FOUND",
);
console.log("keep_new_year_wishes_and_greetings tests PASS");
