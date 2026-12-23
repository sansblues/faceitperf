import { cn } from "~/shared/lib/cn";

export const Container: React.FC<
	React.PropsWithChildren & {
		className?: string;
	}
> = ({ children, className }) => (
	<div className={cn("w-full max-w-(--breakpoint-md) px-4 sm:px-8 mx-auto", className)}>
		{children}
	</div>
);
