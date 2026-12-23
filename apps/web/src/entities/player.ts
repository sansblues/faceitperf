import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { api, FaceitQueryLimit, faceitApi } from "~/shared/api";
import { translate } from "~/shared/lib/language";
import { queryClient } from "~/shared/lib/query";
import { storage } from "~/shared/lib/storage";

const t = translate({
	en: {
		invalidInput: "This doesn’t look like a FACEIT username, FACEIT URL, Steam URL, or Steam ID.",
		noPlayer: "No player with this username.",
		noSteamPlayer: "No FACEIT player found for this Steam profile.",
		severalPlayers: "Several players have this username:",
	},
	ru: {
		invalidInput: "Это не похоже на ник, ссылку на FACEIT или Steam либо Steam ID.",
		noPlayer: "Игрока с таким ником нет.",
		noSteamPlayer: "Нет игрока FACEIT с этим профилем Steam.",
		severalPlayers: "Этот ник у нескольких игроков:",
	},
});

export function playerUrl(nickname: string): string {
	return `/players/${nickname}`;
}

export function matchUrl(matchId: string): string {
	return `/matches/${matchId}`;
}

interface PlayerDetails {
	nickname: string;
	country: string;
	games: Record<string, { faceit_elo: number; skill_level: number }>;
}

export function usePlayerDetailsQuery(playerId: string) {
	return useQuery({
		queryKey: ["player", playerId],
		queryFn: ({ signal }) => faceitApi.get<PlayerDetails>(`players/${playerId}`, { signal }).json(),
	});
}

/** Files a player found by one spelling under their own, so their profile doesn't look them up again. */
export function primePlayer(player: PlayerResponse) {
	queryClient.setQueryData(["player", "input", player.nickname], player);
}

export function usePlayerQuery(input: string, enabled: boolean = true) {
	return useQuery({
		queryKey: ["player", "input", input],
		queryFn: async ({ signal }) => {
			const known = recentPlayer(input);
			try {
				return await playerByInput(input, { signal });
			} catch (err) {
				// A recent player who has since changed their name is still who the saved entry knows.
				if (!known || !(err instanceof PlayerLookupError)) throw err;
				return await faceitApi.get<PlayerResponse>(`players/${known.player_id}`, { signal }).json();
			}
		},
		// A recent player shows at once from the saved entry; the lookup still runs to refresh it.
		initialData: () => recentPlayer(input),
		initialDataUpdatedAt: 0,
		enabled,
		retry: (failureCount, error) => !(error instanceof PlayerLookupError) && failureCount < 1,
	});
}

interface RecentPlayer {
	id: string;
	nickname: string;
	avatar: string;
	// Missing from entries saved before it was recorded.
	country?: string;
}

function recentPlayer(nickname: string): PlayerResponse | undefined {
	const entry = useRecentPlayers.getState().players.find((x) => x.nickname === nickname);
	if (!entry?.country) return undefined;

	return {
		player_id: entry.id,
		nickname: entry.nickname,
		avatar: entry.avatar,
		country: entry.country,
	};
}

// Named before the list was called recent players; kept, so no one loses theirs.
const RecentPlayersKey = "player-history";
const MaxRecentPlayers = 5;

function loadRecentPlayers(): RecentPlayer[] {
	const json = storage.get(RecentPlayersKey);
	if (json === null) return [];

	// A corrupted entry only costs the list of recent players, so start it over.
	try {
		const players = JSON.parse(json);
		return Array.isArray(players) ? players : [];
	} catch {
		return [];
	}
}

function saveRecentPlayers(players: RecentPlayer[]) {
	storage.set(RecentPlayersKey, JSON.stringify(players));
}

export const useRecentPlayers = create<{
	players: RecentPlayer[];
	addPlayer: (player: RecentPlayer) => void;
	removePlayer: (id: string) => void;
}>((set) => ({
	players: loadRecentPlayers(),
	addPlayer: (player) =>
		set((state) => {
			const players = [player, ...state.players.filter((x) => x.id !== player.id)].slice(
				0,
				MaxRecentPlayers,
			);

			saveRecentPlayers(players);
			return { players };
		}),
	removePlayer: (id) =>
		set((state) => {
			const players = state.players.filter((x) => x.id !== id);

			saveRecentPlayers(players);
			return { players };
		}),
}));

const RegExps = {
	FaceitUsername: /^[a-zA-Z0-9_ -]{1,24}$/,
	SteamId: /^\d{17}$/,
	SteamCustomId: /^[a-zA-Z0-9_-]+$/,
	MatchId: /^(\d+-)?[0-9a-f-]{36}$/,
};

type PlayerInput =
	| { kind: "faceit-username"; username: string }
	| { kind: "steam-id"; id: string }
	| { kind: "steam-custom-id"; customId: string }
	| { kind: "invalid" };

function parseInput(input: string): PlayerInput {
	if (RegExps.SteamId.test(input)) return { kind: "steam-id", id: input };
	if (RegExps.FaceitUsername.test(input)) return { kind: "faceit-username", username: input };

	const { host, path } = parseUrl(input) ?? { host: "", path: [] };

	// A profile's address goes on for its tabs, like /en/players/donk666/stats/cs2.
	const username = path[path.indexOf("players") + 1];
	if (host === "faceit.com" && path.includes("players") && RegExps.FaceitUsername.test(username))
		return { kind: "faceit-username", username };

	const [kind, id = ""] = path;
	if (host === "steamcommunity.com") {
		if (kind === "profiles" && RegExps.SteamId.test(id)) return { kind: "steam-id", id };
		if (kind === "id" && RegExps.SteamCustomId.test(id))
			return { kind: "steam-custom-id", customId: id };
	}

	return { kind: "invalid" };
}

/** The match a FACEIT match room's address points to, like /en/cs2/room/1-…/scoreboard. */
export function matchIdFromUrl(input: string): string | null {
	const url = parseUrl(input);
	const id = url?.host === "faceit.com" ? url.path[url.path.indexOf("room") + 1] : undefined;
	return id && RegExps.MatchId.test(id) ? id : null;
}

/** An address's host and path, whether or not it was copied with its "https://www.". */
function parseUrl(input: string): { host: string; path: string[] } | null {
	try {
		const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
		return {
			host: url.hostname.replace(/^www\./, ""),
			path: url.pathname.split("/").filter(Boolean).map(safeDecodeURIComponent),
		};
	} catch {
		return null;
	}
}

function safeDecodeURIComponent(x: string): string {
	try {
		return decodeURIComponent(x);
	} catch {
		return x;
	}
}

// The input itself is the problem, so the message is shown as is and the lookup isn't retried.
export class PlayerLookupError extends Error {}

/** FACEIT nicknames differ by case alone ("s1mple", "S1mple"), so a name can mean several players. */
export class SeveralPlayersError extends PlayerLookupError {
	constructor(readonly players: PlayerResponse[]) {
		super(t.severalPlayers);
	}
}

async function playerByInput(input: string, opts?: { signal?: AbortSignal }) {
	const x = parseInput(input);
	if (x.kind === "invalid") throw new PlayerLookupError(t.invalidInput);

	if (x.kind === "faceit-username") {
		const player = await fetchPlayer(x.username, opts);
		if (!player) throw new PlayerLookupError(t.noPlayer);
		return player;
	}

	const steamId = x.kind === "steam-id" ? x.id : await steamIdByCustomId(x.customId, opts);
	const player = steamId && (await playerWhere({ game: "cs2", game_player_id: steamId }, opts));
	if (!player) throw new PlayerLookupError(t.noSteamPlayer);
	return player;
}

async function steamIdByCustomId(
	customId: string,
	opts?: { signal?: AbortSignal },
): Promise<string | null> {
	const res = await api
		.get<{ response: { steamid?: string } }>("/steam/resolve", {
			searchParams: { vanityurl: customId },
			signal: opts?.signal,
		})
		.json();

	return res.response.steamid ?? null;
}

// FACEIT's exact lookup is case-sensitive, and its search is fuzzy: past the first
// pages it keeps returning loosely related players without end.
const MaxSearchPages = 2;

async function fetchPlayer(
	username: string,
	opts?: { signal?: AbortSignal },
): Promise<PlayerResponse | null> {
	const exact = await fetchPlayerByNickname(username, opts);
	if (exact) return exact;

	// Nobody goes by this very spelling, so it's whoever differs by case. The fuzzy search may never
	// reach a player, so the usual spellings are looked up beside it.
	const target = username.toLowerCase();
	const spellings = new Set([
		username.charAt(0).toUpperCase() + username.slice(1),
		target.charAt(0).toUpperCase() + target.slice(1),
		target,
		username.toUpperCase(),
	]);
	spellings.delete(username);
	const [found, ...respelled] = await Promise.all([
		searchPlayers(target, opts),
		...[...spellings].map((x) => fetchPlayerByNickname(x, opts)),
	]);

	const players = new Map(
		[...found, ...respelled].flatMap((x) => (x ? [[x.player_id, x] as const] : [])),
	);
	if (players.size > 1) throw new SeveralPlayersError([...players.values()]);
	return players.values().next().value ?? null;
}

/** The players who go by a name, whatever its case. */
async function searchPlayers(
	target: string,
	opts?: { signal?: AbortSignal },
): Promise<PlayerResponse[]> {
	for (let page = 0; page < MaxSearchPages; page++) {
		const { items } = await faceitApi
			.get<{ items: PlayerResponse[] }>("search/players", {
				searchParams: {
					game: "cs2",
					nickname: target,
					limit: FaceitQueryLimit,
					offset: page * FaceitQueryLimit,
				},
				signal: opts?.signal,
			})
			.json();

		const players = items.filter((x) => x.nickname.toLowerCase() === target);
		if (players.length > 0 || items.length < FaceitQueryLimit) return players;
	}

	return [];
}

async function fetchPlayerByNickname(
	nickname: string,
	opts?: { signal?: AbortSignal },
): Promise<PlayerResponse | null> {
	const early = await takeEarlyLookup(nickname);
	if (early?.ok) return await early.json();
	if (early?.status === 404) return null;

	return await playerWhere({ nickname }, opts);
}

// FACEIT answers 404 when nobody matches: a name no one has, a Steam ID with no account linked.
async function playerWhere(
	searchParams: Record<string, string>,
	opts?: { signal?: AbortSignal },
): Promise<PlayerResponse | null> {
	const res = await faceitApi.get<PlayerResponse>("players", {
		searchParams,
		signal: opts?.signal,
		throwHttpErrors: (status) => status !== 404,
	});
	return res.status === 404 ? null : await res.json();
}

export interface PlayerResponse {
	player_id: string;
	nickname: string;
	avatar: string;
	country: string;
	/** When the account was made. Missing from the recent players saved in the browser. */
	activated_at?: string;
}

declare global {
	interface Window {
		/** The lookup index.html starts for the player the page is opened on. */
		earlyLookup?: { nickname: string; response: Promise<Response | null> };
	}
}

/** The answer to that lookup, once; asking again goes to FACEIT. */
async function takeEarlyLookup(nickname: string): Promise<Response | null> {
	const early = window.earlyLookup;
	if (early?.nickname !== nickname) return null;

	window.earlyLookup = undefined;
	return await early.response;
}
