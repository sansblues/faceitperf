import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	aggregatePlayerPerformance,
	type PlayerMapStatsInput,
	type PlayerPerformance,
} from "~/entities/stats";
import { FaceitQueryLimit, faceitApi } from "~/shared/api";
import { assert } from "~/shared/lib/assert";
import type { PlayerResponse } from "./player";

export const GameVersions = ["cs2", "csgo"] as const;
export type GameVersion = (typeof GameVersions)[number];

// What the app reads of each map. FACEIT sends about twice as much, which would double the size of
// every saved history.
const MapFields = [
	"ADR",
	"Assists",
	"Created At",
	"Deaths",
	"Double Kills",
	"Final Score",
	"Game",
	"Game Mode",
	"Kills",
	"Map",
	"Match Finished At",
	"Match Id",
	"Match Round",
	"Penta Kills",
	"Player Id",
	"Quadro Kills",
	"Result",
	"Rounds",
	"Score",
	"Triple Kills",
] as const;

/** A map a player played, as FACEIT's history reports it. */
export interface PlayerMapStats extends PlayerMapStatsInput {
	"Created At": string;
	"Final Score": string;
	"Game Mode": string;
	Map: string;
	"Match Finished At": number;
	"Match Id": string;
	"Match Round": string;
	"Player Id": string;
	Result: string;
	Score: string;
}

interface DownloadedMaps {
	/** The rated maps so far, newest first and without gaps. */
	maps: PlayerMapStats[];
	/** Everything they were picked from, which is where a download carries on. */
	history: PlayerMapStats[];
	/** Whether the whole history is in. */
	isComplete: boolean;
	/** When the download of the whole history began. */
	downloadedAt: number;
}

/**
 * A player's maps, arriving newest first. A history that was complete on an earlier visit shows at
 * once. A download that fails keeps the maps it got, and the next try carries on from them.
 */
export function useMapsQuery(player: PlayerResponse | undefined, version: GameVersion) {
	const queryClient = useQueryClient();
	const id = player?.player_id ?? "";
	const queryKey = ["maps", id, version];

	return useQuery({
		enabled: !!player,
		queryKey,
		// A history takes seconds to download, so it's kept longer for Back to find it.
		gcTime: 30 * 60 * 1000,
		// No abort signal: leaving the page doesn't stop the download either.
		queryFn: async (): Promise<DownloadedMaps> => {
			const cacheKey = `${id}/${version}`;
			const fetchPage: FetchPage = (query) => fetchMapsPage(id, version, query);
			const publish = (x: DownloadedMaps) => queryClient.setQueryData<DownloadedMaps>(queryKey, x);

			let known = queryClient.getQueryData<DownloadedMaps>(queryKey);
			if (!known) {
				const saved = await loadHistory(cacheKey);
				if (saved) {
					known = downloaded(saved.history, true, saved.downloadedAt);
					publish(known);
				}
			}

			const downloadedAt = known?.downloadedAt ?? Date.now();
			const history = known?.isComplete
				? await refreshHistory(known.history, fetchPage)
				: await downloadHistory(fetchPage, {
						known: known?.history,
						since: firstMapAt(player, version),
						onPage: (x) => publish(downloaded(x, false, downloadedAt)),
					});

			void saveHistory(cacheKey, { history, downloadedAt });
			return downloaded(history, true, downloadedAt);
		},
	});
}

/** The earliest a player can have played, in milliseconds. */
function firstMapAt(player: PlayerResponse | undefined, version: GameVersion): number | undefined {
	// FACEIT moved to CS2 in September 2023.
	const cs2Start = Date.UTC(2023, 8);
	// A recent player, shown at once from the saved entry, has no join date until the lookup is back.
	if (!player?.activated_at) return version === "cs2" ? cs2Start : undefined;
	const joined = Date.parse(player.activated_at);
	return version === "cs2" ? Math.max(joined, cs2Start) : joined;
}

// Rating 2.0 is for 5v5, so other modes, like Wingman, are left out. The history itself keeps them,
// as its last map is where the next page starts.
function downloaded(
	history: PlayerMapStats[],
	isComplete: boolean,
	downloadedAt: number,
): DownloadedMaps {
	const maps = history.filter((x) => x["Game Mode"] === "5v5");
	return { maps, history, isComplete, downloadedAt };
}

interface PageQuery {
	offset: number;
	/** Bounds on when a match finished, in milliseconds. */
	from?: number;
	to?: number;
}
export type FetchPage = (query: PageQuery) => Promise<PlayerMapStats[]>;

// FACEIT pages by offset only up to 200, so each round asks for these three pages at once and the
// next round continues from the last map it got. It's three times faster than one page at a time.
const PageOffsets = [0, 100, 200];

// How many stretches of a long history come in at once, three pages a round each. Four loaded big real
// profiles about a quarter faster than two (donk666's 2,617 maps in 1.9s rather than 2.6s) for about a
// tenth more requests, with none refused; a refused page is retried as FACEIT asks.
const HistoryLanes = 4;

/**
 * Downloads a history, newest first, from its start or from where `known` ends. Knowing about when it
 * began (`since`) lets a long one come in as `HistoryLanes` stretches of time at once; a wrong guess
 * only makes them uneven.
 */
export async function downloadHistory(
	fetchPage: FetchPage,
	{
		known = [],
		from,
		to: end,
		since,
		onPage,
	}: {
		known?: PlayerMapStats[];
		from?: number;
		to?: number;
		since?: number;
		onPage?: (history: PlayerMapStats[]) => void;
	} = {},
): Promise<PlayerMapStats[]> {
	const found = new Map(known.map((x) => [mapKey(x), x]));
	let oldest = known.at(-1)?.["Match Finished At"];

	while (true) {
		// FACEIT leaves out the moment `to` itself, so 1 ms more keeps a map that ended together with
		// the last one. What comes twice for it is dropped by its key.
		const to = oldest === undefined ? end : oldest + 1;
		const pages = PageOffsets.map((offset) => fetchPage({ offset, from, to }));
		// A page awaited after another has failed would count as an unhandled error.
		for (const page of pages) page.catch(() => {});

		for (const page of pages) {
			const maps = await page;
			for (const map of maps) if (!found.has(mapKey(map))) found.set(mapKey(map), map);
			if (maps.length < FaceitQueryLimit) return [...found.values()];

			oldest = maps[maps.length - 1]["Match Finished At"];
			onPage?.([...found.values()]);
		}

		assert(oldest !== undefined && oldest + 1 < (to ?? Infinity), "The history doesn't go on");

		if (since !== undefined) {
			// Equal stretches of time from the oldest map so far back to the start. The newest carries on
			// from what's known and shows its pages as they come; each other covers its own stretch.
			const last = oldest;
			const bounds = Array.from({ length: HistoryLanes - 1 }, (_, i) =>
				Math.round(last - ((last - since) * (i + 1)) / HistoryLanes),
			);
			const stretches = await Promise.all([
				downloadHistory(fetchPage, { known: [...found.values()], from: bounds[0], onPage }),
				...bounds.map((bound, i) =>
					downloadHistory(fetchPage, { to: bound + 1, from: bounds[i + 1] }),
				),
			]);
			return [...new Map(stretches.flat().map((x) => [mapKey(x), x])).values()];
		}
	}
}

// FACEIT's stats can come a while after the match, or be corrected, so a refresh looks back further
// than the newest known map.
const RefreshOverlapMs = 2 * 24 * 60 * 60 * 1000;

/** Brings a complete history up to date. */
export async function refreshHistory(
	known: PlayerMapStats[],
	fetchPage: FetchPage,
): Promise<PlayerMapStats[]> {
	const newest = known[0]?.["Match Finished At"];
	if (newest === undefined) return downloadHistory(fetchPage);

	const from = newest - RefreshOverlapMs;
	// One page nearly always reaches back to the known maps; only a long absence needs more.
	const latest = await fetchPage({ offset: 0, from });
	const fresh =
		latest.length < FaceitQueryLimit
			? latest
			: await downloadHistory(fetchPage, { known: latest, from });

	const freshKeys = new Set(fresh.map(mapKey));
	return [...fresh, ...known.filter((x) => !freshKeys.has(mapKey(x)))].sort(
		(a, b) => b["Match Finished At"] - a["Match Finished At"],
	);
}

async function fetchMapsPage(
	playerId: string,
	version: GameVersion,
	{ offset, from, to }: PageQuery,
): Promise<PlayerMapStats[]> {
	const { items } = await faceitApi
		.get<{ items: { stats: PlayerMapStats }[] }>(`players/${playerId}/games/${version}/stats`, {
			searchParams: {
				limit: FaceitQueryLimit,
				offset,
				...(from !== undefined && { from }),
				...(to !== undefined && { to }),
			},
		})
		.json();

	return items.map(
		({ stats }) =>
			Object.fromEntries(
				MapFields.filter((x) => stats[x] !== undefined).map((x) => [x, stats[x]]),
			) as unknown as PlayerMapStats,
	);
}

export const MaxSessionGapHours = 3;

/**
 * Groups maps, newest first, into sessions: runs of maps with at most `MaxSessionGapHours` hours
 * between one and the next.
 */
export function groupMapsIntoSessions(maps: PlayerMapStats[]): PlayerMapStats[][] {
	const sessions: PlayerMapStats[][] = [];

	for (const map of maps) {
		const session = sessions.at(-1);
		const next = session?.at(-1);
		const gapMs = next && Date.parse(next["Created At"]) - Date.parse(map["Created At"]);

		if (session && gapMs !== undefined && Math.abs(gapMs) <= MaxSessionGapHours * 60 * 60 * 1000)
			session.push(map);
		else sessions.push([map]);
	}

	return sessions;
}

// The maps of a best-of-three share a match id; the round tells them apart.
export function mapKey(map: PlayerMapStats): string {
	return `${map["Match Id"]}/${map["Match Round"]}`;
}

// A map's figures are read on every sort and every render while the history streams in, and a
// rating takes real work, so each is computed once.
const MapPerformance = new WeakMap<PlayerMapStats, PlayerPerformance>();

export function mapPerformance(map: PlayerMapStats): PlayerPerformance {
	const cached = MapPerformance.get(map);
	if (cached) return cached;

	const performance = aggregatePlayerPerformance([map]);
	MapPerformance.set(map, performance);
	return performance;
}

// ── The history kept in the browser ──────────────────────────────────────────────────────────────

// Complete map histories, kept in the browser between visits, so a profile opened again shows at
// once and downloads only what's new. Anything wrong with the store (private mode, no space left)
// only costs the head start, so every failure reads as "nothing saved".

// Raise it when the saved fields change; older entries are then ignored.
const SchemaVersion = 1;
const MaxEntries = 30;
// FACEIT can void or correct old maps, so a history is downloaded afresh now and then.
const MaxAgeMs = 30 * 24 * 60 * 60 * 1000;

interface Entry {
	key: string;
	schema: number;
	/** When the whole history was last downloaded, refreshes aside. */
	downloadedAt: number;
	usedAt: number;
	history: PlayerMapStats[];
}

interface SavedHistory {
	history: PlayerMapStats[];
	downloadedAt: number;
}

async function loadHistory(key: string): Promise<SavedHistory | null> {
	try {
		const entry = await run<Entry | undefined>("readonly", (store) => store.get(key));
		if (entry?.schema !== SchemaVersion || Date.now() - entry.downloadedAt > MaxAgeMs) return null;
		return { history: entry.history, downloadedAt: entry.downloadedAt };
	} catch {
		return null;
	}
}

async function saveHistory(key: string, { history, downloadedAt }: SavedHistory) {
	try {
		const entry: Entry = {
			key,
			schema: SchemaVersion,
			downloadedAt,
			usedAt: Date.now(),
			history,
		};
		await run("readwrite", (store) => {
			const keys = store.index("usedAt").getAllKeys();
			// Longest unused first. The entry being saved may be among them, hence the spare slot.
			keys.onsuccess = () => {
				for (const old of keys.result.slice(0, Math.max(keys.result.length - MaxEntries, 0)))
					store.delete(old);
			};
			return store.put(entry);
		});
	} catch {}
}

let opened: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
	opened ??= new Promise((resolve, reject) => {
		const request = indexedDB.open("faceitperf", 1);
		request.onupgradeneeded = () => {
			request.result
				.createObjectStore("histories", { keyPath: "key" })
				.createIndex("usedAt", "usedAt");
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	return opened;
}

async function run<T>(
	mode: IDBTransactionMode,
	work: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
	const transaction = (await open()).transaction("histories", mode);
	const request = work(transaction.objectStore("histories"));
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve(request.result);
		transaction.onabort = () => reject(transaction.error);
	});
}
