import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fromLocalInput, toLocalInput } from "../src/pages/calls/page-utils.ts";

describe("call schedule times", () => {
	it("round-trips a local datetime-local value through ISO", () => {
		const local = "2026-12-30T18:00";
		const iso = fromLocalInput(local);
		assert.equal(iso.endsWith("Z"), true);
		assert.equal(toLocalInput(Date.parse(iso)), local);
	});

	it("leaves an empty end time empty so the API can apply the default hour", () => {
		assert.equal(fromLocalInput(""), "");
		assert.equal(fromLocalInput("   "), "");
	});
});
