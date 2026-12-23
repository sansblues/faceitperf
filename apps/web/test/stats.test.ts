import { expect, it } from "vitest";
import { aggregatePlayerPerformance } from "~/entities/stats";

// What the formula from tools/rating makes of a few maps. If a figure here changes, so did a
// coefficient.
const cs2 = {
	Game: "cs2",
	Kills: "21",
	Deaths: "13",
	Assists: "1",
	Rounds: "21",
	ADR: "91.8",
	"Double Kills": "2",
	"Triple Kills": "1",
	"Quadro Kills": "1",
	"Penta Kills": "1",
};
// FACEIT sent no ADR or double kills before late June 2024, and its CS:GO maps never had ADR.
const olderCs2 = { ...cs2, ADR: undefined, "Double Kills": undefined };
const csgo = { ...olderCs2, Game: "csgo", Kills: "16", Deaths: "21", Rounds: "24" };

it.each([
	["a CS2 map", [cs2], { adr: 91.8, kast: 75.147619, rating: 1.41042 }],
	["an older CS2 map", [olderCs2], { adr: 91.71619, kast: 75.147619, rating: 1.409631 }],
	["a CS:GO map", [csgo], { adr: 71.532167, kast: 57.125333, rating: 0.814361 }],
	["two maps, on their totals", [cs2, csgo], { adr: 80.990489, kast: 65.535733, rating: 1.089312 }],
	["a forfeit", [{ ...cs2, Rounds: "0" }], { kast: 0, rating: 0 }],
	["no maps", [], { kills: 0, adr: 0, kd: 0, kast: 0, rating: 0 }],
])("%s", (_, maps, expected) => {
	const actual = aggregatePlayerPerformance(maps);
	for (const [key, value] of Object.entries(expected))
		expect(actual[key as keyof typeof actual], key).toBeCloseTo(value, 4);
});

it("stops the damage curve at 150 ADR", () => {
	const [at150, past150] = ["150", "165"].map((ADR) =>
		aggregatePlayerPerformance([{ ...cs2, ADR }]),
	);
	expect(past150.rating).toBe(at150.rating);
});

it("takes an empty ADR as a missing one", () => {
	const missing = aggregatePlayerPerformance([{ ...cs2, ADR: undefined }]);
	expect(aggregatePlayerPerformance([{ ...cs2, ADR: "" }])).toEqual(missing);
});
