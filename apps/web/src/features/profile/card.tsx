import { AsteriskIcon } from "lucide-react";
import { memo, type ReactNode } from "react";
import { Flag } from "~/entities/country";
import type { GameVersion, PlayerMapStats } from "~/entities/match-history";
import { type PlayerResponse, usePlayerDetailsQuery } from "~/entities/player";
import { aggregatePlayerPerformance } from "~/entities/stats";
import { type Level, LevelColor, type MetricType, metricInfo } from "~/features/metrics";
import { cn } from "~/shared/lib/cn";
import { locale, translate } from "~/shared/lib/language";
import {
	FadeImage,
	IconButton,
	Label,
	PhotoLink,
	Skeleton,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "~/shared/ui";

const t = translate({
	en: {
		level: "LVL",
		aboutEstimate: (metric: string) => `About ${metric}`,
		estimate: "Estimated from FACEIT’s data, with a formula fitted to HLTV’s ratings",
	},
	ru: {
		level: "LVL",
		aboutEstimate: (metric: string) => `О показателе ${metric}`,
		estimate: "Оценка по данным FACEIT, по формуле, подобранной на данных HLTV",
	},
});

/**
 * The player's photo and name beside the figures, which come as children. Until the player loads,
 * shapes stand for the photo and name; the figures' box stays the same, so what's in it carries on.
 */
export const PlayerCard: React.FC<{
	player: PlayerResponse | undefined;
	version: GameVersion;
	isRestored: boolean;
	children: ReactNode;
}> = ({ player, version, isRestored, children }) => (
	<div className="grid md:grid-cols-[auto_1fr] bg-primary rounded-xs">
		{player ? (
			<PlayerPhoto player={player} version={version} isRestored={isRestored} />
		) : (
			<PhotoSkeleton />
		)}
		{/* The bars' markers slide on layers as wide as the bar, which reach past it and would widen
		    the page on phones. */}
		<div className="p-6 sm:px-12 sm:py-10 md:h-92 overflow-x-clip">{children}</div>
	</div>
);

const PlayerPhoto: React.FC<{
	player: PlayerResponse;
	version: GameVersion;
	isRestored: boolean;
}> = ({ player, version, isRestored }) => {
	const detailsQuery = usePlayerDetailsQuery(player.player_id);
	const elo = detailsQuery.data?.games[version];
	return (
		<a
			href={`https://www.faceit.com/en/players/${player.nickname}`}
			target="_blank"
			rel="noopener noreferrer"
			className={cn(PhotoLink, CardPhotoClassName)}
		>
			{player.avatar && (
				// Another player's photo is a new image, so the previous one never shows under the new name.
				<FadeImage
					key={player.avatar}
					src={player.avatar}
					alt=""
					isInstant={isRestored}
					className="size-24 shrink-0 rounded-xs md:size-full md:rounded-none object-cover"
				/>
			)}
			{/* Darkest behind the name and light over the rest, so photos stay vivid and a white
				    avatar doesn't glare next to the stats. */}
			<div className="absolute inset-0 bg-linear-to-t from-background/85 via-background/55 via-40% to-background/30 max-md:hidden" />

			<div className="min-w-0 flex flex-col items-start gap-1 md:absolute md:bottom-8 md:w-full md:items-center">
				<h1
					title={player.nickname}
					className="max-w-full text-2xl font-bold text-shadow-image flex items-center gap-2 md:px-4"
				>
					{player.country && <Flag country={player.country} className="w-8 border-card" />}
					{/* Nicknames run to 24 letters with no spaces; the longest wrap rather than lose their end. */}
					<span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere] md:text-center">
						{player.nickname}
					</span>
				</h1>

				{/* The line keeps its place while it loads, so the name above doesn't jump. */}
				<p className="h-5 text-sm text-shadow-image">
					{elo && (
						<span className={cn(!isRestored && "animate-in fade-in-0 duration-160 ease-out")}>
							{/* Written like the tabs' "Maps – 2,617". */}
							{t.level} {elo.skill_level} – {elo.faceit_elo.toLocaleString(locale)} ELO
						</span>
					)}
				</p>
			</div>
		</a>
	);
};

// On a phone, a small square beside the name, drawn sharp; on a computer, the card's left half.
const CardPhotoClassName =
	"relative flex items-center gap-4 p-4 md:block md:p-0 md:h-92 md:aspect-square overflow-hidden border border-primary rounded-t-xs md:rounded-l-xs md:rounded-tr-none";

// The photo, and on a phone the name and level beside it; on a computer they sit over the photo,
// which stands for them.
const PhotoSkeleton: React.FC = () => (
	<div className={CardPhotoClassName}>
		<Skeleton className="size-24 shrink-0 md:size-full md:rounded-none" />
		<div className="flex flex-col gap-1 md:hidden">
			<div className="flex h-8 items-center">
				<Skeleton className="h-6 w-28" />
			</div>
			<div className="flex h-5 items-center">
				<Skeleton className="h-3.5 w-24" />
			</div>
		</div>
	</div>
);

const MetricGridClassName =
	"grid grid-cols-2 sm:grid-cols-3 gap-x-6 sm:gap-x-12 gap-y-10 pb-5 md:h-full md:content-between";

// Memoised, like MapHistory: a filter pick renders the profile once before the stats it selects.
export const MetricBox = memo(function MetricBox({ maps }: { maps: PlayerMapStats[] }) {
	const performance = aggregatePlayerPerformance(maps);
	// With no maps there is nothing to judge, so the values stay blank instead of reading "poor".
	const hasMaps = maps.length > 0;

	return (
		<div className={MetricGridClassName}>
			{CardMetrics.map((type) => (
				<Metric
					key={type}
					type={type}
					value={hasMaps ? performance[type] : null}
					isEstimated={isEstimated(type, maps)}
				/>
			))}
		</div>
	);
});

export const MetricBoxSkeleton: React.FC = () => (
	<div className={MetricGridClassName}>
		{CardMetrics.map((type) => (
			<MetricSkeleton key={type} />
		))}
	</div>
);

// Mirrors a metric's label, value and bar heights, so nothing moves when the numbers arrive.
const MetricSkeleton: React.FC = () => (
	<div className="flex flex-col gap-3">
		<Skeleton className="h-3 my-0.5 w-20" />
		<div className="flex flex-col gap-2">
			<Skeleton className="h-10 sm:h-12 w-24" />
			{/* As tall as a real bar's marker, which makes it look thicker than its 8px track; the
			    negative margin keeps the track's 8px slot. */}
			<Skeleton className="h-3 -my-0.5 w-full" />
		</div>
	</div>
);

const Metric: React.FC<{
	type: CardMetricType;
	value: number | null;
	isEstimated: boolean;
}> = ({ type, value, isEstimated }) => {
	const info = value === null ? null : metricInfo(type, value, CardValueRange[type]);

	return (
		<div className="flex flex-col gap-3 min-w-0">
			<div className="flex items-start">
				<span className={Label}>{MetricLabel[type]}</span>

				{isEstimated && (
					<Tooltip>
						<TooltipTrigger aria-label={t.aboutEstimate(MetricLabel[type])} className={IconButton}>
							<AsteriskIcon className="size-4" />
						</TooltipTrigger>
						<TooltipContent>{t.estimate}</TooltipContent>
					</Tooltip>
				)}
			</div>

			<div className="flex flex-col gap-2">
				{/* Tabular figures, so 1.62 sits exactly over 1.61. */}
				<span
					className={cn(
						"font-bold text-4xl sm:text-5xl tracking-tight tabular-nums",
						!info && "text-muted-foreground",
					)}
				>
					{info?.roundedValueStr ?? "–"}
				</span>
				{/* Moved with transforms, so a filter change slides the bar to its new reading. */}
				<div className="h-2 relative bg-border rounded-xs">
					{info && (
						<>
							<span
								className="absolute top-0 left-0 w-1/3 h-full rounded-xs transition-[transform,background-color,box-shadow] duration-250 ease-out motion-reduce:transition-none"
								style={{
									boxShadow: `0 0 10px 0 ${LevelColor[info.level]}`,
									backgroundColor: LevelColor[info.level],
									transform: `translateX(${LevelStep[info.level] * 100}%)`,
								}}
							/>
							<span
								className="absolute inset-0 transition-transform duration-250 ease-out motion-reduce:transition-none"
								style={{ transform: `translateX(${info.normalizedValue * 100}%)` }}
							>
								<span className="absolute -top-0.5 left-0 w-0.5 h-3 rounded-xs bg-foreground" />
							</span>
							<span
								className="absolute inset-x-0 -bottom-6 transition-transform duration-250 ease-out motion-reduce:transition-none"
								style={{ transform: `translateX(${LevelStep[info.level] * 50}%)` }}
							>
								<span
									className={cn(
										Label,
										"inline-block transition-[transform,color] duration-250 ease-out motion-reduce:transition-none",
									)}
									style={{
										color: LevelColor[info.level],
										transform: `translateX(${LevelStep[info.level] * -50}%)`,
									}}
								>
									{LevelLabel[info.level]}
								</span>
							</span>
						</>
					)}
				</div>
			</div>
		</div>
	);
};

// ── The card's figures ───────────────────────────────────────────────────────────────────────────

type CardMetricType = Exclude<MetricType, "kdDiff">;

const MetricLabel: Record<CardMetricType, string> = {
	rating: "Rating 2.0",
	kd: "K/D",
	dpr: "DPR",
	kast: "KAST %",
	kpr: "KPR",
	adr: "ADR",
};

/** The card's figures, in order. */
const CardMetrics: CardMetricType[] = ["rating", "dpr", "kast", "kd", "adr", "kpr"];

/** Whether a figure is estimated, which an asterisk marks. FACEIT reports ADR since June 2024. */
function isEstimated(type: CardMetricType, maps: { ADR?: string }[]): boolean {
	return type === "rating" || type === "kast" || (type === "adr" && maps.some((x) => !x.ADR));
}

// The card judges averages over many maps, which sit in a narrow band. Each range is about as strict
// as Rating 2.0's: across 363 players of every level (October 2026), each rates 1–7% of them poor
// and 18–28% good.
const CardValueRange: Record<CardMetricType, [number, number]> = {
	rating: [0.5, 1.5],
	kd: [0.3, 1.5],
	dpr: [0.6, 0.9],
	kast: [60, 80],
	kpr: [0.3, 1],
	adr: [40, 105],
};

const LevelLabel: Record<Level, string> = translate({
	en: { poor: "poor", okay: "okay", good: "good" },
	ru: { poor: "слабо", okay: "норма", good: "хорошо" },
});

// Each level's third of the bar, counted from the left.
const LevelStep: Record<Level, number> = {
	poor: 0,
	okay: 1,
	good: 2,
};
