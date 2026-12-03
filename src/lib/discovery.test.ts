import { test } from "node:test";
import assert from "node:assert/strict";
import { accountActionTarget, splitQuery, validateWork } from "./discovery";

test("Electrician in Lusaka separates profession and town", () => {
  assert.deepEqual(splitQuery({ search: "Electrician in Lusaka", location: "" }), { search: "Electrician", location: "Lusaka" });
});
test("Explicit town is preserved", () => {
  assert.deepEqual(splitQuery({ search: "Electrician", location: "Kitwe" }), { search: "Electrician", location: "Kitwe" });
});
test("A text-based experience record requires no photograph", () => {
  assert.equal(validateWork("Managed reception and customer bookings.", null), "");
});
test("An empty description cannot be published", () => {
  assert.equal(validateWork(" ", null), "Please say what you did.");
});
test("Files are limited to 20 MB", () => {
  assert.equal(validateWork("Water tank installation", { size: 20 * 1024 * 1024 + 1, type: "image/jpeg" }), "File is too big (max 20 MB).");
});
test("Short videos are accepted", () => {
  assert.equal(validateWork("Bathroom plumbing installation", { size: 1024, type: "video/mp4" }), "");
});

test("Job application sign-in restores the selected database job ID", () => {
  const id = "a9379a65-a918-42af-aaf4-d04ac771dc58";
  assert.deepEqual(accountActionTarget(null, id), { kind: "job", id });
});
test("Worker contact sign-in restores the selected database worker ID", () => {
  const id = "3b10e5d1-1e6d-4065-acb3-16502133ab9f";
  assert.deepEqual(accountActionTarget(id, null), { kind: "worker", id });
});
test("Invalid action destinations cannot redirect sign-in outside Zamwork", () => {
  assert.equal(accountActionTarget("https://example.com", "../private"), null);
});