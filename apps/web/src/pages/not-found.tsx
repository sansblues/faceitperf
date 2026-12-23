import { Link } from "wouter";
import { translate } from "~/shared/lib/language";
import { useDocumentTitle } from "~/shared/lib/use-document-title";
import { Container, TextLink } from "~/shared/ui";

const t = translate({
	en: {
		title: "Page not found",
		heading: "This page doesn’t exist.",
		search: "Search for a player",
	},
	ru: {
		title: "Страница не найдена",
		heading: "Такой страницы нет.",
		search: "Найти игрока",
	},
});

/**
 * A missing page: the number alone, in the middle of the screen. It's raised by half the header's
 * height, so it centres on the screen and not on the space below the header. The logo leads home.
 */
export const NotFoundPage: React.FC = () => {
	useDocumentTitle(t.title);

	return (
		<Container className="self-center -translate-y-9 text-center">
			<h1 className="text-8xl leading-none font-bold tracking-tight tabular-nums">
				<span aria-hidden>404</span>
				<span className="sr-only">{t.heading}</span>
			</h1>
		</Container>
	);
};

/**
 * A page that has nothing to show: why, and the way on (by default, the search). It starts where a
 * page's content does.
 */
export const PageMessage: React.FC<{
	heading: string;
	action?: { label: string; onClick: () => void };
}> = ({ heading, action }) => (
	<Container className="flex flex-col items-center gap-4 pt-10 sm:pt-20 text-center">
		<h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-balance">{heading}</h1>
		{action ? (
			<button type="button" onClick={action.onClick} className={TextLink}>
				{action.label}
			</button>
		) : (
			<Link href="/" className={TextLink}>
				{t.search}
			</Link>
		)}
	</Container>
);
