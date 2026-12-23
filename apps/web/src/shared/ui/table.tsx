import type * as React from "react";
import { useEffect, useRef, useState } from "react";

import { cn } from "~/shared/lib/cn";
import { Skeleton } from "./skeleton";

export const Table: React.FC<
	React.ComponentProps<"table"> & {
		/** Names a table that can be wider than the screen, which also lets the keyboard scroll it. */
		label?: string;
	}
> = ({ className, label, ...props }) => {
	// A named table is a stop for the keyboard only while it's wider than the screen, so arrow keys
	// can scroll it; otherwise the stop would do nothing.
	const container = useRef<HTMLDivElement>(null);
	const [canScroll, setCanScroll] = useState(false);
	useEffect(() => {
		const el = container.current;
		if (!el || !label) return;
		const measure = () => setCanScroll(el.scrollWidth > el.clientWidth);
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		if (el.firstElementChild) observer.observe(el.firstElementChild);
		return () => observer.disconnect();
	}, [label]);

	return (
		// Scrolling past the table's edge would otherwise reach the page, where a horizontal swipe means "go back".
		<div
			ref={container}
			// Its own layer, so the pinned names column stays under the sticky header.
			className="relative isolate w-full overflow-x-auto overscroll-x-contain"
			{...(label && { role: "region", "aria-label": label, tabIndex: canScroll ? 0 : undefined })}
		>
			<table
				className={cn(
					"w-full rounded-xs bg-background border-separate border-spacing-0 overflow-hidden tabular-nums",
					className,
				)}
				{...props}
			/>
		</div>
	);
};

export const TableHeader: React.FC<React.ComponentProps<"thead">> = ({ className, ...props }) => (
	<thead
		// Only what sorts lights up in it, not the row.
		className={cn("bg-card [&_tr]:hover:bg-transparent", className)}
		{...props}
	/>
);

export const TableBody: React.FC<React.ComponentProps<"tbody">> = ({ className, ...props }) => (
	<tbody className={cn("[&>tr:last-child>*]:border-b-0", className)} {...props} />
);

export const TableRow: React.FC<React.ComponentProps<"tr">> = ({ className, ...props }) => (
	<tr
		className={cn(
			// Each row draws its own line under its cells: collapsed borders would share it with the
			// next row and leave the table, and everything under it, on half pixels.
			"hover:bg-muted odd:bg-card/50 even:bg-card [&>*]:border-b [&>*]:border-border sm:[&>*]:border-white/8",
			className,
		)}
		{...props}
	/>
);

// On phones, text and spacing shrink a step so a whole table fits the screen, as on HLTV, and the
// column rules hold the narrow columns apart. Wider screens drop them and quiet the headers, so the
// numbers lead.
export const TableHead: React.FC<React.ComponentProps<"th">> = ({ className, ...props }) => (
	<th
		className={cn(
			"text-foreground h-12 px-2 max-sm:px-1 max-sm:text-dense sm:text-sm sm:text-muted-foreground text-left align-middle font-semibold whitespace-nowrap border-r sm:border-r-0 last:border-r-0 border-border",
			className,
		)}
		{...props}
	/>
);

export const TableCell: React.FC<React.ComponentProps<"td">> = ({ className, ...props }) => (
	<td
		className={cn(
			"p-2 max-sm:px-1 max-sm:text-dense align-middle whitespace-nowrap border-r sm:border-r-0 last:border-r-0 border-border",
			className,
		)}
		{...props}
	/>
);

// One line of table text tall, so a skeleton row is exactly as tall as a real one.
export const TableCellSkeleton: React.FC<{ className: string }> = ({ className }) => (
	<div className="h-6 max-sm:h-5 flex items-center">
		<Skeleton className={cn("h-4 mx-auto", className)} />
	</div>
);
