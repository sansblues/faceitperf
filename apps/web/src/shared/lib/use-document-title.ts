import { useEffect } from "react";
import { translate } from "./language";

const SiteTitle = translate({
	en: "faceitperf: your FACEIT stats, HLTV style",
	ru: "faceitperf: статистика FACEIT в стиле HLTV",
});

/** Names the page in its tab; the home page, `null`, goes by the site's own name. */
export const useDocumentTitle = (title: string | null) => {
	useEffect(() => {
		const prev = document.title;
		document.title = title === null ? SiteTitle : `${title} — faceitperf`;
		return () => {
			document.title = prev;
		};
	}, [title]);
};
