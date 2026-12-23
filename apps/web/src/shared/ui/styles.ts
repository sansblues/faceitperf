// The few class strings the app reuses beyond its components, each for one kind of thing.

/** Text that goes somewhere or does something, be it a link or a button. */
export const TextLink =
	"text-primary-foreground transition-[color,opacity] hover:text-foreground active:opacity-70";

/** What a figure or a group is: the one small, quiet, capitalised style. */
export const Label = "text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground";

/**
 * What floats over the page, a menu or a tooltip: the muted fill, an 8% white edge and a shadow. It
 * fades and grows from 97% towards where it came from in 160ms, and leaves in 100ms.
 */
export const Floating =
	"z-50 rounded-xs border border-white/8 bg-muted shadow-float animate-in fade-in-0 zoom-in-97 duration-160 ease-out data-[state=closed]:animate-out data-[state=closed]:fill-mode-forwards data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-97 data-[state=closed]:duration-100";

/** An icon that does something: grey, white on hover, pressed in, with a target a finger can hit. */
export const IconButton =
	"relative inline-flex items-center justify-center text-muted-foreground transition-[color,scale] hover:text-foreground active:scale-97 after:absolute after:-inset-3";

/**
 * A link stretched over its row, cell or tile, so a press anywhere on it opens the link; the
 * keyboard's ring outlines all of it. Its box needs to be positioned.
 */
export const StretchedLink =
	"after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary-foreground";

/** A photo that goes somewhere: on a press it dims a little, as a whole picture dimming further is a heavy flash. */
export const PhotoLink = "transition-opacity active:opacity-90";

/**
 * A control drawn by its edge alone: an 8% white edge, lit to 15% with a 6% fill on hover and
 * while its menu is open, and pressed in a little, like every button.
 */
export const Outline =
	"rounded-xs ring-1 ring-inset ring-white/8 transition-[background-color,box-shadow,color,scale] hover:bg-white/6 hover:ring-white/15 data-[state=open]:bg-white/6 data-[state=open]:ring-white/15 active:scale-97";
