import { describe, expect, it } from "vitest";
import {
	downloadHistory,
	type FetchPage,
	mapKey,
	type PlayerMapStats,
	refreshHistory,
} from "~/entities/match-history";

// A map lost or counted twice here goes unnoticed: the totals still look right.

const Hour = 3600_000;
const history = (count: number, at: (index: number) => number = (x) => x * 2 * Hour) =>
	Array.from({ length: count }, (_, index) => {
		const finishedAt = Date.UTC(2026, 11, 1) - at(index);
		const map = { "Match Id": `m${index}`, "Match Round": "1", "Match Finished At": finishedAt };
		return map as unknown as PlayerMapStats;
	});

// FACEIT's docs don't say whether `from` and `to` include the moment itself, so both are tried.
const Bounds = ["inclusive", "exclusive"] as const;

/** FACEIT's paging over a history. */
function server(maps: PlayerMapStats[], bounds: (typeof Bounds)[number]): FetchPage {
	const edge = bounds === "inclusive" ? 0 : 1;
	return async ({ offset, from = 0, to = Number.POSITIVE_INFINITY }) =>
		maps
			.filter((x) => x["Match Finished At"] <= to - edge && x["Match Finished At"] >= from + edge)
			.slice(offset, offset + 100);
}

const keys = (maps: PlayerMapStats[]) => maps.map(mapKey);

describe("downloading a history", () => {
	it("gets each map once", async () => {
		for (const count of [0, 100, 301, 950])
			for (const bounds of Bounds) {
				const maps = history(count);
				const got = await downloadHistory(server(maps, bounds));
				expect(keys(got), `${count} maps, ${bounds}`).toEqual(keys(maps));
			}
	});

	it("keeps maps that ended together across two rounds", async () => {
		// Maps 295 to 304 share a moment, and the first round ends at map 299.
		const maps = history(600, (x) => (x >= 295 && x < 305 ? 295 : x) * Hour);
		for (const bounds of Bounds) {
			const got = await downloadHistory(server(maps, bounds));
			expect(keys(got).sort(), bounds).toEqual(keys(maps).sort());
		}
	});

	it("gets each map once in stretches, however wrong the guessed start", async () => {
		const maps = history(1250);
		const first = maps[maps.length - 1]["Match Finished At"];
		for (const error of [0, -3 * 365 * 24 * Hour, 1200 * Hour])
			for (const bounds of Bounds) {
				const shown: string[][] = [];
				const got = await downloadHistory(server(maps, bounds), {
					since: first + error,
					onPage: (x) => shown.push(keys(x)),
				});
				expect(keys(got), `${error}, ${bounds}`).toEqual(keys(maps));
				// What shows on the way has no gap in it.
				for (const page of shown) expect(page).toEqual(keys(maps).slice(0, page.length));
			}
	});
});

describe("refreshing a history", () => {
	it("picks up a map whose stats came late", async () => {
		const maps = history(50);
		// The third map's stats came after the newest map's.
		const known = maps.filter((_, index) => index !== 2);
		for (const bounds of Bounds)
			expect(keys(await refreshHistory(known, server(maps, bounds))), bounds).toEqual(keys(maps));
	});

	it("fills a long absence without a gap", async () => {
		const maps = history(950);
		for (const bounds of Bounds)
			expect(keys(await refreshHistory(maps.slice(420), server(maps, bounds))), bounds).toEqual(
				keys(maps),
			);
	});
});
