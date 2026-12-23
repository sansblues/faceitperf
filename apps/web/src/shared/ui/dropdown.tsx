import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { CheckIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "~/shared/lib/cn";
import { Floating } from "./styles";

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

export const DropdownMenuContent: React.FC<
	React.ComponentProps<typeof DropdownMenuPrimitive.Content>
> = ({ className, sideOffset = 4, collisionPadding = 8, ...props }) => (
	<DropdownMenuPrimitive.Portal>
		<DropdownMenuPrimitive.Content
			sideOffset={sideOffset}
			collisionPadding={collisionPadding}
			className={cn(
				Floating,
				"max-h-(--radix-dropdown-menu-content-available-height) min-w-32 origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto p-1",
				className,
			)}
			{...props}
		/>
	</DropdownMenuPrimitive.Portal>
);

// A row of a menu, lit while the pointer or the keyboard is on it.
const ItemClassName =
	"relative flex cursor-default items-center gap-2 rounded-xs px-2 py-1.5 outline-hidden select-none focus:bg-white/6 active:bg-white/6";

export const DropdownMenuItem: React.FC<
	React.ComponentProps<typeof DropdownMenuPrimitive.Item>
> = ({ className, ...props }) => (
	<DropdownMenuPrimitive.Item className={cn(ItemClassName, className)} {...props} />
);

export const DropdownMenuRadioItem: React.FC<
	React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>
> = ({ className, children, ...props }) => (
	<DropdownMenuPrimitive.RadioItem
		className={cn(ItemClassName, "w-full pr-8", className)}
		{...props}
	>
		<span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
			<DropdownMenuPrimitive.ItemIndicator>
				<CheckIcon className="size-4 text-muted-foreground" />
			</DropdownMenuPrimitive.ItemIndicator>
		</span>
		{children}
	</DropdownMenuPrimitive.RadioItem>
);
