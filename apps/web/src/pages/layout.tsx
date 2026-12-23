import { CircleQuestionMark, GiftIcon, GlobeIcon, SendIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "wouter";
import {
	ChangelogDialog,
	ChangelogTitle,
	hasReadChangelog,
	markChangelogAsRead,
} from "~/features/changelog";
import { assert } from "~/shared/lib/assert";
import { cn } from "~/shared/lib/cn";
import {
	type Language,
	Languages,
	language,
	switchLanguage,
	translate,
} from "~/shared/lib/language";
import {
	Container,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
	Outline,
} from "~/shared/ui";

const t = translate({
	en: {
		sourceCode: "Source code",
		home: "faceitperf home",
		language: "Language",
		help: "Help",
		contact: "Contact me",
	},
	ru: {
		sourceCode: "Исходный код",
		home: "faceitperf, главная",
		language: "Язык",
		help: "Помощь",
		contact: "Написать мне",
	},
});

// Each language is named in itself, so a visitor finds theirs whatever the page is in.
const LanguageName: Record<Language, string> = {
	en: "English",
	ru: "Русский",
};

/** Every page's frame: the header with the logo and the two menus, and the page below it. */
export const Layout: React.FC<React.PropsWithChildren> = ({ children }) => (
	<div className="flex min-h-dvh flex-col">
		{/* A fixed height keeps the icons on whole pixels, so their strokes stay sharp. Its hairline
		    edge is drawn inside it, so the logo and buttons centre on the same line. */}
		<header className="sticky top-0 z-10 h-18 flex items-center bg-card shadow-[inset_0_-1px_0_rgb(255_255_255/0.08)]">
			<Container>
				{/* The logo in the middle, like the search below it, between the two buttons. */}
				<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
					<div className="justify-self-start">
						<LanguageButton />
					</div>

					<Link to="/" aria-label={t.home} className="transition-opacity active:opacity-70">
						<Logo />
					</Link>

					<div className="justify-self-end">
						<HelpButton />
					</div>
				</div>
			</Container>
		</header>

		{/* Focusable so navigation can move focus to the new page (see Routes). */}
		<main tabIndex={-1} className="grid flex-1 grid-cols-1 py-6 sm:py-8 outline-none">
			{children}
		</main>
	</div>
);

const LanguageButton: React.FC = () => (
	<DropdownMenu>
		<DropdownMenuTrigger asChild>
			<button type="button" title={t.language} className={HeaderButtonClassName}>
				<GlobeIcon className="size-5" />
			</button>
		</DropdownMenuTrigger>

		{/* Each menu keeps to its button's edge of the page. */}
		<DropdownMenuContent align="start">
			<DropdownMenuRadioGroup
				value={language}
				onValueChange={(picked) => {
					const pickedLanguage = Languages.find((x) => x === picked);
					assert(pickedLanguage);
					if (pickedLanguage !== language) switchLanguage(pickedLanguage);
				}}
			>
				{Languages.map((x) => (
					<DropdownMenuRadioItem key={x} value={x} lang={x}>
						{LanguageName[x]}
					</DropdownMenuRadioItem>
				))}
			</DropdownMenuRadioGroup>
		</DropdownMenuContent>
	</DropdownMenu>
);

const HelpButton: React.FC = () => {
	const [isChangelogOpen, setIsChangelogOpen] = useState(false);
	const [hasRead, setHasRead] = useState(hasReadChangelog);
	const buttonRef = useRef<HTMLButtonElement>(null);

	const openChangelog = () => {
		markChangelogAsRead();
		setHasRead(true);
		setIsChangelogOpen(true);
	};

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<button type="button" ref={buttonRef} title={t.help} className={HeaderButtonClassName}>
						<CircleQuestionMark className="size-5" />
						{!hasRead && <NotificationDot />}
					</button>
				</DropdownMenuTrigger>

				<DropdownMenuContent align="end">
					<DropdownMenuItem onClick={openChangelog}>
						<GiftIcon className="size-4" /> {ChangelogTitle}
					</DropdownMenuItem>

					{/* The source is for the few who want it, so it lives here rather than in the header. */}
					<DropdownMenuItem asChild>
						<a
							href="https://github.com/sansblues/faceitperf"
							target="_blank"
							rel="noopener noreferrer"
						>
							<GitHubIcon className="size-4 fill-current" /> {t.sourceCode}
						</a>
					</DropdownMenuItem>

					<DropdownMenuItem asChild>
						<a href="https://t.me/sansblues" target="_blank" rel="noopener noreferrer">
							<SendIcon className="size-4" /> {t.contact}
						</a>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<ChangelogDialog
				open={isChangelogOpen}
				onOpenChange={setIsChangelogOpen}
				// The dialog opens from a menu item that's gone by the time it closes, so focus goes back to
				// the button that opened the menu.
				onCloseAutoFocus={(ev) => {
					ev.preventDefault();
					buttonRef.current?.focus();
				}}
			/>
		</>
	);
};

const NotificationDot: React.FC = () => (
	<div
		aria-hidden
		className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-faceit ring-2 ring-card"
	/>
);

// Language and help: one button each, alike, drawn by its edge. Each stays lit while its menu is open.
const HeaderButtonClassName = cn(
	Outline,
	"relative flex size-10 items-center justify-center text-muted-foreground hover:text-foreground data-[state=open]:text-foreground",
);

// The name as text in Geist. "perf" is set larger so its small letters stand exactly as tall as the
// capitals of "FACEIT" (Geist's capitals are 0.71 of the size, its small letters 0.538): 20px on
// phones, 24px on wide screens. With the line as tall as the font, Geist puts that band at the
// line's middle at any line height; a whole, even line height (28px, 34px) keeps it on whole pixels, so
// centring the logo puts it level with the buttons. "perf" takes no line height of its own, so it
// doesn't push the line taller. The F starts with more empty space than the f ends with, so the logo
// moves left by half the difference to centre its letters rather than its box.
const Logo: React.FC = () => (
	<span className="block font-extrabold whitespace-nowrap text-[calc(20px/0.71)] leading-[28px] sm:text-[calc(24px/0.71)] sm:leading-[34px] -translate-x-[0.0147em]">
		<span className="text-faceit">FACEIT</span>
		<span className="text-hltv text-[calc(0.71em/0.538)] leading-0">perf</span>
	</span>
);

/** GitHub's mark, in the colour of the text around it. */
const GitHubIcon: React.FC<{ className?: string }> = ({ className }) => (
	<svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
		<path d="M12 .5C5.37.5 0 5.78 0 12.292c0 5.211 3.438 9.63 8.205 11.188.6.111.82-.254.82-.567 0-.28-.01-1.022-.015-2.005-3.338.711-4.042-1.582-4.042-1.582-.546-1.361-1.335-1.725-1.335-1.725-1.087-.731.084-.716.084-.716 1.205.082 1.838 1.215 1.838 1.215 1.07 1.803 2.809 1.282 3.495.981.108-.763.417-1.282.76-1.577-2.665-.295-5.466-1.309-5.466-5.827 0-1.287.465-2.339 1.235-3.164-.135-.298-.54-1.497.105-3.121 0 0 1.005-.316 3.3 1.209.96-.262 1.98-.392 3-.398 1.02.006 2.04.136 3 .398 2.28-1.525 3.285-1.209 3.285-1.209.645 1.624.24 2.823.12 3.121.765.825 1.23 1.877 1.23 3.164 0 4.53-2.805 5.527-5.475 5.817.42.354.81 1.077.81 2.182 0 1.578-.015 2.846-.015 3.229 0 .309.21.678.825.56C20.565 21.917 24 17.495 24 12.292 24 5.78 18.627.5 12 .5z" />
	</svg>
);
