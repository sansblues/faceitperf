import { useState } from "react";
import { cn } from "~/shared/lib/cn";

/**
 * An image that fades in once it has loaded, rather than drawing in line by line or popping in. One
 * the browser already has shows at once, as does any when `isInstant` (Back, where nothing enters).
 */
export const FadeImage: React.FC<
	React.ComponentProps<"img"> & { alt: string; isInstant?: boolean }
> = ({ alt, className, onLoad, isInstant, ...props }) => {
	const [isLoaded, setIsLoaded] = useState(false);

	return (
		<img
			{...props}
			alt={alt}
			ref={(img) => {
				if (img?.complete && img.naturalWidth > 0) setIsLoaded(true);
			}}
			onLoad={(event) => {
				setIsLoaded(true);
				onLoad?.(event);
			}}
			className={cn(
				!isInstant && "transition-opacity duration-250 ease-out",
				!isLoaded && "opacity-0",
				className,
			)}
		/>
	);
};
