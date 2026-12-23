import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type * as React from "react";
import { createContext, useContext, useState } from "react";

import { cn } from "~/shared/lib/cn";
import { Floating } from "./styles";

export const TooltipProvider: React.FC<React.ComponentProps<typeof TooltipPrimitive.Provider>> = ({
	delayDuration = 300,
	...props
}) => <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;

const TooltipOpenContext = createContext<(open: boolean) => void>(() => {});

export const Tooltip: React.FC<React.ComponentProps<typeof TooltipPrimitive.Root>> = ({
	...props
}) => {
	const [open, setOpen] = useState(false);

	return (
		<TooltipOpenContext.Provider value={setOpen}>
			<TooltipPrimitive.Root open={open} onOpenChange={setOpen} {...props} />
		</TooltipOpenContext.Provider>
	);
};

export const TooltipTrigger: React.FC<React.ComponentProps<typeof TooltipPrimitive.Trigger>> = ({
	className,
	...props
}) => {
	const setOpen = useContext(TooltipOpenContext);

	return (
		<TooltipPrimitive.Trigger
			className={cn("cursor-help", className)}
			// Touch has no hover, and Radix closes a tooltip on click, so a tap opens it instead.
			onClick={(ev) => {
				ev.preventDefault();
				setOpen(true);
			}}
			{...props}
		/>
	);
};

export const TooltipContent: React.FC<React.ComponentProps<typeof TooltipPrimitive.Content>> = ({
	className,
	sideOffset = 4,
	collisionPadding = 8,
	children,
	...props
}) => (
	<TooltipPrimitive.Portal>
		<TooltipPrimitive.Content
			sideOffset={sideOffset}
			collisionPadding={collisionPadding}
			className={cn(
				Floating,
				"data-[state=instant-open]:animate-none w-fit max-w-(--radix-tooltip-content-available-width) origin-(--radix-tooltip-content-transform-origin) px-3 py-1.5 text-xs text-balance",
				className,
			)}
			{...props}
		>
			{children}
		</TooltipPrimitive.Content>
	</TooltipPrimitive.Portal>
);
