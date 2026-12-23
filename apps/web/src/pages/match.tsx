import { useQuery } from "@tanstack/react-query";
import { HTTPError } from "ky";
import { ArrowUpRightIcon, UsersIcon } from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Link, useParams } from "wouter";
import { Flag } from "~/entities/country";
import { mapLabel, mapPhotoUrl } from "~/entities/map";
import { playerUrl, usePlayerDetailsQuery } from "~/entities/player";
import { aggregatePlayerPerformance, type PlayerPerformance } from "~/entities/stats";
import { Performance, PerformanceColor, roundMetricValue } from "~/features/metrics";
import { api, faceitApi } from "~/shared/api";
import { cn } from "~/shared/lib/cn";
import { useHistoryState } from "~/shared/lib/history-state";
import { locale, translate } from "~/shared/lib/language";
import { toSignedString } from "~/shared/lib/numbers";
import { useDocumentTitle } from "~/shared/lib/use-document-title";
import {
	Alert,
	Avatar,
	AvatarFallback,
	AvatarImage,
	Container,
	FadeImage,
	Label,
	Skeleton,
	SkeletonClassName,
	Table,
	TableBody,
	TableCell,
	TableCellSkeleton,
	TableHead,
	TableHeader,
	TableRow,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	TextLink,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "~/shared/ui";
import { NotFoundPage, PageMessage } from "./not-found";

const t = translate({
	en: {
		match: "Match",
		loading: "Loading the match",
		maps: "Maps",
		bestOf: (count: number) => `Best of ${count}`,
		mapVeto: "Map veto",
		aboutMatch: "About the match",
		veto: "Veto",
		locationVeto: "Location veto",
		location: "Location",
		openOnFaceit: "Open on FACEIT",
		removed: (team: string, entity: string) => `${team} removed ${entity}`,
		picked: (team: string, entity: string) => `${team} picked ${entity}`,
		leftOver: (entity: string) => `${entity} was left over`,
		statsError: "We couldn’t load the stats.",
		outage: "FACEIT isn’t responding. Try again in a minute.",
		retry: "Try again",
		allMaps: "All maps",
		overview: "Overview",
		detailed: "Detailed",
		mostKills: "Most kills",
		highestAdr: "Highest ADR",
		mostAssists: "Most assists",
		mostAwpKills: "Most AWP kills",
		mostFirstKills: "Most first kills",
		bestRating: "Best rating",
		assists: "Assists",
		awpDetail: "kills",
		multi: "Multi",
		multiDetail: "kills",
		utility: "Utility",
		utilityDetail: "damage",
	},
	ru: {
		match: "Матч",
		loading: "Загрузка матча",
		maps: "Карты",
		bestOf: (count: number) => `BO${count}`,
		mapVeto: "Вето карт",
		aboutMatch: "О матче",
		veto: "Вето",
		locationVeto: "Вето локаций",
		location: "Место",
		openOnFaceit: "Открыть на FACEIT",
		removed: (team: string, entity: string) => `${team} убирает ${entity}`,
		picked: (team: string, entity: string) => `${team} выбирает ${entity}`,
		leftOver: (entity: string) => `${entity} остаётся`,
		statsError: "Не удалось загрузить статистику.",
		outage: "FACEIT не отвечает. Попробуйте через минуту.",
		retry: "Попробовать ещё раз",
		allMaps: "Все карты",
		overview: "Обзор",
		detailed: "Подробно",
		mostKills: "Больше всего убийств",
		highestAdr: "Лучший ADR",
		mostAssists: "Больше всего ассистов",
		mostAwpKills: "Больше всего убийств с AWP",
		mostFirstKills: "Больше всего первых убийств",
		bestRating: "Лучший рейтинг",
		assists: "Ассисты",
		awpDetail: "убийства",
		multi: "Мульти",
		multiDetail: "убийства",
		utility: "Урон",
		utilityDetail: "гранатами",
	},
});

// ── The page and its face-off ────────────────────────────────────────────────────────────────────

export const MatchPage: React.FC = () => {
	const { matchId } = useParams<{ matchId: string }>();

	const query = useMatchQuery(matchId);
	const statsQuery = useStatsQuery(matchId);

	// FACEIT has no record of some matches, pro ones most of all, yet still has their stats.
	const match =
		query.data ??
		(query.isError && statsQuery.data ? matchFromStats(matchId, statsQuery.data) : undefined);
	const isPending = query.isPending || (query.isError && statsQuery.isPending);

	useDocumentTitle(
		isFinished(match) ? matchTitle(match, statsQuery.data, statsQuery.isError) : t.match,
	);

	return isPending ? (
		<MatchSkeleton />
	) : // A match that hasn't finished has no results or end time to render.
	isFinished(match) ? (
		<MatchContent key={matchId} match={match} />
	) : query.isError && isOutage(query.error) ? (
		<PageMessage
			heading={t.outage}
			action={{
				label: t.retry,
				onClick: () => {
					void query.refetch();
					void statsQuery.refetch();
				},
			}}
		/>
	) : (
		<NotFoundPage />
	);
};

/** The face-off's grid: two teams around the score, shared by the page and its skeleton. */
const FaceOffClassName =
	"grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6 pt-3 pb-2 sm:pt-8 sm:pb-6";

// The face-off's shape while the match loads: a picture, a name two lines tall and the score at
// their real sizes, so nothing moves when the match arrives.
const MatchSkeleton: React.FC = () => (
	<Container>
		<section aria-busy className={FaceOffClassName}>
			{/* Said aloud, as the shapes say nothing. */}
			<output className="sr-only">{t.loading}</output>
			<TeamSkeleton />
			<Skeleton className="h-12 sm:h-24 w-36 sm:w-72" />
			<TeamSkeleton />
		</section>
	</Container>
);

// The name's first line, in a box as tall as the two lines a real name keeps.
const TeamSkeleton: React.FC = () => (
	<div className="flex min-w-0 flex-col items-center gap-2 sm:gap-3">
		<Skeleton className="size-16 sm:size-26" />
		<div className="h-10 sm:h-14">
			<Skeleton className="h-3.5 my-0.75 sm:h-5 sm:my-1 w-20 sm:w-28" />
		</div>
	</div>
);

const MatchContent: React.FC<{ match: Match }> = ({ match }) => {
	const statsQuery = useStatsQuery(match.match_id);
	// The map whose stats show, by its place in the match, or null for all of them.
	const [mapIndex, setMapIndex] = useHistoryState<number | null>("mapIndex", null);
	const {
		match_id,
		best_of,
		competition_name,
		competition_type,
		teams: { faction1: team1, faction2: team2 },
		voting,
		faceit_url,
		results,
		detailed_results,
		started_at,
		finished_at,
	} = match;

	const score = headlineScore(match, statsQuery.data, statsQuery.isError);
	const maps = statsQuery.data?.rounds;
	// A tournament or a hub is worth naming; matchmaking's queue is the same every time.
	const event = (competition_type !== "matchmaking" && competition_name) || undefined;
	const mapCount = maps?.length ?? (statsQuery.isError ? 0 : (detailed_results?.length ?? 0));

	const { place, isPending: isPlacePending } = usePlace(match_id, voting?.location?.pick?.[0]);
	const start = started_at ? started_at * 1000 : undefined;
	const pickedMap = voting?.map?.pick?.[0];
	// A match of one map is named by it; a series' maps are named by their tiles.
	const onlyMap = best_of === 1 ? (maps?.[0]?.round_stats.Map ?? pickedMap) : undefined;
	// The map behind the page's top stands for the match: its first, known from the vote before the
	// stats. It stays put as a series' maps are picked, which their tiles show.
	const shownMap = maps?.[0]?.round_stats.Map ?? pickedMap;

	return (
		<>
			{shownMap && <MapBackdrop map={shownMap} />}
			<Container>
				<div className="flex flex-col gap-4">
					<h1 className="sr-only">
						{team1.name} {score ? score.join(":") : "vs"} {team2.name}
					</h1>
					<section aria-label={t.match} className={cn(FaceOffClassName, "text-shadow-image")}>
						<HeroTeam team={team1} />
						{/* The colon on the line between the teams, whatever the digits, and lifted to the
						    numbers' middle: drawn for lowercase, it sits low beside them. */}
						<p className="grid grid-cols-[1fr_auto_1fr] items-baseline text-5xl sm:text-8xl leading-none font-bold tracking-tight tabular-nums whitespace-nowrap">
							{score ? (
								<>
									<span
										className="text-end"
										style={{ color: outcomeColor(results.winner === "faction1") }}
									>
										{score[0]}
									</span>
									<span className="relative -top-[0.1em] mx-1.5 sm:mx-3.5 text-muted-foreground">
										:
									</span>
									<span style={{ color: outcomeColor(results.winner === "faction2") }}>
										{score[1]}
									</span>
								</>
							) : (
								// The score's own digits and spacing, unseen, so the teams stay put when it arrives.
								<span
									aria-hidden
									className={cn(SkeletonClassName, "col-span-3 text-transparent text-shadow-none")}
								>
									00<span className="mx-1.5 sm:mx-3.5">:</span>00
								</span>
							)}
						</p>
						<HeroTeam team={team2} />
					</section>

					<MatchFacts
						event={event}
						map={onlyMap}
						bestOf={best_of}
						start={start}
						end={finished_at ? finished_at * 1000 : undefined}
						place={place}
						isPlacePending={isPlacePending}
					/>

					{mapCount > 1 && (
						<MapTiles
							maps={maps}
							mapCount={mapCount}
							bestOf={best_of}
							score={score}
							winner={results.winner}
							team1={team1}
							team2={team2}
							selected={mapIndex}
							onSelect={setMapIndex}
						/>
					)}

					<MatchStats
						matchId={match_id}
						mapIndex={mapIndex}
						team1={team1}
						team2={team2}
						faceitUrl={faceit_url}
					/>

					<Vetoes
						matchId={match_id}
						hasVeto={[voting?.map, voting?.location].some((x) => (x?.entities?.length ?? 0) > 1)}
						team1={team1}
						team2={team2}
						bestOf={best_of}
						playedMaps={maps?.map((x) => x.round_stats.Map)}
						playedCount={best_of > 1 && score ? score[0] + score[1] : undefined}
					/>
				</div>
			</Container>
		</>
	);
};

// A best-of-one ends 1:0 in maps, so its headline shows the rounds of that map instead.
// They come from the stats, which may still be loading.
function headlineScore(
	match: Match,
	stats: StatsResponse | undefined,
	hasNoStats: boolean,
): [number, number] | null {
	const maps: [number, number] = [match.results.score.faction1, match.results.score.faction2];
	if (match.best_of !== 1) return maps;

	const teams = stats?.rounds[0]?.teams;
	if (!teams) return stats || hasNoStats ? maps : null;

	const rounds = (teamId: string) =>
		Number(teams.find((x) => x.team_id === teamId)?.team_stats["Final Score"]);
	return [rounds(match.teams.faction1.faction_id), rounds(match.teams.faction2.faction_id)];
}

/** A match put together from its stats alone, without what they don't tell: when, where, the veto. */
function matchFromStats(matchId: string, { rounds }: StatsResponse): Match | undefined {
	const [teamA, teamB] = rounds[0]?.teams ?? [];
	if (!teamA || !teamB) return undefined;

	const faction = ({ team_id, team_stats }: typeof teamA) => ({
		faction_id: team_id,
		name: team_stats.Team ?? "?",
		avatar: "",
	});
	const mapsWon = (teamId: string) => rounds.filter((x) => x.round_stats.Winner === teamId).length;
	const score = { faction1: mapsWon(teamA.team_id), faction2: mapsWon(teamB.team_id) };

	return {
		match_id: matchId,
		// FACEIT's own figure can be off (4 for a 3:0). The winner's maps tell it, unless it's a draw.
		best_of: Math.max(2 * Math.max(score.faction1, score.faction2) - 1, rounds.length),
		detailed_results: rounds,
		faceit_url: `https://www.faceit.com/{lang}/cs2/room/${matchId}`,
		results: { score, winner: score.faction1 > score.faction2 ? "faction1" : "faction2" },
		status: "FINISHED",
		teams: { faction1: faction(teamA), faction2: faction(teamB) },
	};
}

// The tab says what the headline says.
function matchTitle(match: Match, stats: StatsResponse | undefined, hasNoStats: boolean): string {
	const { faction1, faction2 } = match.teams;
	return `${faction1.name} ${headlineScore(match, stats, hasNoStats)?.join(":") ?? "vs"} ${faction2.name}`;
}

function isFinished(match: Match | undefined): match is Match {
	return match?.status.toUpperCase() === "FINISHED";
}

/** Whether FACEIT failed to answer, as against answering that there's no such match. */
function isOutage(error: unknown): boolean {
	return (
		!(error instanceof HTTPError) || error.response.status >= 500 || error.response.status === 429
	);
}

// ── When and where ───────────────────────────────────────────────────────────────────────────────

// Written out in full where there's room.
const DateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "long" });

const ShortDateWithYearFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

const TimeFormat = new Intl.DateTimeFormat(locale, { timeStyle: "short" });

/** "3:12 – 3:49 AM". Left to itself, the range of a match past midnight would spell out both dates. */
function timeRange(start: number, end: number): string {
	return DateFormat.format(start) === DateFormat.format(end)
		? TimeFormat.formatRange(start, end)
		: `${TimeFormat.format(start)} – ${TimeFormat.format(end)}`;
}

// Teams used to vote on the server, and the vote named it. Since late July 2026 the EU, NA and SEA
// queues assign the server without one, so it's asked from FACEIT's own match API instead.
function usePlace(matchId: string, picked: string | undefined) {
	// Asked only when no vote picked it. A finished match's server never changes, and each ask is a
	// Function request.
	const assignedQuery = useQuery({
		queryKey: ["match", matchId, "server"],
		queryFn: async () =>
			(await api.get<{ location: string }>(`/faceit/location/${matchId}`).json()).location,
		enabled: !picked,
		staleTime: Infinity,
		retry: false,
	});
	const location = picked ?? assignedQuery.data;

	return {
		place: location ? serverLocation(location) : undefined,
		isPending: !location && assignedQuery.isPending,
	};
}

// FACEIT's servers by id, named and flagged as its server votes showed them (gathered from 344
// matches in every region). An assigned server comes as the id alone.
const ServerLocations: Record<string, { name: string; country: string }> = {
	Germany: { name: translate({ en: "Germany", ru: "Германия" }), country: "de" },
	Netherlands: { name: translate({ en: "Netherlands", ru: "Нидерланды" }), country: "nl" },
	France: { name: translate({ en: "France", ru: "Франция" }), country: "fr" },
	UK: { name: translate({ en: "UK", ru: "Великобритания" }), country: "gb" },
	Sweden: { name: translate({ en: "Sweden", ru: "Швеция" }), country: "se" },
	Finland: { name: translate({ en: "Finland", ru: "Финляндия" }), country: "fi" },
	Moscow: { name: translate({ en: "Moscow", ru: "Москва" }), country: "ru" },
	Novosibirsk: { name: translate({ en: "Novosibirsk", ru: "Новосибирск" }), country: "ru" },
	Yekaterinburg: { name: translate({ en: "Yekaterinburg", ru: "Екатеринбург" }), country: "ru" },
	Vladivostok: { name: translate({ en: "Vladivostok", ru: "Владивосток" }), country: "ru" },
	Kazakhstan: { name: translate({ en: "Kazakhstan", ru: "Казахстан" }), country: "kz" },
	Chicago: { name: translate({ en: "Chicago", ru: "Чикаго" }), country: "us" },
	Dallas: { name: translate({ en: "Dallas", ru: "Даллас" }), country: "us" },
	Denver: { name: translate({ en: "Denver", ru: "Денвер" }), country: "us" },
	SanJose: { name: translate({ en: "San Jose", ru: "Сан-Хосе" }), country: "us" },
	Virginia: { name: translate({ en: "Virginia", ru: "Виргиния" }), country: "us" },
	"ESEA-NewYork": { name: translate({ en: "New York", ru: "Нью-Йорк" }), country: "us" },
	SaoPaulo: { name: translate({ en: "São Paulo", ru: "Сан-Паулу" }), country: "br" },
	BuenosAires: { name: translate({ en: "Buenos Aires", ru: "Буэнос-Айрес" }), country: "ar" },
	Chile: { name: translate({ en: "Santiago", ru: "Сантьяго" }), country: "cl" },
	Sydney: { name: translate({ en: "Sydney", ru: "Сидней" }), country: "au" },
	Singapore: { name: translate({ en: "Singapore", ru: "Сингапур" }), country: "sg" },
};

/** A server id's name and flag. A server FACEIT added since keeps its id, spaced out, and no flag. */
function serverLocation(location: string): { name: string; country: string | null } {
	return (
		ServerLocations[location] ?? {
			name: location.replace(/([a-z])([A-Z])/g, "$1 $2"),
			country: null,
		}
	);
}

/**
 * On what, where and when the match was played, in that order. A phone stacks them in rows built
 * like the tables', each with its main fact at the start and the lesser one at the end; a computer
 * spreads them in even columns under the face-off, as symmetric as it is. The map, or a series'
 * format in its place, is a label; the rest is plain text.
 */
const MatchFacts: React.FC<{
	event: string | undefined;
	map: string | undefined;
	bestOf: number;
	start: number | undefined;
	end: number | undefined;
	place: ReturnType<typeof serverLocation> | undefined;
	isPlacePending: boolean;
}> = ({ event, map, bestOf, start, end, place, isPlacePending }) => {
	const hasWhatAndWhere = Boolean(map || bestOf > 1 || place || isPlacePending);
	if (!hasWhatAndWhere && !event && !start) return null;

	return (
		<section
			aria-label={t.aboutMatch}
			className="flex flex-col overflow-hidden rounded-xs text-sm tabular-nums sm:h-12 sm:flex-row sm:bg-card/50"
		>
			{hasWhatAndWhere && (
				<p className={FactsRowClassName}>
					{map ? (
						<span className={cn(FactsCellClassName, MapNameClassName)}>{mapLabel(map)}</span>
					) : (
						bestOf > 1 && (
							<span className={cn(FactsCellClassName, MapNameClassName)}>{t.bestOf(bestOf)}</span>
						)
					)}
					{place ? (
						<span className={cn(FactsCellClassName, "ms-auto sm:ms-0 gap-2")}>
							{place.country && <Flag country={place.country} isDecorative />}
							<span className="sr-only">{t.location}: </span>
							{place.name}
						</span>
					) : (
						isPlacePending && (
							<span className={cn(FactsCellClassName, "ms-auto sm:ms-0")}>
								<Skeleton className="h-4 my-0.5 w-20" />
							</span>
						)
					)}
				</p>
			)}
			{/* A tournament's name can be long: two lines on a phone, the widest column on a computer. */}
			{event && (
				<p className={cn(FactsRowClassName, "whitespace-normal")}>
					<span title={event} className={cn(FactsCellClassName, "min-w-0 sm:flex-3")}>
						<span className="line-clamp-2 sm:line-clamp-1">{event}</span>
					</span>
				</p>
			)}
			{start && (
				<p className={FactsRowClassName}>
					{/* The clock times are a hover or a tap away; the history lists the match by its end. */}
					<Tooltip>
						<TooltipTrigger className={FactsCellClassName}>
							<time dateTime={new Date(start).toISOString()}>
								<span className="max-sm:hidden">{DateFormat.format(start)}</span>
								<span className="sm:hidden">{ShortDateWithYearFormat.format(start)}</span>
							</time>
						</TooltipTrigger>
						<TooltipContent>
							{end ? timeRange(start, end) : TimeFormat.format(start)}
						</TooltipContent>
					</Tooltip>
					{end && end > start && (
						<span className={cn(FactsCellClassName, "ms-auto sm:ms-0")}>
							{duration(end - start)}
						</span>
					)}
				</p>
			)}
		</section>
	);
};

// On a phone, the tables' own striped rows; on a computer the rows step aside, and each fact
// becomes a column of its own.
const FactsRowClassName =
	"flex items-center gap-2 px-4 py-2 max-sm:text-dense whitespace-nowrap odd:bg-card/50 even:bg-card border-b border-border last:border-0 sm:contents";

// The divider before each column, in the tables' row lines; the first one's falls just outside
// the bar and is cut off.
const FactsCellClassName =
	"flex items-center sm:relative sm:h-full sm:flex-1 sm:justify-center sm:px-3 sm:before:absolute sm:before:inset-y-3 sm:before:-start-px sm:before:w-px sm:before:bg-white/8";

const MinutesFormat = new Intl.NumberFormat(locale, {
	style: "unit",
	unit: "minute",
	unitDisplay: "short",
});

const HoursFormat = new Intl.NumberFormat(locale, {
	style: "unit",
	unit: "hour",
	unitDisplay: "short",
});

function duration(ms: number): string {
	const minutes = Math.round(ms / 60_000);
	const hours = Math.floor(minutes / 60);
	return hours
		? `${HoursFormat.format(hours)} ${MinutesFormat.format(minutes % 60)}`
		: MinutesFormat.format(minutes);
}

// ── A series' maps, and the map's photo ──────────────────────────────────────────────────────────

function mapScore(map: MatchMap, team1: Team, team2: Team): [string, string] {
	const score = (team: Team) =>
		map.teams.find((x) => x.team_id === team.faction_id)?.team_stats["Final Score"] || "–";
	return [score(team1), score(team2)];
}

/** The maps of a series with their scores. Picking one shows its stats alone. */
const MapTiles: React.FC<{
	// Missing while they load.
	maps: MatchMap[] | undefined;
	mapCount: number;
	bestOf: number;
	score: [number, number] | null;
	winner: Faction;
	team1: Team;
	team2: Team;
	selected: number | null;
	onSelect: (index: number | null) => void;
}> = ({ maps, mapCount, bestOf, score, winner, team1, team2, selected, onSelect }) => (
	// biome-ignore lint/a11y/useSemanticElements: a fieldset can't be a grid in every browser
	<div
		role="group"
		aria-label={t.maps}
		style={{ "--tiles": mapCount + 1 } as CSSProperties}
		className={cn(
			"grid gap-2 sm:grid-cols-[repeat(var(--tiles),minmax(0,1fr))]",
			mapCount === 3 ? "grid-cols-2" : "grid-cols-3",
			// Five tiles would leave a hole in two rows of three.
			mapCount === 4 && "max-sm:*:first:col-span-2",
		)}
	>
		<MapTile
			label={`${t.allMaps} ${score?.join(":") ?? ""}, ${t.bestOf(bestOf)}`}
			name={t.allMaps}
			scores={score}
			winner={winner === "faction1" ? 0 : 1}
			isSelected={selected === null}
			onSelect={() => onSelect(null)}
		/>
		{Array.from({ length: mapCount }).map((_, index) => {
			const played = maps?.[index];
			if (!played) return <Skeleton key={index} className="h-28 sm:h-30" />;

			const map = played.round_stats.Map;
			const scores = mapScore(played, team1, team2);

			return (
				<MapTile
					key={index}
					label={`${mapLabel(map)} ${scores.join(":")}`}
					map={map}
					name={mapLabel(map)}
					scores={scores}
					winner={played.round_stats.Winner === team1.faction_id ? 0 : 1}
					isSelected={selected === index}
					onSelect={() => onSelect(index)}
				/>
			);
		})}
	</div>
);

const MapTile: React.FC<{
	label: string;
	map?: string;
	name: string;
	scores: [ReactNode, ReactNode] | null;
	winner: 0 | 1;
	isSelected: boolean;
	onSelect: () => void;
}> = ({ label, map, name, scores, winner, isSelected, onSelect }) => (
	<button
		type="button"
		aria-label={label}
		aria-pressed={isSelected}
		onClick={onSelect}
		// Picked, it's in colour and framed in white; the rest wait in grey, and hover only brightens
		// them, so colour always means the pick. Only the photo dims, so the scores stay readable. The
		// frame is a layer of its own, as the picture would cover the button's own ring.
		className={cn(
			"group relative isolate flex h-28 sm:h-30 flex-col items-center justify-center gap-1 overflow-hidden rounded-xs tabular-nums text-shadow-image transition-[background-color] after:pointer-events-none after:absolute after:inset-0 after:rounded-xs after:ring-2 after:ring-inset after:ring-foreground after:opacity-0 after:transition-opacity aria-pressed:after:opacity-100",
			map ? "bg-card" : "bg-card aria-pressed:bg-muted",
		)}
	>
		{map && (
			<MapPicture
				map={map}
				className={cn(
					"-z-1 transition-[filter] group-hover:brightness-45",
					PhotoDim,
					"group-aria-pressed:grayscale-0 group-aria-pressed:saturate-90 group-aria-pressed:brightness-60",
				)}
			/>
		)}
		<span className={MapNameClassName}>{name}</span>
		<span className="text-2xl leading-7 font-bold">
			{scores ? (
				<>
					<span style={{ color: outcomeColor(winner === 0) }}>{scores[0]}</span>
					<span className="text-muted-foreground">:</span>
					<span style={{ color: outcomeColor(winner === 1) }}>{scores[1]}</span>
				</>
			) : (
				<Skeleton className="h-7 w-14" />
			)}
		</span>
	</button>
);

// A map's name is a label, in white wherever it stands for the map.
const MapNameClassName = cn(Label, "text-foreground");

// A map's photo has two looks: grey and dark for one waiting or removed, in colour for one picked
// or played.
const PhotoDim = "grayscale brightness-35";
const PhotoLit = "saturate-90 brightness-60";

/** FACEIT's photo of the map or, for one without, HLTV's banner; a map with neither shows its name alone. */
const MapPicture: React.FC<{ map: string; className: string }> = ({ map, className }) => {
	const [failed, setFailed] = useState(0);
	const src = [mapPhotoUrl(map), `/hltv/maps/${map.slice(3)}.png`].filter((x) => x)[failed];

	return (
		src && (
			<FadeImage
				key={src}
				src={src}
				alt=""
				onError={() => setFailed(failed + 1)}
				className={cn("absolute inset-0 size-full object-cover", className)}
			/>
		)
	);
};

/** The photo of the map, blurred, behind the top of the page and fading into it. */
const MapBackdrop: React.FC<{ map: string }> = ({ map }) => {
	const [failed, setFailed] = useState<string | null>(null);
	const src = mapPhotoUrl(map);
	if (!src || failed === src) return null;

	return (
		<div
			aria-hidden
			// Placed against the page, under the site's header (h-18 in layout.tsx), as wide as the window.
			className="pointer-events-none absolute inset-x-0 top-18 -z-1 h-105 sm:h-140 overflow-hidden"
		>
			<FadeImage
				key={src}
				src={src}
				alt=""
				onError={() => setFailed(src)}
				className="size-full scale-105 object-cover object-[center_40%] blur-[2px] saturate-90 brightness-52"
			/>
			<div className="absolute inset-0 bg-linear-to-t from-background from-[2%] via-background/55 to-background/25" />
		</div>
	);
};

// ── The veto ─────────────────────────────────────────────────────────────────────────────────────

// FACEIT holds a veto only when more than one option was in the pool; matchmaking often
// picks the map itself. Asking anyway costs a Function request, and those are capped daily.
// Like HLTV, a match without a veto shows nothing in its place.
const Vetoes: React.FC<{
	matchId: string;
	hasVeto: boolean;
	team1: Team;
	team2: Team;
	bestOf: number;
	/** The maps the stats have, once they've loaded. */
	playedMaps: string[] | undefined;
	/** In a series, how many maps the score says were played: all there is when the stats fail. */
	playedCount: number | undefined;
}> = ({ matchId, hasVeto, team1, team2, bestOf, playedMaps, playedCount }) => {
	const { data } = useVetoProcessQuery(matchId, hasVeto);
	const vetoOf = (type: VetoTicket["entity_type"]) => {
		const veto = data?.payload.tickets.find((x) => x.entity_type === type);
		return veto && veto.entities.length > 1 ? veto : undefined;
	};
	const maps = vetoOf("map");
	const places = vetoOf("location");
	const teamOf = (x: VetoOption) => (x.selected_by === "faction1" ? team1 : team2);

	if (!maps && !places) return null;

	return (
		<section className="mt-4 flex flex-col gap-3">
			<h2 className={Label}>{t.veto}</h2>
			{maps && (
				<MapStrip
					veto={maps}
					teamOf={teamOf}
					isSeries={bestOf > 1}
					playedMaps={playedMaps}
					playedCount={playedCount}
				/>
			)}
			{places && (
				<ol
					aria-label={t.locationVeto}
					className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"
				>
					{places.entities.map((x, index, { length }) => {
						const isKept = isChosen(places.entities, index);
						const team = teamOf(x);
						const { name, country } = serverLocation(x.guid);

						return (
							<li
								key={x.guid}
								className={cn(
									"inline-flex items-center gap-2",
									isKept ? "font-semibold" : "text-muted-foreground",
								)}
							>
								<span className="sr-only">{vetoSentence(places.entities, index, team, name)}</span>
								<span aria-hidden className="inline-flex items-center gap-2">
									{index < length - 1 && <VetoTeam team={team} />}
									{isKept && country && <Flag country={country} isDecorative />}
									<span className={cn(!isKept && StruckClassName)}>{name}</span>
								</span>
							</li>
						);
					})}
				</ol>
			)}
		</section>
	);
};

type VetoOption = VetoTicket["entities"][number];

// The option left over is played, as is any a team picked; the rest were removed.
const isChosen = (options: VetoOption[], index: number) =>
	index === options.length - 1 || options[index].status === "pick";

// One step of a veto as a screen reader says it.
function vetoSentence(options: VetoOption[], index: number, team: Team, name: string) {
	if (index === options.length - 1) return t.leftOver(name);
	return isChosen(options, index) ? t.picked(team.name, name) : t.removed(team.name, name);
}

// Struck through in its own grey: red would read as a lost round.
const StruckClassName = "line-through";

/**
 * The map pool in the order the teams went through it. A removed map is a slim grey slice with the
 * remover's picture; a chosen one is wide, in colour if it was played, and numbered in a series.
 */
const MapStrip: React.FC<{
	veto: VetoTicket;
	teamOf: (x: VetoOption) => Team;
	isSeries: boolean;
	playedMaps: string[] | undefined;
	playedCount: number | undefined;
}> = ({ veto, teamOf, isSeries, playedMaps, playedCount }) => {
	const chosenCount = veto.entities.filter((_, index) => isChosen(veto.entities, index)).length;
	let order = 0;

	return (
		<ol aria-label={t.mapVeto} className="flex h-24 sm:h-30 gap-0.5 overflow-hidden rounded-xs">
			{veto.entities.map((x, index, { length }) => {
				const isLast = index === length - 1;
				const chosen = isChosen(veto.entities, index);
				if (chosen) order++;
				// The stats say which maps were played; without them, the score says how many.
				const played =
					chosen &&
					(playedMaps
						? playedMaps.includes(x.guid)
						: playedCount === undefined || order <= playedCount);
				const team = teamOf(x);
				const name = mapLabel(x.guid);

				return (
					<li
						key={x.guid}
						className={cn(
							"relative isolate min-w-0 overflow-hidden bg-card",
							chosen
								? chosenCount > 1
									? "flex-[2.4] sm:flex-[2.6]"
									: "flex-3 sm:flex-4"
								: "flex-1",
						)}
					>
						<span className="sr-only">{vetoSentence(veto.entities, index, team, name)}</span>
						<MapPicture map={x.guid} className={cn("-z-1", played ? PhotoLit : PhotoDim)} />
						<div className="absolute inset-0 -z-1 bg-linear-to-t from-background/70 to-transparent to-60%" />
						<div
							aria-hidden
							className="absolute inset-1.5 sm:inset-2 flex flex-col items-start justify-between"
						>
							<div className="flex w-full items-start justify-between gap-1">
								{isLast ? <span /> : <VetoTeam team={team} />}
								{chosen && isSeries && (
									<span className="text-xs font-semibold tabular-nums">{order}</span>
								)}
							</div>
							<span
								className={cn(
									MapNameClassName,
									"max-w-full truncate text-shadow-image",
									!played && "text-muted-foreground",
									!chosen && "[writing-mode:vertical-rl] rotate-180",
								)}
							>
								{name}
							</span>
						</div>
					</li>
				);
			})}
		</ol>
	);
};

// The veto's small team pictures, or for a team without one its first letters, so the two stay
// apart. Matchmaking names every team "team_" and its captain, so the letters come from the captain.
const VetoTeam: React.FC<{ team: Team }> = ({ team }) => (
	<TeamAvatar
		src={team.avatar}
		initials={initials(team.name)}
		className="size-4 sm:size-5 ring-1 ring-white/8"
	/>
);

function initials(name: string) {
	return (
		name
			.replace(/^team_/i, "")
			.replace(/[^\p{L}\p{N}]/gu, "")
			.slice(0, 2) || "?"
	);
}

// ── The players' stats ───────────────────────────────────────────────────────────────────────────

interface PlayerEntry {
	id: string;
	nickname: string;
	performance: PlayerPerformance;
	assists: number;
	details: DetailedStats | null;
}

// What the detailed view adds. FACEIT reports these for CS2 matches only.
interface DetailedStats {
	firstKills: number;
	firstDeaths: number;
	sniperKills: number;
	multiKills: number;
	utilityDamage: number;
}

type PlayerMatchStats =
	StatsResponse["rounds"][number]["teams"][number]["players"][number]["player_stats"];

function buildPlayers(maps: StatsResponse["rounds"], teamId: string): PlayerEntry[] {
	// Each player's maps, in the order the players first appear.
	const byId = new Map<
		string,
		{ nickname: string; maps: (PlayerMatchStats & { Rounds: string; Game: string })[] }
	>();
	for (const map of maps)
		for (const p of map.teams.find((x) => x.team_id === teamId)?.players ?? []) {
			const player = byId.get(p.player_id) ?? { nickname: p.nickname, maps: [] };
			byId.set(p.player_id, player);
			player.maps.push({ ...p.player_stats, Rounds: map.round_stats.Rounds, Game: map.game_id });
		}

	return [...byId]
		.map(([id, { nickname, maps }]) => {
			const sum = (key: keyof PlayerMatchStats) =>
				maps.reduce((total, x) => total + Number(x[key]), 0);

			return {
				id,
				nickname,
				performance: aggregatePlayerPerformance(maps),
				assists: sum("Assists"),
				// Older matches don't record these, and one map without them leaves the total unknown.
				details: maps.every((x) => x["First Kills"] !== undefined)
					? {
							firstKills: sum("First Kills"),
							// Each round's opening duel counts as an entry for both players, so the entries a
							// player didn't win are the rounds they died first.
							firstDeaths: sum("Entry Count") - sum("Entry Wins"),
							sniperKills: sum("Sniper Kills"),
							multiKills:
								sum("Double Kills") +
								sum("Triple Kills") +
								sum("Quadro Kills") +
								sum("Penta Kills"),
							utilityDamage: sum("Utility Damage"),
						}
					: null,
			};
		})
		.sort((a, b) => b.performance.rating - a.performance.rating);
}

type StatsView = "overview" | "detailed";

const MatchStats: React.FC<{
	matchId: string;
	mapIndex: number | null;
	team1: Team;
	team2: Team;
	faceitUrl: string;
}> = ({ matchId, mapIndex, team1, team2, faceitUrl }) => {
	const query = useStatsQuery(matchId);

	const [view, setView] = useHistoryState<StatsView>("statsView", "overview");
	// The player whose history row opened this match, set by that row's link.
	const [fromPlayer] = useHistoryState<string | null>("fromPlayer", null);

	if (query.isPending)
		return (
			// The tabs' own spacing, which the tables sit in once they load.
			<div className="flex flex-col gap-2">
				<RoomLinkRow faceitUrl={faceitUrl} />
				<StatsSkeleton />
			</div>
		);

	if (query.isError)
		return (
			// Spaced like the loading state above, which it replaces.
			<div className="flex flex-col gap-2">
				<RoomLinkRow faceitUrl={faceitUrl} />
				<Alert action={{ label: t.retry, onClick: () => query.refetch() }}>{t.statsError}</Alert>
			</div>
		);

	const maps = mapIndex === null ? query.data.rounds : [query.data.rounds[mapIndex]];
	const players1 = buildPlayers(maps, team1.faction_id);
	const players2 = buildPlayers(maps, team2.faction_id);
	const hasDetails = [...players1, ...players2].every((p) => p.details);
	const shownView = hasDetails ? view : "overview";
	const columns =
		shownView === "detailed"
			? DetailedColumns
			: OverviewColumns.filter((x) => x !== FirstKillsColumn || hasDetails);

	return (
		<div className="flex flex-col gap-4">
			<Tabs value={shownView} onValueChange={(x) => setView(x as StatsView)}>
				<RoomLinkRow faceitUrl={faceitUrl}>
					{hasDetails && (
						<TabsList className="w-auto min-w-0 max-sm:flex-1">
							<TabsTrigger value="overview" className="max-sm:flex-1 sm:w-34 sm:flex-none">
								{t.overview}
							</TabsTrigger>
							<TabsTrigger value="detailed" className="max-sm:flex-1 sm:w-34 sm:flex-none">
								{t.detailed}
							</TabsTrigger>
						</TabsList>
					)}
				</RoomLinkRow>
				<TabsContent value={shownView} className="flex flex-col gap-4">
					<PlayerTable
						team={team1}
						players={players1}
						view={shownView}
						columns={columns}
						highlighted={fromPlayer}
					/>
					<PlayerTable
						team={team2}
						players={players2}
						view={shownView}
						columns={columns}
						highlighted={fromPlayer}
					/>
				</TabsContent>
			</Tabs>

			<Leaders players={[...players1, ...players2]} />
		</div>
	);
};

/** The views of the stats, and across from them the match's room on FACEIT: the page's one way out. */
const RoomLinkRow: React.FC<{ faceitUrl: string; children?: ReactNode }> = ({
	faceitUrl,
	children,
}) => (
	<div className="flex items-center gap-3 sm:gap-4">
		{children}
		<a
			href={faceitUrl.replace("{lang}", "en")}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={t.openOnFaceit}
			className={cn(
				TextLink,
				"ms-auto inline-flex h-12 items-center gap-2 ps-1 whitespace-nowrap font-semibold",
			)}
		>
			{/* Phones have the tabs' width to spare for one word only. */}
			<span className="max-sm:hidden">{t.openOnFaceit}</span>
			<span className="sm:hidden">FACEIT</span>
			<ArrowUpRightIcon className="size-4" />
		</a>
	</div>
);

// HLTV's match leaders. A leader everyone ties at zero (no AWP kills, say) isn't shown.
const LeaderCategories: Array<{
	label: string;
	value: (x: PlayerEntry) => number | undefined;
	format: (value: number) => string;
}> = [
	{ label: t.mostKills, value: (x) => x.performance.kills, format: String },
	{
		label: t.highestAdr,
		value: (x) => x.performance.adr,
		format: (x) => roundMetricValue("adr", x),
	},
	{ label: t.mostAssists, value: (x) => x.assists, format: String },
	{ label: t.mostAwpKills, value: (x) => x.details?.sniperKills, format: String },
	{ label: t.mostFirstKills, value: (x) => x.details?.firstKills, format: String },
	{
		label: t.bestRating,
		value: (x) => x.performance.rating,
		format: (x) => roundMetricValue("rating", x),
	},
];

const Leaders: React.FC<{ players: PlayerEntry[] }> = ({ players }) => {
	const leaders = LeaderCategories.flatMap(({ label, value, format }) => {
		const leader = players.reduce<{ player: PlayerEntry; value: number } | null>((best, player) => {
			const v = value(player);
			return v !== undefined && v > (best?.value ?? 0) ? { player, value: v } : best;
		}, null);
		return leader ? [{ label, text: format(leader.value), player: leader.player }] : [];
	});

	return (
		// Columns follow the number of leaders, so none sits alone in a row.
		<div
			className={cn(
				"grid grid-cols-2 gap-2",
				leaders.length === 4 && "sm:grid-cols-4",
				leaders.length === 5 && "sm:grid-cols-5",
				leaders.length === 6 && "sm:grid-cols-3 md:grid-cols-6",
			)}
		>
			{leaders.map(({ label, text, player }) => (
				<div key={label} className={cn(LeaderTileClassName, "max-sm:odd:last:col-span-2")}>
					{/* A label that wraps pushes nothing down: values and names line up along the row. */}
					<p className={cn(Label, "mb-auto")}>{label}</p>
					<p className="text-xl font-bold tabular-nums">{text}</p>
					<PlayerName id={player.id} nickname={player.nickname} />
				</div>
			))}
		</div>
	);
};

// A leader's tile, shared with its skeleton. Six in a row leave a name little room, so wide screens
// trim the padding: a ten-letter nickname fits whole.
const LeaderTileClassName = "flex flex-col gap-1 min-w-0 p-4 md:p-3 bg-card rounded-xs";

/**
 * Both teams' tables and the leaders, in their own shapes while the stats load: a header and five
 * rows of the overview's columns, and six leader tiles, so the veto below stays where it lands.
 */
const StatsSkeleton: React.FC = () => (
	<div aria-busy className="flex flex-col gap-4">
		{[0, 1].map((team) => (
			<Table key={team}>
				<TableHeader>
					<TableRow>
						<TableHead className="max-sm:w-full max-sm:max-w-0 max-sm:bg-card">
							<div className="flex items-center gap-2">
								<Skeleton className="size-6 sm:size-8 shrink-0" />
								<Skeleton className="h-4 w-24" />
							</div>
						</TableHead>
						{OverviewColumns.map((column, index) => (
							<TableHead key={index} className={columnClassName(column)}>
								<Skeleton className="h-3 w-8 mx-auto" />
							</TableHead>
						))}
					</TableRow>
				</TableHeader>
				<TableBody aria-hidden>
					{[0, 1, 2, 3, 4].map((row) => (
						<TableRow key={row}>
							<TableCell>
								<TableCellSkeleton className="w-20 sm:w-28 mx-0" />
							</TableCell>
							{OverviewColumns.map((column, index) => (
								<TableCell key={index} className={columnClassName(column)}>
									<TableCellSkeleton className="w-8 sm:w-10" />
								</TableCell>
							))}
						</TableRow>
					))}
				</TableBody>
			</Table>
		))}
		<div aria-hidden className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
			{[0, 1, 2, 3, 4, 5].map((tile) => (
				<div key={tile} className={LeaderTileClassName}>
					<Skeleton className="h-3 my-0.5 w-20" />
					<Skeleton className="h-5 my-1 w-12" />
					<Skeleton className="h-4 my-1 w-16" />
				</div>
			))}
		</div>
	</div>
);

const PlayerTable: React.FC<{
	team: Team;
	players: Array<PlayerEntry>;
	view: StatsView;
	/** The same for both teams, so their tables line up. */
	columns: Column[];
	highlighted: string | null;
}> = ({ team, players, view, columns, highlighted }) => {
	// The detailed view's headers don't fit beside names on phones, so it scrolls sideways with the
	// names pinned.
	const nameClassName =
		view === "overview"
			? "max-sm:w-full max-sm:max-w-0"
			: "max-sm:sticky max-sm:left-0 max-sm:z-1 max-sm:min-w-36 max-sm:border-r-0 max-sm:shadow-[inset_-1px_0_0_var(--border)] max-sm:bg-[color-mix(in_srgb,var(--card)_50%,var(--background))] max-sm:[tr:nth-child(even)>&]:bg-card";
	return (
		<Table label={team.name} className={cn(view === "detailed" && "max-sm:overflow-visible")}>
			<TableHeader>
				<TableRow className="[&>th]:text-center">
					<TableHead
						className={cn(nameClassName, "max-sm:bg-card sm:text-base sm:text-foreground")}
					>
						<div className="flex items-center gap-2">
							<TeamAvatar src={team.avatar} className="w-6 sm:w-8" />
							<p className="font-bold text-left max-sm:whitespace-normal max-sm:leading-4 max-sm:line-clamp-2 max-sm:wrap-anywhere">
								{withBreaks(team.name)}
							</p>
						</div>
					</TableHead>
					{columns.map((column, index) => (
						<TableHead key={index} className={columnClassName(column)}>
							{column.head}
						</TableHead>
					))}
				</TableRow>
			</TableHeader>

			<TableBody>
				{players.map((player) => (
					<TableRow
						key={player.id}
						className={cn(
							"[&>td]:text-center",
							// In the profile card's blue-grey, so you find yourself among the ten at a glance.
							player.id === highlighted && "odd:bg-primary even:bg-primary hover:bg-primary",
						)}
					>
						<TableCell
							className={cn(
								nameClassName,
								// The pinned name cell paints its own background on phones.
								player.id === highlighted &&
									view === "detailed" &&
									"max-sm:bg-primary max-sm:[tr:nth-child(even)>&]:bg-primary",
							)}
						>
							<PlayerName id={player.id} nickname={player.nickname} />
						</TableCell>
						{columns.map((column, index) => (
							<TableCell key={index} className={columnClassName(column)}>
								{column.cell(player)}
							</TableCell>
						))}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
};

interface Column {
	head: ReactNode;
	cell: (player: PlayerEntry) => ReactNode;
	/** For a column that gives way on phones. */
	className?: string;
}

const columnClassName = (column: Column) => cn("sm:w-[11%]", column.className);

const KillsDeathsColumn: Column = {
	head: "K–D",
	cell: (x) => `${x.performance.kills}–${x.performance.deaths}`,
};

const DiffColumn: Column = {
	head: "+/−",
	cell: (x) => (
		<Performance
			metric="kdDiff"
			value={x.performance.kills - x.performance.deaths}
			render={toSignedString}
		/>
	),
};

// HLTV's "FK diff": opening duels won minus lost.
const FirstKillsColumn: Column = {
	head: "FK diff",
	// The overview fits phones as long as names aren't cut, so opening duels give way there.
	className: "max-sm:hidden",
	cell: (x) =>
		x.details && (
			<Performance
				metric="kdDiff"
				value={x.details.firstKills - x.details.firstDeaths}
				render={toSignedString}
			/>
		),
};

const AdrColumn: Column = { head: "ADR", cell: (x) => roundMetricValue("adr", x.performance.adr) };

const KastColumn: Column = {
	// The narrowest phones would cut most names short.
	className: "max-xs:hidden",
	head: (
		<>
			KAST<span className="max-sm:hidden"> %</span>
		</>
	),
	cell: (x) => roundMetricValue("kast", x.performance.kast),
};

const RatingColumn: Column = {
	head: "Rating",
	cell: (x) => <Performance metric="rating" value={x.performance.rating} />,
};

const OverviewColumns: Column[] = [
	KillsDeathsColumn,
	DiffColumn,
	FirstKillsColumn,
	AdrColumn,
	KastColumn,
	RatingColumn,
];

// A column head too wide for one line: its name, with what it counts under it.
const StackedColumnHead: React.FC<{ title: string; detail: string }> = ({ title, detail }) => (
	<span className="flex flex-col items-center leading-4">
		{title} <span className="text-xs leading-3.5 font-normal">{detail}</span>
	</span>
);

// The stats the overview leaves out, in the same six columns, so switching views keeps the grid.
const DetailedColumns: Column[] = [
	{ head: t.assists, cell: (x) => x.assists },
	{ head: "FK–FD", cell: (x) => x.details && `${x.details.firstKills}–${x.details.firstDeaths}` },
	{
		head: <StackedColumnHead title="AWP" detail={t.awpDetail} />,
		cell: (x) => x.details?.sniperKills,
	},
	{
		head: <StackedColumnHead title={t.multi} detail={t.multiDetail} />,
		cell: (x) => x.details?.multiKills,
	},
	{
		head: <StackedColumnHead title={t.utility} detail={t.utilityDetail} />,
		cell: (x) => x.details?.utilityDamage,
	},
	RatingColumn,
];

const PlayerName: React.FC<{ id: string; nickname: string }> = ({ id, nickname }) => {
	const details = usePlayerDetailsQuery(id).data;
	const country = details?.country;

	return (
		<div className="flex items-center gap-2 min-w-0">
			{/* The flag's place is kept while the player loads, so the name doesn't slide over. */}
			<span className="w-5 shrink-0">{country && <Flag country={country} />}</span>
			<Link
				// A player renamed since the match is found by their name of today only.
				href={playerUrl(details?.nickname ?? nickname)}
				title={nickname}
				className={cn(TextLink, "min-w-0 truncate font-bold")}
			>
				{nickname}
			</Link>
		</div>
	);
};

// ── A team ───────────────────────────────────────────────────────────────────────────────────────

function outcomeColor(hasWon: boolean): string {
	return hasWon ? PerformanceColor.good : PerformanceColor.poor;
}

// Team names like "team_NaZooie" have no spaces, so a narrow screen would break them
// mid-word. This lets them break after "_" or "-" first.
function withBreaks(name: string): ReactNode[] {
	return name
		.split(/(?<=[_-])/)
		.flatMap((part, index) => (index > 0 ? [<wbr key={index} />, part] : [part]));
}

type Team = Match["teams"][Faction];

const HeroTeam: React.FC<{ team: Team }> = ({ team }) => (
	<div className="flex min-w-0 flex-col items-center gap-2 sm:gap-3">
		<TeamAvatar
			src={team.avatar}
			className="w-16 sm:w-26 shadow-float [&_svg]:size-5 sm:[&_svg]:size-8"
		/>
		<p
			title={team.name}
			// Two lines tall even when one will do, so both teams' pictures sit at the same height.
			className="min-h-[2lh] max-w-full text-center text-sm sm:text-xl font-bold line-clamp-2 wrap-anywhere"
		>
			{withBreaks(team.name)}
		</p>
	</div>
);

const TeamAvatar: React.FC<{ src: string; initials?: string; className?: string }> = ({
	src,
	initials,
	className,
}) => (
	<Avatar className={cn("h-auto", className)}>
		{/* The team's name is written beside it. */}
		<AvatarImage src={src} alt="" />
		{/* Only a slow image shows the placeholder; a quick one never flashes it. */}
		<AvatarFallback delayMs={400} className="text-[9px] font-bold uppercase">
			{initials ?? <UsersIcon className="size-1/2 text-muted-foreground" />}
		</AvatarFallback>
	</Avatar>
);

// ── FACEIT's answers ─────────────────────────────────────────────────────────────────────────────

type VetoTicket = VetoProcessResponse["payload"]["tickets"][number];

// FACEIT calls a match's maps its rounds.
type MatchMap = StatsResponse["rounds"][number];

function useMatchQuery(matchId: string) {
	return useQuery({
		queryKey: ["match", matchId],
		queryFn: () => faceitApi.get<Match>(`matches/${matchId}`).json(),
	});
}

function useVetoProcessQuery(matchId: string, enabled: boolean) {
	return useQuery({
		queryKey: ["match", matchId, "veto"],
		queryFn: () => api.get<VetoProcessResponse>(`/faceit/veto/${matchId}`).json(),
		enabled,
	});
}

function useStatsQuery(matchId: string) {
	return useQuery({
		queryKey: ["match", matchId, "stats"],
		queryFn: () => faceitApi.get<StatsResponse>(`matches/${matchId}/stats`).json(),
	});
}

type Faction = "faction1" | "faction2";

interface Match {
	best_of: number;
	competition_name?: string;
	competition_type?: string;
	// One entry per map played. Missing from matches of 2016.
	detailed_results?: unknown[];
	faceit_url: string;
	finished_at?: number;
	match_id: string;
	results: { score: Record<Faction, number>; winner: Faction };
	// Missing, like the end, from a match put together from its stats.
	started_at?: number;
	/** "FINISHED", or "finished" for matches of 2016. */
	status: string;
	teams: Record<Faction, { avatar: string; faction_id: string; name: string }>;
	voting?: Partial<Record<"location" | "map", Vote>>;
}

// Votes of 2016 have neither.
interface Vote {
	entities?: { guid: string }[];
	pick?: string[];
}

interface VetoProcessResponse {
	payload: {
		tickets: {
			entities: { guid: string; status: "pick" | "drop"; selected_by: Faction }[];
			entity_type: "location" | "map";
		}[];
	};
}

interface StatsResponse {
	rounds: {
		game_id: string;
		round_stats: { Map: string; Rounds: string; Winner: string };
		teams: {
			team_id: string;
			team_stats: {
				Team?: string;
				"Final Score": string;
			};
			players: {
				player_id: string;
				nickname: string;
				player_stats: {
					Kills: string;
					Deaths: string;
					Assists: string;
					"Triple Kills": string;
					"Quadro Kills": string;
					"Penta Kills": string;
					// ADR and double kills are missing from matches before late June 2024.
					ADR?: string;
					"Double Kills"?: string;
					// The ones below are missing from CS:GO matches.
					"First Kills"?: string;
					"Entry Count"?: string;
					"Entry Wins"?: string;
					"Sniper Kills"?: string;
					"Utility Damage"?: string;
				};
			}[];
		}[];
	}[];
}
