import { useEffect, useRef, useState } from "react";
import { cn } from "~/shared/lib/cn";
import { PhotoLink } from "~/shared/ui";

const HuntCampaignId = "6a3af1f0956aac00125af12b";
const HuntRefCode = "FACEITPERF";
const HuntTrackingLink = `https://link.hunt.gg/cf/r/${HuntCampaignId}?ref_code=${HuntRefCode}`;
const HuntIframeSrc = `https://case-ad.hunt.gg?code=${HuntRefCode}&campaign_id=${HuntCampaignId}`;

/**
 * Reports whether the ad iframe failed to render — an adblocker cancelled its request, the
 * host is down, or a blocker collapsed it to zero size. Both checks are event-driven (no
 * timeout), so the banner appears within ms of a block and a slow connection is never
 * wrongly cut off.
 */
function useAdBlocked() {
	const ref = useRef<HTMLIFrameElement>(null);
	const [isBlocked, setIsBlocked] = useState(false);

	useEffect(() => {
		const iframe = ref.current;
		if (!iframe) return;

		let isDone = false;
		const collapseObserver = new ResizeObserver(() => {
			// Blockers that hide the iframe via CSS collapse it to zero size; catch that too.
			if (iframe.clientHeight === 0 || iframe.offsetParent === null) block();
		});

		// Idempotent: the first signal wins and tears down the rest so a detached
		// iframe is never observed after the swap.
		function block() {
			if (isDone) return;
			isDone = true;
			collapseObserver.disconnect();
			setIsBlocked(true);
		}

		// A blocked (or otherwise failed) request rejects almost instantly.
		fetch(HuntIframeSrc, { mode: "no-cors" }).catch(block);
		collapseObserver.observe(iframe);

		return () => {
			isDone = true;
			collapseObserver.disconnect();
		};
	}, []);

	return { ref, isBlocked };
}

export const HuntGGWidget: React.FC = () => {
	const { ref, isBlocked } = useAdBlocked();

	if (isBlocked)
		return (
			<a
				href={HuntTrackingLink}
				target="_blank"
				rel="noopener noreferrer sponsored"
				className={cn(PhotoLink, "w-full")}
			>
				<img
					src="/hunt-banner.webp"
					alt="hunt.gg"
					width={960}
					height={280}
					// The frame's box stays while the picture loads.
					className="w-full h-auto rounded-xs bg-card"
				/>
			</a>
		);

	return (
		<iframe
			ref={ref}
			title="hunt.gg"
			src={HuntIframeSrc}
			loading="lazy"
			className="w-full aspect-[24/7] rounded-xs border-none bg-card"
		/>
	);
};
