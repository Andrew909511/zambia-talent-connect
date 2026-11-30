import { describe, it, expect } from "vitest";
import { splitQuery } from "./RealListings";
describe("splitQuery", () => {
  it("splits 'Electrician in Lusaka'", () => expect(splitQuery({ search: "Electrician in Lusaka", location: "" })).toEqual({ search: "Electrician", location: "Lusaka" }));
  it("keeps an explicit location", () => expect(splitQuery({ search: "Electrician in Lusaka", location: "Kitwe" })).toEqual({ search: "Electrician in Lusaka", location: "Kitwe" }));
});
