import * as AvatarPrimitive from "@radix-ui/react-avatar";

import { cn } from "~/shared/lib/cn";

export const Avatar: React.FC<React.ComponentProps<typeof AvatarPrimitive.Root>> = ({
	className,
	...props
}) => (
	<AvatarPrimitive.Root
		className={cn("relative flex aspect-square shrink-0 overflow-hidden rounded-xs", className)}
		{...props}
	/>
);

export const AvatarImage: React.FC<React.ComponentProps<typeof AvatarPrimitive.Image>> = ({
	className,
	...props
}) => (
	<AvatarPrimitive.Image
		// Radix shows it only once it has loaded, so this fades it in on load.
		className={cn("aspect-square size-full animate-in fade-in-0 duration-160 ease-out", className)}
		{...props}
	/>
);

export const AvatarFallback: React.FC<React.ComponentProps<typeof AvatarPrimitive.Fallback>> = ({
	className,
	...props
}) => (
	<AvatarPrimitive.Fallback
		className={cn("bg-muted flex size-full items-center justify-center", className)}
		{...props}
	/>
);
