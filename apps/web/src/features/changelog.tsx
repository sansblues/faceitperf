import * as DialogPrimitive from "@radix-ui/react-dialog";
import { GiftIcon, XIcon } from "lucide-react";

import ScreenshotMatch from "~/shared/assets/images/screenshots/match.webp";
import ScreenshotProfile from "~/shared/assets/images/screenshots/profile.webp";
import ScreenshotSessions from "~/shared/assets/images/screenshots/sessions.webp";
import ScreenshotSorting from "~/shared/assets/images/screenshots/sorting.webp";
import { cn } from "~/shared/lib/cn";
import { locale, translate } from "~/shared/lib/language";
import { storage } from "~/shared/lib/storage";
import { IconButton } from "~/shared/ui";

export const ChangelogTitle = translate({ en: "What’s new?", ru: "Что нового?" });

const Changelog: Array<{
	/** When it came out, as YYYY-MM-DD; the list shows the month and year. */
	date: string;
	title: string;
	description: string;
	/** The feature as it looked when it came out. A changelog is a record, so past entries keep
	 *  their pictures and facts, and show how the app has grown. */
	image: string;
	/** Its size, so its place is kept while it loads and the entries below stay put. */
	imageSize: [number, number];
}> = [
	{
		date: "2026-12-20",
		title: translate({
			en: "See the maps in each session",
			ru: "Карты в каждой сессии",
		}),
		description: translate({
			en: "Click a session and it opens up to show every map you played in it. Big profiles load about twice as fast now, too.",
			ru: "Нажмите на сессию — откроются все карты, которые вы в ней сыграли. А большие профили теперь грузятся примерно вдвое быстрее.",
		}),
		image: ScreenshotSessions,
		imageSize: [972, 400],
	},
	{
		date: "2026-10-15",
		title: translate({ en: "Match pages, HLTV style", ru: "Матчи в стиле HLTV" }),
		description: translate({
			en: "Every match now shows who topped the kills, ADR and more, with a full scoreboard below and your row highlighted. Profiles load faster as well.",
			ru: "На странице матча теперь видно, кто больше всех убил, у кого лучший ADR и не только, а ниже — полная таблица с вашей строкой. Профили тоже стали грузиться быстрее.",
		}),
		image: ScreenshotMatch,
		imageSize: [980, 380],
	},
	{
		date: "2025-12-23",
		title: translate({
			en: "Find your best and worst maps",
			ru: "Ваши лучшие и худшие карты",
		}),
		description: translate({
			en: "Click a column to sort by it. Sort by rating, for example, and your best maps come out on top.",
			ru: "Нажмите на столбец, чтобы отсортировать по нему. Например, по рейтингу — и лучшие карты окажутся сверху.",
		}),
		image: ScreenshotSorting,
		imageSize: [979, 402],
	},
	{
		date: "2025-11-14",
		title: translate({
			en: "A fresh look, with filters",
			ru: "Новый дизайн и фильтры",
		}),
		description: translate({
			en: "Narrow your stats down by time, map or game version, and each stat tells you if it’s good, okay or poor. Ratings are also closer to HLTV’s now.",
			ru: "Статистику можно отфильтровать по периоду, карте и версии игры, а у каждого показателя видно, хорошо это, норма или слабо. И рейтинги теперь ближе к HLTV.",
		}),
		image: ScreenshotProfile,
		imageSize: [989, 862],
	},
];

const EntryDate = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });

export const ChangelogDialog: React.FC<{
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCloseAutoFocus: (ev: Event) => void;
}> = ({ open, onOpenChange, onCloseAutoFocus }) => (
	<DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
		<DialogPrimitive.Portal>
			{/* The page dims as the dialog grows in, both in 250ms, and both leave in 100ms. */}
			<DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] animate-in fade-in-0 duration-250 ease-out data-[state=closed]:animate-out data-[state=closed]:fill-mode-forwards data-[state=closed]:fade-out-0 data-[state=closed]:duration-100" />
			<DialogPrimitive.Content
				aria-describedby={undefined}
				// Focus starts on the dialog itself rather than its close button, which would otherwise
				// show the keyboard's focus ring to someone who opened it with the mouse.
				onOpenAutoFocus={(ev) => {
					ev.preventDefault();
					(ev.currentTarget as HTMLElement).focus();
				}}
				onCloseAutoFocus={onCloseAutoFocus}
				className="fixed top-1/2 left-1/2 z-50 -translate-1/2 grid grid-rows-[auto_minmax(0,1fr)] gap-4 max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] sm:max-w-120 rounded-xs border border-white/8 bg-card p-6 shadow-float outline-none animate-in fade-in-0 zoom-in-97 duration-250 ease-out data-[state=closed]:animate-out data-[state=closed]:fill-mode-forwards data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-97 data-[state=closed]:duration-100"
			>
				<DialogPrimitive.Title className="flex items-center gap-2 pe-10 text-xl font-semibold">
					<GiftIcon className="size-5" /> {ChangelogTitle}
				</DialogPrimitive.Title>
				<DialogPrimitive.Close className={cn(IconButton, "absolute top-6 right-6 size-7")}>
					<XIcon className="size-5" />
					<span className="sr-only">{translate({ en: "Close", ru: "Закрыть" })}</span>
				</DialogPrimitive.Close>

				{/* A stop for the keyboard, so the arrow keys scroll the entries. It runs to the dialog's edges,
			    so the scrollbar sits at the edge and the entries fade out under the title and at the
			    bottom rather than being cut off. */}
				<div
					// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable to scroll by keyboard
					tabIndex={0}
					className="-mx-6 -mb-6 px-6 pt-4 pb-6 grid gap-8 overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] [mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-24px),transparent)]"
				>
					{Changelog.map((x, index) => (
						<div key={index} className="flex flex-col gap-4">
							<div className="flex flex-col gap-2">
								<p className="text-sm text-muted-foreground">
									{EntryDate.format(new Date(`${x.date}T12:00:00Z`))}
								</p>
								<h3 className="font-semibold text-pretty">{x.title}</h3>
								<p className="text-muted-foreground text-pretty">{x.description}</p>
							</div>
							{/* The heading leads, so the list reads by its headings; the picture then shows what it says. */}
							<img
								src={x.image}
								alt=""
								width={x.imageSize[0]}
								height={x.imageSize[1]}
								className="max-w-full h-auto rounded-xs border border-white/8 bg-card"
							/>
						</div>
					))}
				</div>
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	</DialogPrimitive.Root>
);

// The newest entry lights the help button's dot until the changelog is opened.
const LastSeenDateKey = "changelog/lastSeenDate";

export function hasReadChangelog(): boolean {
	const lastSeenDate = storage.get(LastSeenDateKey);
	// A first visit has nothing new to point at: it starts from today's entries, and the dot comes on
	// for the next one.
	if (lastSeenDate === null) {
		markChangelogAsRead();
		return true;
	}
	return new Date(lastSeenDate) >= new Date(Changelog[0].date);
}

export function markChangelogAsRead() {
	storage.set(LastSeenDateKey, Changelog[0].date);
}
