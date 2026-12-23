import type { ReactNode } from "react";
import { useParams } from "wouter";
import { ProfileSearchForm, RecentPlayers } from "~/features/player-search";
import { Profile } from "~/features/profile";
import { cn } from "~/shared/lib/cn";
import { translate } from "~/shared/lib/language";
import { useDocumentTitle } from "~/shared/lib/use-document-title";
import { Container } from "~/shared/ui";

const t = translate({
	en: {
		heading: (faceit: ReactNode, hltv: ReactNode) => (
			<>
				Your {faceit} stats, {hltv} style.
			</>
		),
	},
	ru: {
		heading: (faceit: ReactNode, hltv: ReactNode) => (
			<>
				Статистика {faceit} в стиле {hltv}.
			</>
		),
	},
});

export const PlayerPage: React.FC = () => {
	const { username } = useParams<{ username: string }>();

	useDocumentTitle(username ?? null);

	return (
		<Container>
			<div className={cn("flex flex-col", username ? "gap-6 sm:gap-8" : "pt-8 sm:pt-12")}>
				<div className="flex flex-col items-center gap-4">
					{!username && <Heading />}
					<ProfileSearchForm initialValue={username ?? ""} />
					<RecentPlayers current={username} />
				</div>

				{username && <Profile key={username} username={username} />}
			</div>
		</Container>
	);
};

const Heading: React.FC = () => (
	<h1 className="text-2xl sm:text-3xl tracking-tight text-center text-balance">
		{t.heading(
			<span className="text-faceit font-semibold">FACEIT</span>,
			<span className="text-hltv font-semibold">HLTV</span>,
		)}
	</h1>
);
