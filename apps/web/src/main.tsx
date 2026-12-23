import { QueryClientProvider } from "@tanstack/react-query";
import { Component, type PropsWithChildren } from "react";
import { createRoot } from "react-dom/client";
import ReactGA from "react-ga4";
import { PageMessage } from "~/pages/not-found";
import { Routes } from "~/pages/routes";
import { Env } from "~/shared/env";
import { assert } from "~/shared/lib/assert";
import { language, translate } from "~/shared/lib/language";
import { queryClient } from "~/shared/lib/query";
import { TooltipProvider } from "~/shared/ui";
import "~/globals.css";

ReactGA.initialize(Env.VITE_GA_MEASUREMENT_ID);

document.documentElement.lang = language;

const t = translate({
	en: { title: "Something went wrong.", reload: "Reload the page" },
	ru: { title: "Что-то пошло не так.", reload: "Перезагрузить страницу" },
});

// Without it, any render error (Google Translate rewriting the page is a common one) leaves
// a blank screen. React still logs the error itself.
class ErrorBoundary extends Component<PropsWithChildren, { hasError: boolean }> {
	override state = { hasError: false };

	static getDerivedStateFromError() {
		return { hasError: true };
	}

	override render() {
		if (!this.state.hasError) return this.props.children;

		return (
			// With the app gone there's no header above it, so it sits in the middle of the window.
			<div className="flex min-h-dvh items-center">
				<PageMessage
					heading={t.title}
					action={{ label: t.reload, onClick: () => window.location.reload() }}
				/>
			</div>
		);
	}
}

const root = document.getElementById("root");
assert(root);

createRoot(root).render(
	<ErrorBoundary>
		<QueryClientProvider client={queryClient}>
			<TooltipProvider>
				<Routes />
			</TooltipProvider>
		</QueryClientProvider>
	</ErrorBoundary>,
);
