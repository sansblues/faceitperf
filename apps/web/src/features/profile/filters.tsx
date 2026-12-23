import { ChevronDownIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { type MapId, Maps, mapLabel } from "~/entities/map";
import { type GameVersion, GameVersions, type PlayerMapStats } from "~/entities/match-history";
import { aggregatePlayerPerformance } from "~/entities/stats";
import { roundMetricValue } from "~/features/metrics";
import { assert } from "~/shared/lib/assert";
import { cn } from "~/shared/lib/cn";
import { locale, translate } from "~/shared/lib/language";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
	Outline,
	Skeleton,
} from "~/shared/ui";

const t = translate({
	en: {
		time: "Time",
		map: "Map",
		version: "Version",
		allTime: "All time",
		lastMonth: "Last 30 days",
		lastThreeMonths: "Last 3 months",
		lastSixMonths: "Last 6 months",
		lastTwelveMonths: "Last 12 months",
		allMaps: "All maps",
		maps: "Maps",
		rating: "Rating",
	},
	ru: {
		time: "Период",
		map: "Карта",
		version: "Версия",
		allTime: "Всё время",
		lastMonth: "30 дней",
		lastThreeMonths: "3 месяца",
		lastSixMonths: "6 месяцев",
		lastTwelveMonths: "12 месяцев",
		allMaps: "Все карты",
		maps: "Карты",
		rating: "Rating",
	},
});

const TimeFilterPresets = [
	"lastMonth",
	"lastThreeMonths",
	"lastSixMonths",
	"lastTwelveMonths",
] as const;
type TimeFilterPreset = (typeof TimeFilterPresets)[number];

const TimeFilterPresetStartDate: Record<TimeFilterPreset, (x: Date) => Date> = {
	lastMonth: (x) => before(x, 0, 30),
	lastThreeMonths: (x) => before(x, 3),
	lastSixMonths: (x) => before(x, 6),
	lastTwelveMonths: (x) => before(x, 12),
};

// The same time of day, months and days earlier. A month back from the 31st can land a few days
// into the month, which a period of months doesn't feel.
function before(x: Date, months: number, days = 0): Date {
	const date = new Date(x);
	date.setMonth(date.getMonth() - months, date.getDate() - days);
	return date;
}

export type TimeFilterValue = "all" | TimeFilterPreset | number;

export function timeFilterValues(startDate: Date | null): TimeFilterValue[] {
	const res: TimeFilterValue[] = ["all"];

	if (!startDate) return res;

	const now = new Date();
	for (const preset of TimeFilterPresets) {
		if (startDate > TimeFilterPresetStartDate[preset](now)) continue;
		res.push(preset);
	}

	for (let year = now.getFullYear(); year >= startDate.getFullYear(); year--) res.push(year);

	return res;
}

export function timeFilterStart(value: TimeFilterValue): Date | null {
	if (value === "all") return null;
	if (typeof value === "number") return new Date(value, 0, 1);
	return TimeFilterPresetStartDate[value](new Date());
}

function timeFilterLabel(value: TimeFilterValue): string {
	if (value === "all") return t.allTime;
	if (typeof value === "number") return String(value);
	return t[value];
}

export type MapFilterValue = "all" | MapId;

function mapFilterLabel(value: MapFilterValue): string {
	return value === "all" ? t.allMaps : mapLabel(value);
}

interface FilterState {
	time: TimeFilterValue;
	map: MapFilterValue;
	version: GameVersion;
}

export function filterFromUrl(): FilterState {
	const query = new URLSearchParams(window.location.search);
	const time = query.get("time");

	return {
		time:
			TimeFilterPresets.find((x) => x === time) ??
			(time && Number.isInteger(Number(time)) ? Number(time) : "all"),
		map: Maps.find((x) => x === query.get("map")) ?? "all",
		version: GameVersions.find((x) => x === query.get("version")) ?? "cs2",
	};
}

export function filterToQuery(filter: FilterState): string {
	const query = new URLSearchParams();
	if (filter.time !== "all") query.set("time", String(filter.time));
	if (filter.map !== "all") query.set("map", filter.map);
	if (filter.version !== "cs2") query.set("version", filter.version);

	return query.toString();
}

// Runs over the whole history for every period on offer, so it compares timestamps.
export function filterByTime(maps: PlayerMapStats[], time: TimeFilterValue): PlayerMapStats[] {
	const start = timeFilterStart(time)?.getTime();
	if (start === undefined) return maps;

	const end =
		typeof time === "number" ? new Date(time + 1, 0, 1).getTime() : Number.POSITIVE_INFINITY;
	return maps.filter((x) => {
		const playedAt = Date.parse(x["Created At"]);
		return playedAt >= start && playedAt < end;
	});
}

// The bar and its grid, shared with its skeleton so the two never drift apart.
const FilterBarClassName = "bg-card p-1 rounded-xs";
const FilterGridClassName = "grid grid-cols-[minmax(0,1fr)_auto_auto] sm:grid-cols-3 gap-2";

/** The filters' bar while the player loads: three controls in the bar's own grid. */
export const FilterGroupSkeleton: React.FC = () => (
	<div className={FilterBarClassName}>
		<div className={FilterGridClassName}>
			<Skeleton className="h-10" />
			<Skeleton className="h-10 w-24 sm:w-auto" />
			<Skeleton className="h-10 w-16 sm:w-auto" />
		</div>
	</div>
);

export const FilterGroup: React.FC<{
	timeValues: TimeFilterValue[];
	mapValues: MapFilterValue[];
	selectedTime: TimeFilterValue;
	selectedMap: MapFilterValue;
	selectedVersion: GameVersion;
	onTimeChange: (value: TimeFilterValue) => void;
	onMapChange: (value: MapFilterValue) => void;
	onVersionChange: (value: GameVersion) => void;
	/** The maps of the period each map filter would keep. */
	mapsOn: (map: MapFilterValue) => PlayerMapStats[];
	/** The maps each time filter would keep, on the picked map. */
	mapsIn: (time: TimeFilterValue) => PlayerMapStats[];
}> = ({
	timeValues,
	mapValues,
	selectedTime,
	selectedMap,
	selectedVersion,
	onTimeChange,
	onMapChange,
	onVersionChange,
	mapsOn,
	mapsIn,
}) => (
	// Every value says what it filters ("All time", "All maps"), so no labels take up a line.
	<div className={FilterBarClassName}>
		<div className={FilterGridClassName}>
			<FilterMenu
				label={t.time}
				value={selectedTime}
				values={timeValues}
				valueLabel={timeFilterLabel}
				valueMaps={mapsIn}
				onValueChange={onTimeChange}
			/>
			<FilterMenu
				label={t.map}
				value={selectedMap}
				// The maps played in the period, most played first; ties keep the map pool's order. The picked
				// one stays on the list even with none.
				values={[
					"all",
					...mapValues
						.filter((x) => x !== "all" && (mapsOn(x).length > 0 || x === selectedMap))
						.sort((a, b) => mapsOn(b).length - mapsOn(a).length),
				]}
				valueLabel={mapFilterLabel}
				valueMaps={mapsOn}
				hasRatings
				onValueChange={onMapChange}
			/>
			<FilterMenu
				label={t.version}
				value={selectedVersion}
				values={GameVersions}
				valueLabel={gameVersionLabel}
				onValueChange={onVersionChange}
			/>
		</div>
	</div>
);

export function gameVersionLabel(version: GameVersion): string {
	return version === "cs2" ? "CS2" : "CS:GO";
}

// Worked out only while its menu is open, as rating every option goes over the whole history.
const MapsRating: React.FC<{ maps: PlayerMapStats[] }> = ({ maps }) => {
	const rating = useMemo(() => aggregatePlayerPerformance(maps).rating, [maps]);

	return (
		<span className="w-14 text-right font-semibold">
			<span className="sr-only">{t.rating}: </span>
			{maps.length > 0 ? roundMetricValue("rating", rating) : "–"}
		</span>
	);
};

// A menu rather than a select: a select is modal, and locking the page behind it took up to a
// second to open on phones.
const FilterMenu = <T extends string | number>({
	label,
	value,
	values,
	valueLabel,
	valueMaps,
	hasRatings,
	onValueChange,
}: {
	label: string;
	value: T;
	values: readonly T[];
	valueLabel: (value: T) => string;
	/** The maps an option would keep. Their number shows beside it. */
	valueMaps?: (value: T) => PlayerMapStats[];
	/** Whether their rating shows too. It tells maps apart, but is much the same in every period. */
	hasRatings?: boolean;
	onValueChange: (value: T) => void;
}) => {
	const [isOpen, setIsOpen] = useState(false);
	// Radix opens a menu on pointer down, which on touch also fires when a scroll starts on the
	// button, so a tap opens it on release instead. Holds whether the menu was open when the tap began.
	const tapStart = useRef<boolean | null>(null);
	// Whether the menu closed from a pointer: focus goes back to the button then, but without the
	// keyboard's focus ring.
	const closedByPointer = useRef(false);
	const trigger = useRef<HTMLButtonElement>(null);

	return (
		<DropdownMenu modal={false} open={isOpen} onOpenChange={setIsOpen}>
			<DropdownMenuTrigger asChild>
				<button
					ref={trigger}
					type="button"
					aria-label={`${label}: ${valueLabel(value)}`}
					onPointerDown={(ev) => {
						tapStart.current = ev.pointerType === "mouse" ? null : isOpen;
						if (tapStart.current !== null) ev.preventDefault();
					}}
					onClick={() => {
						if (tapStart.current === null) return;
						setIsOpen(!tapStart.current);
						tapStart.current = null;
					}}
					className={cn(
						Outline,
						"w-full h-10 min-w-0 flex items-center justify-between gap-1 sm:gap-2 px-1.5 sm:px-3 max-sm:text-sm whitespace-nowrap font-semibold",
					)}
				>
					{/* Spelled out: while the history loads, the chosen value may not be on offer yet. */}
					<span className="truncate">{valueLabel(value)}</span>
					<ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="start"
				className="min-w-(--radix-dropdown-menu-trigger-width)"
				onPointerDown={() => {
					closedByPointer.current = true;
				}}
				onKeyDown={() => {
					closedByPointer.current = false;
				}}
				onCloseAutoFocus={(ev) => {
					if (!closedByPointer.current) return;
					ev.preventDefault();
					trigger.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
					closedByPointer.current = false;
				}}
			>
				<DropdownMenuRadioGroup
					value={String(value)}
					onValueChange={(picked) => {
						const pickedValue = values.find((x) => String(x) === picked);
						assert(pickedValue !== undefined);
						onValueChange(pickedValue);
					}}
				>
					{hasRatings && (
						<div
							aria-hidden
							className="flex pt-1 pr-8 pl-2 text-xs text-muted-foreground select-none"
						>
							<span className="ms-auto">{t.maps}</span>
							<span className="w-14 text-right">{t.rating}</span>
						</div>
					)}
					{values.map((x) => (
						<DropdownMenuRadioItem key={x} value={String(x)}>
							{valueLabel(x)}
							{valueMaps && (
								<span className="ms-auto flex ps-6 tabular-nums">
									<span className="text-muted-foreground">
										<span className="sr-only">{t.maps}: </span>
										{valueMaps(x).length.toLocaleString(locale)}
									</span>
									{hasRatings && <MapsRating maps={valueMaps(x)} />}
								</span>
							)}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
