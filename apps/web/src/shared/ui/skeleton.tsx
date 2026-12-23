import { cn } from "~/shared/lib/cn";

/**
 * A skeleton's look: grey, showing after a moment, then pulsing; still, for those who'd rather
 * nothing moved. Hidden from screen readers, as the shapes say nothing.
 */
export const SkeletonClassName =
	"rounded-xs bg-muted-foreground/15 animate-skeleton motion-reduce:animate-[skeleton-in_160ms_var(--ease-out)_150ms_backwards]";

/** A grey block in the place and size of something still loading. */
export const Skeleton: React.FC<{ className: string }> = ({ className }) => (
	// A span, so it can stand in for text inside a paragraph.
	<span aria-hidden className={cn("block", SkeletonClassName, className)} />
);
