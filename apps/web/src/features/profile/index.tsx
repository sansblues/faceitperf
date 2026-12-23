import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Maps } from "~/entities/map";
import { type GameVersion, type PlayerMapStats, useMapsQuery } from "~/entities/match-history";
import {
	playerUrl,
	usePlayerDetailsQuery,
	usePlayerQuery,
	useRecentPlayers,
} from "~/entities/player";
import { isRestoredEntry } from "~/shared/lib/history-state";
import { locale, translate } from "~/shared/lib/language";
import { Alert, TextLink } from "~/shared/ui";
import { MetricBox, MetricBoxSkeleton, PlayerCard } from "./card";
import {
	FilterGroup,
	FilterGroupSkeleton,
	filterByTime,
	filterFromUrl,
	filterToQuery,
	gameVersionLabel,
	type MapFilterValue,
	type TimeFilterValue,
	timeFilterStart,
	timeFilterValues,
} from "./filters";
import { MapHistory } from "./history-tables";
import { HuntGGWidget } from "./sponsor";

const t = translate({
	en: {
		mapsError: "We couldn’t load the maps.",
		loading: "Loading the profile",
		partialError: (count: string) => `Only the latest ${count} maps loaded.`,
		retry: "Try again",
		noMaps: (game: string) => `No ${game} 5v5 maps on this account.`,
		show: (game: string) => `Show ${game}`,
	},
	ru: {
		mapsError: "Не удалось загрузить карты.",
		loading: "Загрузка профиля",
		partialError: (count: string) => `Загрузились только последние карты: ${count}.`,
		retry: "Попробовать ещё раз",
		noMaps: (game: string) => `На этом аккаунте нет карт 5 на 5 в ${game}.`,
		show: (game: string) => `Показать ${game}`,
	},
});

const NoMaps: PlayerMapStats[] = [];

/** A player's card and history. Keyed by player, as each has a filter and tables of their own. */
export const Profile: React.FC<{ username: string }> = ({ username }) => {
	const [filter, setFilter] = useState(filterFromUrl);

	const playerQuery = usePlayerQuery(username.trim());
	const player = playerQuery.data;
	const mapsQuery = useMapsQuery(player, filter.version);

	const { addPlayer } = useRecentPlayers();

	useEffect(() => {
		if (!player) return;
		const { player_id, avatar, nickname, country } = player;
		addPlayer({ id: player_id, avatar, nickname, country });
	}, [player, addPlayer]);

	const maps = mapsQuery.data?.maps ?? null;
	const isComplete = mapsQuery.data?.isComplete ?? false;
	// The history arrives newest first.
	const oldestMap = maps?.at(-1);

	const timeValues = timeFilterValues(oldestMap ? new Date(oldestMap["Created At"]) : null);
	const played = new Set(maps?.map((x) => x.Map));
	const mapValues: MapFilterValue[] = ["all", ...Maps.filter((x) => played.has(x))];

	// The filter outlives the maps it was picked for (another player or version), so once the
	// history is complete, a value those maps don't offer falls back to "all". Until then, a
	// value no loaded map reaches yet is kept.
	const offeredTime = (time: TimeFilterValue) =>
		!isComplete || timeValues.includes(time) ? time : "all";
	const offeredMap = (map: MapFilterValue) =>
		!isComplete || mapValues.includes(map) ? map : "all";

	// What the menus show, at once.
	const time = offeredTime(filter.time);
	const map = offeredMap(filter.map);

	// The address mirrors the filter, so a refresh or a shared link shows the same view. The
	// entry's state is kept: it holds the tab, sort and scroll that Back restores.
	const query = filterToQuery({ time, map, version: filter.version });
	useEffect(() => {
		window.history.replaceState(
			window.history.state,
			"",
			playerUrl(username) + (query && `?${query}`),
		);
	}, [username, query]);

	// A pick shows in its menu at once; the stats it selects follow a frame later.
	const shownFilter = useDeferredValue(filter);
	const shownTime = offeredTime(shownFilter.time);
	const shownMap = offeredMap(shownFilter.map);

	// A time filter has all its maps as soon as the loaded ones reach back past its start.
	const timeStart = timeFilterStart(shownTime);
	const isCovered =
		isComplete ||
		(timeStart !== null &&
			oldestMap !== undefined &&
			Date.parse(oldestMap["Created At"]) < timeStart.getTime());
	const hasFailed = !isCovered && mapsQuery.isError && !mapsQuery.isFetching;
	const isLoading = !isCovered && !hasFailed;

	const periodMaps = useMemo(() => maps && filterByTime(maps, shownTime), [maps, shownTime]);
	const filteredMaps = useMemo(
		() =>
			shownMap === "all" ? periodMaps : (periodMaps?.filter((x) => x.Map === shownMap) ?? null),
		[periodMaps, shownMap],
	);

	// The period's maps on each map, for the map menu to show what a pick would keep.
	const mapsByMap = useMemo(() => {
		const groups = new Map<string, PlayerMapStats[]>();
		for (const map of periodMaps ?? []) {
			const group = groups.get(map.Map);
			if (group) group.push(map);
			else groups.set(map.Map, [map]);
		}
		return groups;
	}, [periodMaps]);
	const mapsOn = (map: MapFilterValue) =>
		(map === "all" ? periodMaps : mapsByMap.get(map)) ?? NoMaps;

	// Each period's maps on the picked map, for the time menu.
	const mapsIn = (time: TimeFilterValue) =>
		filterByTime(
			(shownMap === "all" ? maps : maps?.filter((x) => x.Map === shownMap)) ?? NoMaps,
			time,
		);

	// Back lands on the page as it was left, without the entrances of a first visit.
	const [isRestored] = useState(isRestoredEntry);

	// The search box above says what went wrong.
	if (!player && playerQuery.isError) return <h1 className="sr-only">{username}</h1>;

	const retry = () => void mapsQuery.refetch();
	const setVersion = (version: GameVersion) => setFilter({ ...filter, version });
	const isAccountEmpty = isComplete && maps?.length === 0;
	const isBlank = isAccountEmpty || (hasFailed && !maps?.length);

	return (
		// While the player loads, the same page with shapes for their parts, so the card stays put
		// and its figures keep one skeleton until they arrive.
		<div aria-busy={!player || undefined} className="w-full flex flex-col gap-4">
			{/* Said aloud, as the shapes say nothing. */}
			{!player && <output className="sr-only">{t.loading}</output>}
			<div className="flex flex-col gap-2">
				{!player ? (
					<FilterGroupSkeleton />
				) : (
					<FilterGroup
						timeValues={timeValues}
						mapValues={mapValues}
						selectedTime={time}
						selectedMap={map}
						selectedVersion={filter.version}
						onTimeChange={(time) => setFilter({ ...filter, time })}
						onMapChange={(map) => setFilter({ ...filter, map })}
						onVersionChange={setVersion}
						mapsOn={mapsOn}
						mapsIn={mapsIn}
					/>
				)}
				<PlayerCard player={player} version={filter.version} isRestored={isRestored}>
					{player && isAccountEmpty ? (
						<EmptyAccount
							playerId={player.player_id}
							version={filter.version}
							onShow={setVersion}
						/>
					) : isBlank ? (
						// The card keeps its shape when the maps fail: the figures, blank. The alert below says why.
						<MetricBox maps={NoMaps} />
					) : filteredMaps && !isLoading ? (
						<MetricBox maps={filteredMaps} />
					) : (
						<MetricBoxSkeleton />
					)}
				</PlayerCard>
			</div>

			{/* Under the card, whether none of the maps loaded or only the latest. */}
			{hasFailed && (
				<Alert action={{ label: t.retry, onClick: retry }}>
					{maps?.length ? t.partialError(maps.length.toLocaleString(locale)) : t.mapsError}
				</Alert>
			)}

			{player && !isBlank && (
				<>
					<HuntGGWidget />

					<MapHistory
						maps={filteredMaps}
						periodMaps={periodMaps}
						selectedMap={shownMap}
						isLoading={isLoading}
					/>
				</>
			)}
		</div>
	);
};

const EmptyAccount: React.FC<{
	playerId: string;
	version: GameVersion;
	onShow: (version: GameVersion) => void;
}> = ({ playerId, version, onShow }) => {
	const games = usePlayerDetailsQuery(playerId).data?.games;
	const other: GameVersion = version === "cs2" ? "csgo" : "cs2";

	const action = games?.[other] && t.show(gameVersionLabel(other));

	// Says why the card has no figures, with the way on written like every other link.
	return (
		<div className="h-full min-h-40 flex flex-col items-center justify-center gap-4 text-center">
			<p className="text-xl text-balance">{t.noMaps(gameVersionLabel(version))}</p>
			{action && (
				<button type="button" onClick={() => onShow(other)} className={TextLink}>
					{action}
				</button>
			)}
		</div>
	);
};
