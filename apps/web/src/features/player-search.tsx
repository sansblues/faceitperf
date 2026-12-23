import { CircleAlert, HistoryIcon, UserRoundIcon, XIcon } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "wouter";
import { Flag } from "~/entities/country";
import {
	matchIdFromUrl,
	matchUrl,
	PlayerLookupError,
	playerUrl,
	primePlayer,
	SeveralPlayersError,
	usePlayerQuery,
	useRecentPlayers,
} from "~/entities/player";
import { cn } from "~/shared/lib/cn";
import { translate } from "~/shared/lib/language";
import { Avatar, AvatarFallback, AvatarImage, IconButton, Outline } from "~/shared/ui";

const t = translate({
	en: {
		search: "FACEIT username, FACEIT URL, Steam URL, or Steam ID",
		searchShort: "Username or link",
		clear: "Clear input",
		submit: "Show stats",
		lookupError: "FACEIT isn’t responding. Try again in a minute.",
		offline: "You’re offline.",
		removeRecent: (username: string) => `Remove ${username} from recent players`,
	},
	ru: {
		search: "Ник, ссылка на FACEIT или Steam либо Steam ID",
		searchShort: "Ник или ссылка",
		clear: "Очистить поле",
		submit: "Найти",
		lookupError: "FACEIT не отвечает. Попробуйте через минуту.",
		offline: "Нет подключения к интернету.",
		removeRecent: (username: string) => `Убрать ${username} из недавних`,
	},
});

export const ProfileSearchForm: React.FC<{
	initialValue: string;
}> = ({ initialValue }) => {
	const [search, setSearch] = useState(initialValue);

	const input = search.trim();
	const query = usePlayerQuery(input, false);

	const [location, navigate] = useLocation();
	const openPlayer = useOpenPlayer();
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		setSearch(initialValue);
	}, [initialValue]);

	useEffect(() => {
		if (location !== "/") return;
		inputRef.current?.focus();
	}, [location]);

	const handleSubmit = async (ev: FormEvent<HTMLFormElement>) => {
		ev.preventDefault();

		const matchId = matchIdFromUrl(input);
		if (matchId) return navigate(matchUrl(matchId));

		const { data, isSuccess } = await query.refetch();
		if (!isSuccess) return;

		primePlayer(data);
		// The player already on screen stays as they are, filter included.
		if (location !== playerUrl(data.nickname)) openPlayer(data.nickname);

		// The page stays mounted as the address changes, so the field keeps focus unless told.
		inputRef.current?.blur();
	};

	const onReset = () => {
		setSearch("");
		inputRef.current?.focus();
	};

	// Settled on a player: the field holds the name of the profile on screen, and they exist.
	const isSettled = search === initialValue && initialValue !== "" && !query.isError;
	// The full hint would be cut mid-word in a narrower field.
	const placeholder = useMediaQuery("(min-width: 1024px)") ? t.search : t.searchShort;

	return (
		<search className="w-full flex justify-center">
			<form
				onSubmit={handleSubmit}
				className={cn(
					"group flex flex-col gap-2 w-full max-w-216 transition-[max-width] duration-250 ease-out motion-reduce:transition-none",
					// Settled, it's as wide as a name needs; focused, it widens into a search for the next one.
					isSettled && "max-w-96 focus-within:max-w-216",
				)}
			>
				{/* Its own layer, so the icon draws over the field's blurred surface. */}
				<div className="relative isolate">
					{/* Marks the field as holding the player on screen. Clicked, the field becomes a search, so it
					    leaves at once while the name slides into its place; left untouched, it comes back once the
					    name has made room. */}
					{isSettled && (
						<UserRoundIcon
							aria-hidden
							className="absolute z-1 left-4 top-1/2 -translate-y-1/2 size-5 sm:size-7 text-muted-foreground pointer-events-none transition-opacity duration-160 delay-150 ease-out group-focus-within:opacity-0 group-focus-within:duration-100 group-focus-within:delay-0"
						/>
					)}
					<input
						value={search}
						ref={inputRef}
						onChange={(ev) => setSearch(ev.currentTarget.value)}
						// On a profile, typing replaces the name, so looking up the next player takes no clearing.
						onFocus={(ev) => isSettled && ev.currentTarget.select()}
						placeholder={placeholder}
						aria-label={t.search}
						aria-invalid={query.isError}
						aria-describedby={query.isError ? "search-error" : undefined}
						// The recent players below already offer what the browser would.
						autoComplete="off"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck={false}
						enterKeyHint="search"
						className={cn(
							"w-full text-base sm:text-2xl text-ellipsis placeholder:text-muted-foreground bg-card/50 backdrop-blur-sm border rounded-xs border-white/8 hover:border-white/15 focus-visible:border-primary-foreground/60 outline-none pl-4 pr-36 sm:pr-56 h-13 sm:h-17 transition-[padding,border-color] duration-250 ease-out motion-reduce:transition-none",
							// Settled, the marker takes the start and the clear button alone the end; focused, it
							// makes room for the button again.
							isSettled &&
								"pl-12 sm:pl-15 pr-12 sm:pr-14 group-focus-within:pl-4 group-focus-within:pr-36 sm:group-focus-within:pr-56",
						)}
					/>
					<div className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 sm:gap-2">
						{search && (
							<button
								type="button"
								// Keeps focus in the field, so the form can't resize and move the button mid-click.
								onMouseDown={(ev) => ev.preventDefault()}
								onClick={onReset}
								aria-label={t.clear}
								className={IconButton}
							>
								<XIcon className="size-6 sm:size-8" />
							</button>
						)}
						<button
							type="submit"
							disabled={!input || query.isLoading}
							// The app's one filled button. Like every control, it lights on hover: its edge to 15%
							// white, and 6% white over its fill. Settled, it waits until the field is focused,
							// arriving as the field widens rather than with the first letter typed.
							className={cn(
								"relative inline-flex items-center justify-center whitespace-nowrap rounded-xs bg-primary px-3 sm:px-4 py-2 text-base sm:text-2xl font-semibold ring-1 ring-inset ring-white/8 transition-[box-shadow,scale] hover:ring-white/15 hover:shadow-[inset_0_0_0_100vmax_rgb(255_255_255/0.06)] active:scale-97 disabled:pointer-events-none disabled:opacity-50 animate-in fade-in-0 duration-160 ease-out",
								isSettled && "hidden group-focus-within:inline-flex",
							)}
						>
							<span
								className={cn(
									"transition-opacity duration-160 ease-out",
									query.isLoading && "opacity-0",
								)}
							>
								{t.submit}
							</span>
							{query.isLoading && (
								<span className="absolute inset-0 animate-in fade-in-0 duration-160 ease-out">
									<Spinner />
								</span>
							)}
						</button>
					</div>
				</div>

				{query.error instanceof SeveralPlayersError ? (
					<div className="flex flex-col items-center gap-3 pt-2 animate-in fade-in-0 slide-in-from-top-1 duration-160 ease-out">
						<p id="search-error" role="alert" className="text-center">
							{query.error.message}
						</p>
						<div className="flex flex-wrap justify-center gap-2">
							{query.error.players.map((x) => (
								<PlayerChip key={x.player_id} {...x} />
							))}
						</div>
					</div>
				) : (
					// Offline, the lookup waits for the connection instead of failing, so that's said too.
					(query.error || query.fetchStatus === "paused") && (
						<p
							id="search-error"
							role="alert"
							className="text-poor inline-flex items-start text-left animate-in fade-in-0 slide-in-from-top-1 duration-160 ease-out"
						>
							<CircleAlert className="size-5 me-2 mt-0.5 shrink-0" />
							{query.fetchStatus === "paused"
								? t.offline
								: query.error instanceof PlayerLookupError
									? query.error.message
									: t.lookupError}
						</p>
					)
				)}
			</form>
		</search>
	);
};

// The filter comes along from one player to the next, to compare them on the same terms.
function useOpenPlayer() {
	const [location, navigate] = useLocation();

	return (nickname: string) =>
		navigate(
			playerUrl(nickname) + (location.startsWith("/players/") ? window.location.search : ""),
		);
}

/** A player to open: a recent one, or one of several who share a name and are told apart by flag. */
const PlayerChip: React.FC<{ nickname: string; avatar: string; country?: string }> = ({
	nickname,
	avatar,
	country,
}) => {
	const openPlayer = useOpenPlayer();

	return (
		<button
			type="button"
			onClick={() => openPlayer(nickname)}
			className={cn(Outline, "flex h-10 items-center gap-2 px-3")}
		>
			<Avatar className="size-6">
				{/* The name is written beside it, so the picture is decoration. */}
				<AvatarImage src={avatar} alt="" />
				<AvatarFallback aria-hidden>{nickname[0]}</AvatarFallback>
			</Avatar>
			{country && <Flag country={country} />}
			<span className="max-w-40 truncate text-sm">{nickname}</span>
		</button>
	);
};

function useMediaQuery(query: string): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const list = window.matchMedia(query);
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		},
		() => window.matchMedia(query).matches,
	);
}

/** The players looked up lately. A profile keeps them to one line, and leaves removing them to home. */
export const RecentPlayers: React.FC<{ current: string | undefined }> = ({ current }) => {
	const { players, removePlayer } = useRecentPlayers();

	const others = players.filter((x) => x.nickname.toLowerCase() !== current?.toLowerCase());
	// Only a player who joins the list while it's on screen animates in; the rest are already known.
	const [shownAtMount] = useState(() => new Set(others.map((x) => x.id)));
	if (others.length === 0) return null;

	return (
		<div
			className={cn(
				"flex items-center gap-2",
				current === undefined
					? "flex-wrap justify-center"
					: // Scrolls off the screen's edge once it doesn't fit; the padding keeps focus rings whole.
						"-mx-4 -my-1 max-w-[calc(100%+2rem)] self-center overflow-x-auto overscroll-x-contain px-4 py-1 [scrollbar-width:none] *:shrink-0",
			)}
		>
			<HistoryIcon className="size-4 text-muted-foreground" />
			{others.map((player) => (
				<div
					key={player.id}
					className={cn(
						"group/chip relative",
						!shownAtMount.has(player.id) && "animate-in fade-in-0 zoom-in-97 duration-160 ease-out",
					)}
				>
					<PlayerChip nickname={player.nickname} avatar={player.avatar} />
					{/* Shown on hover; touch has no hover, so it stays visible there. Its tap area reaches up
					    and right, away from the name, so a tap meant for the player doesn't remove them. */}
					{current === undefined && (
						<button
							type="button"
							onClick={() => removePlayer(player.id)}
							aria-label={t.removeRecent(player.nickname)}
							className="absolute -top-2 -right-2 size-5 flex items-center justify-center rounded-full bg-muted border border-white/15 text-muted-foreground hover:text-foreground active:text-foreground opacity-0 group-hover/chip:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 transition-opacity after:absolute after:-top-3 after:-right-3 after:bottom-0 after:left-0"
						>
							<XIcon className="size-3" />
						</button>
					)}
				</div>
			))}
		</div>
	);
};

const SpokeCount = 8;

// Like the iOS indicator: the spokes fade behind the brightest one, and the wheel ticks a spoke at
// a time, which reads as quicker than a smooth spin.
const Spinner: React.FC = () => (
	<output className="w-full h-full flex items-center justify-center">
		<svg
			role="img"
			aria-label={translate({ en: "Loading", ru: "Загрузка" })}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			className="size-6 animate-tick"
		>
			{Array.from({ length: SpokeCount }).map((_, index) => (
				<line
					key={index}
					x1={12}
					y1={2}
					x2={12}
					y2={6}
					transform={`rotate(${index * (360 / SpokeCount)} 12 12)`}
					// Ahead of the brightest spoke (index 0) is the dimmest one: the wheel turns clockwise.
					strokeOpacity={index === 0 ? 1 : index / SpokeCount}
				/>
			))}
		</svg>
	</output>
);
