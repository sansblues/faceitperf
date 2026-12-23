import type { ReactNode } from "react";
import { clamp } from "~/shared/lib/numbers";

export type MetricType = "rating" | "kd" | "dpr" | "kpr" | "kast" | "adr" | "kdDiff";

type TableMetricType = "rating" | "kdDiff";

// Tables judge a single map, session or match, whose numbers swing far wider.
const TableValueRange: Record<TableMetricType, [number, number]> = {
	rating: [0.5, 1.5],
	kdDiff: [-1, 1],
};

export type Level = "poor" | "okay" | "good";

export function roundMetricValue(type: MetricType, value: number): string {
	if (type === "kdDiff") return String(value);
	return value.toFixed(type === "kast" || type === "adr" ? 1 : 2);
}

export function metricInfo(metric: MetricType, value: number, [min, max]: [number, number]) {
	const roundedValueStr = roundMetricValue(metric, value);
	const roundedValue = Number(roundedValueStr);

	const range = max - min;

	let normalizedValue = clamp((roundedValue - min) / range, 0, 1);
	// Fewer deaths a round is better.
	if (metric === "dpr") normalizedValue = 1 - normalizedValue;

	const level: Level = (() => {
		if (normalizedValue < 1 / 3) return "poor";
		if (normalizedValue < 2 / 3) return "okay";
		return "good";
	})();

	return {
		roundedValueStr,
		normalizedValue,
		level,
	};
}

export const LevelColor: Record<Level, string> = {
	poor: "var(--poor)",
	okay: "var(--okay)",
	good: "var(--good)",
};

// Tables keep an average value neutral: a column full of yellow would shout.
export const PerformanceColor: Record<Level, string> = {
	...LevelColor,
	// The secondary text grey, which stays readable on the highlighted row too.
	okay: "var(--muted-foreground)",
};

export const Performance: React.FC<{
	metric: TableMetricType;
	value: number;
	render?: (value: number) => ReactNode;
}> = ({ metric, value, render }) => {
	const { level, roundedValueStr } = metricInfo(metric, value, TableValueRange[metric]);

	return (
		<span className="font-bold" style={{ color: PerformanceColor[level] }}>
			{render?.(value) ?? roundedValueStr}
		</span>
	);
};
