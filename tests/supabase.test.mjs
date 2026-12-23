import test from "node:test";
import assert from "node:assert/strict";
import { supabaseConfig, toRow, fromRow, SUPABASE_URL } from "../src/supabase.mjs";

test("config defaults to Ken's project URL, not ready without key", () => {
  const c = supabaseConfig({});
  assert.equal(c.url, SUPABASE_URL);
  assert.equal(c.ready, false);
  assert.equal(supabaseConfig({ SUPABASE_ANON_KEY: "sb_publishable_x" }).ready, true);
});

test("row mapping round-trips money as integer cents", () => {
  const s = { name: "Claude Pro", amountCents: 3000, frequency: "monthly", category: "AI", status: "keep", nextRenewal: "2027-01-15" };
  const row = toRow(s, "user-1");
  assert.equal(row.amount_cents, 3000);
  assert.equal(row.user_id, "user-1");
  const back = fromRow({ ...row, id: "row-1" });
  assert.equal(back.amountCents, 3000);
  assert.equal(back.nextRenewal, "2027-01-15");
});
