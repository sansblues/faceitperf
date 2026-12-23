import * as TabsPrimitive from "@radix-ui/react-tabs";
import type * as React from "react";

import { cn } from "~/shared/lib/cn";

export const Tabs: React.FC<React.ComponentProps<typeof TabsPrimitive.Root>> = ({
	className,
	...props
}) => <TabsPrimitive.Root className={cn("flex flex-col gap-2", className)} {...props} />;

export const TabsList: React.FC<React.ComponentProps<typeof TabsPrimitive.List>> = ({
	className,
	...props
}) => (
	<TabsPrimitive.List
		className={cn(
			"flex h-12 w-full items-center gap-2 rounded-xs bg-card p-1 text-muted-foreground",
			className,
		)}
		{...props}
	/>
);

export const TabsTrigger: React.FC<React.ComponentProps<typeof TabsPrimitive.Trigger>> = ({
	className,
	...props
}) => (
	<TabsPrimitive.Trigger
		className={cn(
			"flex-1 hover:text-foreground data-[state=active]:text-foreground data-[state=active]:bg-muted data-[state=active]:ring-1 data-[state=active]:ring-inset data-[state=active]:ring-white/15 text-muted-foreground inline-flex h-full tabular-nums items-center justify-center gap-2 rounded-xs px-3 py-2 font-semibold whitespace-nowrap transition-[background-color,box-shadow,color]",
			className,
		)}
		{...props}
	/>
);

export const TabsContent: React.FC<React.ComponentProps<typeof TabsPrimitive.Content>> = ({
	className,
	...props
}) => (
	<TabsPrimitive.Content
		// Every panel here holds links or buttons, so Tab goes straight to those.
		tabIndex={-1}
		className={cn("flex-1 outline-hidden", className)}
		{...props}
	/>
);
