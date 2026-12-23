import { cn } from "~/shared/lib/cn";
import { language } from "~/shared/lib/language";

const RegionNames = new Intl.DisplayNames([language], { type: "region" });

/** A flag's alt text, the country's name: "Russia" rather than "ru", read out letter by letter. */
function countryName(countryCode: string): string {
	// Alt text must never break the page; a code Intl rejects is still better than nothing.
	try {
		return RegionNames.of(countryCode.toUpperCase()) ?? countryCode;
	} catch {
		return countryCode;
	}
}

/** A flag shows at 15×10 in a 1px frame: half its 30×20 file, so it's drawn pixel for pixel on
 * sharp screens and halved cleanly on others. */
export const Flag: React.FC<{
	country: string;
	/** For a flag beside the country's name, which says it already. */
	isDecorative?: boolean;
	className?: string;
}> = ({ country, isDecorative, className }) => (
	<img
		src={`/hltv/flags/${country.toUpperCase()}.gif`}
		alt={isDecorative ? "" : countryName(country)}
		width={30}
		height={20}
		className={cn("block w-[17px] shrink-0 border border-background", className)}
	/>
);
