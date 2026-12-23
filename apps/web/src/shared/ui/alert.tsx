import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { TextLink } from "./styles";

/** What went wrong, in red with its icon, and the way to try again, written like every other link. */
export const Alert: React.FC<{
	children: ReactNode;
	action?: { label: string; onClick: () => void };
}> = ({ children, action }) => (
	<p role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 bg-card rounded-xs">
		<span className="inline-flex items-start text-poor">
			<CircleAlert className="size-5 me-2 mt-0.5 shrink-0" />
			{children}
		</span>
		{action && (
			<button type="button" onClick={action.onClick} className={TextLink}>
				{action.label}
			</button>
		)}
	</p>
);
