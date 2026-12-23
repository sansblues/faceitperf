import { ChevronDownIcon, ChevronUpIcon, InfoIcon } from "lucide-react";
import { memo, type ReactNode, useDeferredValue, useMemo } from "react";
import { Link } from "wouter";
import { mapLabel } from "~/entities/map";
import {
	groupMapsIntoSessions,
	MaxSessionGapHours,
	mapKey,
	mapPerformance,
	type PlayerMapStats,
} from "~/entities/match-history";
import { matchUrl } from "~/entities/player";
import { aggregatePlayerPerformance } from "~/entities/stats";
import { Performance, PerformanceColor, roundMetricValue } from "~/features/metrics";
import { cn } from "~/shared/lib/cn";
import { useHistoryState } from "~/shared/lib/history-state";
import { locale, translate } from "~/shared/lib/language";
import { divide } from "~/shared/lib/numbers";
import {
	Outline,
	StretchedLink,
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
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "~/shared/ui";
import type { MapFilterValue } from "./filters";

const t = translate({
	en: {
		noMaps: "No maps for these filters",
		map: "Map",
		maps: "Maps",
		sessions: "Sessions",
		history: "Match history",
		sessionRule: (hours: number) => `Maps less than ${hours} hours apart count as one session`,
		date: "Date",
		score: "Score",
		today: "Today",
		yesterday: "Yesterday",
		showMore: (count: number) => `Show ${count} more`,
		left: (count: string) => `${count} left`,
	},
	ru: {
		noMaps: "По этим фильтрам карт нет",
		map: "Карта",
		maps: "Карты",
		sessions: "Сессии",
		history: "История матчей",
		sessionRule: (hours: number) =>
			`Карты с разницей меньше ${hours} часов считаются одной сессией`,
		date: "Дата",
		score: "Счёт",
		today: "Сегодня",
		yesterday: "Вчера",
		showMore: (count: number) => `Показать ещё ${count}`,
		left: (count: string) => `осталось ${count}`,
	},
});

export const MapHistory = memo(function MapHistory({
	maps,
	periodMaps,
	selectedMap,
	isLoading,
}: {
	maps: PlayerMapStats[] | null;
	/** The period's maps before the map filter: what was played in one sitting, and what else. */
	periodMaps: PlayerMapStats[] | null;
	selectedMap: MapFilterValue;
	isLoading: boolean;
}) {
	// Sessions are made out before the map filter, which would open gaps in them.
	const sessions = useMemo(() => {
		const all = periodMaps && groupMapsIntoSessions(periodMaps);
		if (!all || selectedMap === "all") return all;
		return all.map((x) => x.filter((map) => map.Map === selectedMap)).filter((x) => x.length > 0);
	}, [periodMaps, selectedMap]);
	const sessionRule = t.sessionRule(MaxSessionGapHours);
	const [tab, setTab] = useHistoryState("historyTab", "maps");
	// The tab lights up on press and the table it shows follows a frame later. Both panels stay
	// mounted, so switching doesn't make Radix measure the freshly inserted table.
	const shownTab = useDeferredValue(tab);

	return (
		<Tabs value={tab} onValueChange={setTab}>
			<h2 className="sr-only">{t.history}</h2>
			<TabsList>
				<TabsTrigger value="maps">
					{t.maps} {maps && !isLoading && `– ${maps.length.toLocaleString(locale)}`}
				</TabsTrigger>

				<TabsTrigger value="sessions" aria-description={sessionRule}>
					{t.sessions} {sessions && !isLoading && `– ${sessions.length.toLocaleString(locale)}`}
					<Tooltip>
						<TooltipTrigger asChild>
							<span>
								<InfoIcon className="size-4 text-muted-foreground" />
							</span>
						</TooltipTrigger>
						<TooltipContent>{sessionRule}</TooltipContent>
					</Tooltip>
				</TabsTrigger>
			</TabsList>

			<TabsContent value="maps" forceMount hidden={shownTab !== "maps"}>
				{shownTab === "maps" && (
					<HistoryTable
						name="maps"
						columns={MapColumns}
						items={maps}
						isLoading={isLoading}
						renderRow={(map) => <MapRow key={mapKey(map)} map={map} />}
					/>
				)}
			</TabsContent>

			<TabsContent value="sessions" forceMount hidden={shownTab !== "sessions"}>
				{shownTab === "sessions" && (
					<HistoryTable
						name="sessions"
						columns={SessionColumns}
						items={sessions}
						isLoading={isLoading}
						renderRow={(session) => <SessionRow key={mapKey(session[0])} session={session} />}
					/>
				)}
			</TabsContent>
		</Tabs>
	);
});

interface Column<T> {
	id: string;
	head: string;
	/**
	 * Its share of the table, on phones and then wider screens. Each clears the column's widest
	 * content in either language, so a sort that brings other rows into view moves no column.
	 */
	width: string;
	/** What the column sorts by. */
	value: (item: T) => number | string;
}

/** A table that sorts by any column, newest first to begin with, and grows as it's scrolled. */
const HistoryTable = <T,>({
	name,
	columns,
	items,
	isLoading,
	renderRow,
}: {
	/** Keeps the sort and the length of each table apart in the page's history entry. */
	name: string;
	columns: Column<T>[];
	items: T[] | null;
	isLoading: boolean;
	renderRow: (item: T) => ReactNode;
}) => {
	const [sort, setSort] = useHistoryState<{ column: string; direction: SortDirection }>(
		`${name}Sort`,
		{ column: columns[0].id, direction: "desc" },
	);
	// The header's arrow flips on press; the rows re-sort a frame later.
	const shownSort = useDeferredValue(sort);

	const sorted = useMemo(() => {
		const column = columns.find((x) => x.id === shownSort.column) ?? columns[0];
		return items && sortBy(items, column.value, shownSort.direction);
	}, [items, columns, shownSort]);

	const [shownCount, setShownCount] = useHistoryState(`${name}Shown`, PageSize);
	const hiddenCount = Math.max((sorted?.length ?? 0) - shownCount, 0);

	return (
		<>
			<Table>
				<TableHeader>
					<TableRow className="[&>th]:text-center">
						{columns.map((x) => {
							const direction = sort.column === x.id ? sort.direction : null;
							return (
								<SortableTableHead
									key={x.id}
									className={x.width}
									direction={direction}
									// Sorts by the column, highest first; a second click flips the order.
									onClick={() =>
										setSort({ column: x.id, direction: direction === "desc" ? "asc" : "desc" })
									}
								>
									{x.head}
								</SortableTableHead>
							);
						})}
					</TableRow>
				</TableHeader>

				<HistoryTableBody
					rows={sorted?.slice(0, shownCount).map(renderRow)}
					isLoading={isLoading}
				/>
			</Table>
			<ShowMore hiddenCount={hiddenCount} onClick={() => setShownCount(shownCount + PageSize)} />
		</>
	);
};

// A map's result, won, lost or not recorded, in its colour.
function resultColor(result: string): string {
	if (result === "1") return PerformanceColor.good;
	if (result === "0") return PerformanceColor.poor;
	return PerformanceColor.okay;
}

const MapColumns: Column<PlayerMapStats>[] = [
	{
		id: "datetime",
		head: t.date,
		width: "w-[22%] sm:w-[30%]",
		value: (x) => Date.parse(x["Created At"]),
	},
	{ id: "map", head: t.map, width: "w-[20%] sm:w-[10%]", value: (x) => mapLabel(x.Map) },
	{ id: "score", head: t.score, width: "w-[14%] sm:w-[15%]", value: roundMargin },
	{
		id: "kd-diff",
		head: "K–D",
		width: "w-[16%] sm:w-[15%]",
		value: (x) => Number(x.Kills) - Number(x.Deaths),
	},
	{
		id: "kd",
		head: "K/D",
		width: "w-[12%] sm:w-[15%]",
		value: (x) => divide(Number(x.Kills), Number(x.Deaths)),
	},
	{
		id: "rating",
		head: "Rating",
		width: "w-[16%] sm:w-[15%]",
		value: (x) => mapPerformance(x).rating,
	},
];

// The short style, but with two digits for the year in every language, so phones have room for it.
const DateFormat = new Intl.DateTimeFormat(locale, {
	day: "numeric",
	month: "numeric",
	year: "2-digit",
});
const TimeFormat = new Intl.DateTimeFormat(locale, { timeStyle: "short" });

// How clearly the map was won or lost: 13 / 3 ranks above 13 / 11, and that above any loss.
function roundMargin(map: PlayerMapStats): number {
	return 2 * Number(map["Final Score"]) - Number(map.Rounds);
}

// Phones show the day only, so every column fits; the match page has the time.
const MapDate: React.FC<{ map: PlayerMapStats }> = ({ map }) => {
	const date = new Date(map["Created At"]);

	return (
		<>
			{readableDay(date)}
			<span className="max-sm:hidden">, {TimeFormat.format(date)}</span>
		</>
	);
};

function readableDay(date: Date): string {
	const daysAgo = (days: number) => {
		const day = new Date();
		day.setDate(day.getDate() - days);
		return day.toDateString();
	};
	if (date.toDateString() === daysAgo(0)) return t.today;
	if (date.toDateString() === daysAgo(1)) return t.yesterday;
	return DateFormat.format(date);
}

// The link or button inside is stretched over the row, so a press on it lights the whole row.
const RowOfOneLinkClassName = "relative [&>td]:text-center has-[a:active,button:active]:bg-muted";

const MapRow = memo(function MapRow({
	map,
	isNested = false,
}: {
	map: PlayerMapStats;
	/** Whether it's listed under its session. */
	isNested?: boolean;
}) {
	const performance = mapPerformance(map);

	const scoreColor = resultColor(map.Result);

	return (
		<TableRow
			className={cn(
				RowOfOneLinkClassName,
				isNested && "odd:bg-background even:bg-background hover:bg-muted",
			)}
		>
			<TableCell className="text-muted-foreground">
				{/* The match page highlights the player whose history this row is from. */}
				<Link
					href={matchUrl(map["Match Id"])}
					state={{ fromPlayer: map["Player Id"] }}
					// Stretched over the row, so the whole row opens the match; it's still one link.
					className={cn("text-primary-foreground", StretchedLink)}
				>
					{/* Under its session, whose row has the day. */}
					{isNested ? TimeFormat.format(new Date(map["Created At"])) : <MapDate map={map} />}
				</Link>
			</TableCell>

			<TableCell className="text-muted-foreground">{mapLabel(map.Map)}</TableCell>

			<TableCell style={{ color: scoreColor }}>{ownScoreFirst(map)}</TableCell>

			<TableCell>
				{map.Kills}–{map.Deaths}
			</TableCell>

			<TableCell>{roundMetricValue("kd", performance.kd)}</TableCell>

			<TableCell>
				<Performance metric="rating" value={performance.rating} />
			</TableCell>
		</TableRow>
	);
});

// FACEIT lists the two teams in lobby order, so the player's own score may come second. Written
// "13:9" like the match page, as "/" is the K/D ratio's.
function ownScoreFirst(map: PlayerMapStats): string {
	const scores = map.Score.split(" / ");
	return (scores[1] === map["Final Score"] ? scores.reverse() : scores).join(":");
}

const SessionColumns: Column<PlayerMapStats[]>[] = [
	{
		id: "datetime",
		head: t.date,
		width: "w-[21%] sm:w-[30%]",
		value: (x) => Date.parse(x[0]["Created At"]),
	},
	{ id: "maps", head: t.maps, width: "w-[15%] sm:w-[10%]", value: (x) => x.length },
	{
		id: "wins",
		head: "W/L",
		width: "w-[15%]",
		value: (x) => x.filter((m) => m.Result === "1").length,
	},
	{
		id: "kd-diff",
		head: "K–D",
		width: "w-[20%] sm:w-[15%]",
		value: (x) => {
			const { kills, deaths } = aggregatePlayerPerformance(x);
			return kills - deaths;
		},
	},
	{
		id: "kd",
		head: "K/D",
		width: "w-[12%] sm:w-[15%]",
		value: (x) => aggregatePlayerPerformance(x).kd,
	},
	{
		id: "rating",
		head: "Rating",
		width: "w-[17%] sm:w-[15%]",
		value: (x) => aggregatePlayerPerformance(x).rating,
	},
];

const SessionRow = memo(function SessionRow({ session }: { session: PlayerMapStats[] }) {
	// Kept with the page in history, so Back reopens it and the restored scroll lands where it was.
	const [isOpen, setIsOpen] = useHistoryState(`session/${mapKey(session[0])}`, false);
	const performance = aggregatePlayerPerformance(session);
	const maps = [...session].reverse();
	const wins = session.filter((x) => x.Result === "1").length;
	const losses = session.filter((x) => x.Result === "0").length;

	return (
		<>
			<TableRow className={RowOfOneLinkClassName}>
				<TableCell className="text-muted-foreground">
					<button
						type="button"
						aria-expanded={isOpen}
						onClick={() => setIsOpen(!isOpen)}
						className={cn("text-primary-foreground", StretchedLink)}
					>
						{/* When the session began; its maps open in the order they were played. */}
						<MapDate map={maps[0]} />
					</button>
				</TableCell>
				<TableCell className="text-muted-foreground">{session.length}</TableCell>
				{/* The tally: a long session's run of results would outgrow the column. The session opens
				    to its maps, each with its result. */}
				<TableCell className="text-muted-foreground">
					<span style={{ color: wins > 0 ? PerformanceColor.good : undefined }}>{wins}</span>–
					<span style={{ color: losses > 0 ? PerformanceColor.poor : undefined }}>{losses}</span>
				</TableCell>

				<TableCell>
					{performance.kills}–{performance.deaths}
				</TableCell>

				<TableCell>{roundMetricValue("kd", performance.kd)}</TableCell>

				<TableCell>
					<Performance metric="rating" value={performance.rating} />
				</TableCell>
			</TableRow>
			{isOpen && maps.map((map) => <MapRow key={mapKey(map)} map={map} isNested />)}
		</>
	);
});

const PageSize = 50;

const ShowMore: React.FC<{ hiddenCount: number; onClick: () => void }> = ({
	hiddenCount,
	onClick,
}) =>
	hiddenCount > 0 && (
		<button
			type="button"
			// The next rows load by themselves as the button comes into view; pressing it still works.
			ref={(button) => {
				if (!button) return;

				const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && onClick(), {
					rootMargin: "200px",
				});
				observer.observe(button);
				return () => observer.disconnect();
			}}
			className={cn(Outline, "w-full h-10 mt-2 font-semibold")}
			onClick={onClick}
		>
			{t.showMore(Math.min(hiddenCount, PageSize))}
			<span className="ms-2 font-normal text-muted-foreground">
				{t.left(hiddenCount.toLocaleString(locale))}
			</span>
		</button>
	);

// ── A table's body: its rows, its skeleton, or why it's empty ────────────────────────────────────

// Rows take the skeleton's place at once: it has their shape, so a fade would only blank it first.
const HistoryTableBody: React.FC<{ rows: ReactNode[] | undefined; isLoading: boolean }> = ({
	rows,
	isLoading,
}) => {
	if (rows === undefined || (rows.length === 0 && isLoading))
		return (
			// Ten empty rows say nothing to a screen reader, so they're left out.
			<TableBody aria-hidden>
				<TableSkeleton />
			</TableBody>
		);

	return (
		<TableBody>
			{rows.length > 0 ? (
				rows
			) : (
				<TableRow>
					<TableCell colSpan={6} className="p-8 text-center text-muted-foreground">
						{t.noMaps}
					</TableCell>
				</TableRow>
			)}
		</TableBody>
	);
};

// Each bar as wide as its column's text, measured on the real rows.
const TableSkeleton: React.FC = () =>
	Array.from({ length: 10 }).map((_, index) => (
		<TableRow key={index}>
			<TableCell>
				<TableCellSkeleton className="w-14 sm:w-36" />
			</TableCell>
			<TableCell>
				<TableCellSkeleton className="w-10 sm:w-12" />
			</TableCell>
			<TableCell>
				<TableCellSkeleton className="w-8 sm:w-10" />
			</TableCell>
			<TableCell>
				<TableCellSkeleton className="w-9 sm:w-12" />
			</TableCell>
			<TableCell>
				<TableCellSkeleton className="w-7 sm:w-9" />
			</TableCell>
			<TableCell>
				<TableCellSkeleton className="w-7 sm:w-9" />
			</TableCell>
		</TableRow>
	));

// ── Sorting ──────────────────────────────────────────────────────────────────────────────────────

type SortDirection = "asc" | "desc";

const SortableTableHead: React.FC<{
	direction: SortDirection | null;
	onClick: () => void;
	children: ReactNode;
	className?: string;
}> = ({ direction, onClick, children, className }) => (
	<TableHead
		// The button inside carries the padding, so the whole cell is clickable.
		className={cn("p-0 max-sm:p-0", className)}
		aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}
	>
		<button
			type="button"
			onClick={onClick}
			className="relative flex h-12 w-full items-center justify-center px-2 max-sm:px-1 hover:bg-muted hover:text-foreground active:bg-muted transition-[background-color,color] -outline-offset-2"
		>
			{children}

			{/* Under the label and out of the flow, so neither the label nor the column moves when it shows. */}
			{direction === "asc" && <ChevronUpIcon className={SortArrowClassName} />}
			{direction === "desc" && <ChevronDownIcon className={SortArrowClassName} />}
		</button>
	</TableHead>
);

const SortArrowClassName = "absolute bottom-0.5 left-1/2 -translate-x-1/2 size-3.5";

// Each item's key is computed once rather than on every comparison: a rating takes real work,
// and the tables re-sort each time more of the history arrives.
function sortBy<T>(items: T[], key: (x: T) => number | string, direction: SortDirection): T[] {
	const sign = direction === "asc" ? 1 : -1;

	return items
		.map((item) => ({ item, key: key(item) }))
		.sort((a, b) =>
			typeof a.key === "number" && typeof b.key === "number"
				? sign * (a.key - b.key)
				: sign * String(a.key).localeCompare(String(b.key)),
		)
		.map((x) => x.item);
}
