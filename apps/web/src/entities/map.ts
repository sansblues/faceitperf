export const Maps = [
	"de_mirage",
	"de_anubis",
	"de_inferno",
	"de_dust2",
	"de_overpass",
	"de_nuke",
	"de_vertigo",
	"de_ancient",
	"de_train",
	"de_cache",
	"de_cobblestone",
	"de_canals",
	"cs_office",
	"cs_italy",
	"de_aztec",
	"cs_agency",
	"de_jura",
	"de_grail",
	"de_tuscan",
	"de_season",
] as const;
export type MapId = (typeof Maps)[number];

/** The map's display name: its id without the prefix, capitalised; Dust II alone is written otherwise. */
export function mapLabel(id: string): string {
	if (id === "de_dust2") return "Dust II";
	const name = id.replace(/^[a-z]{2}_/, "");
	return name.charAt(0).toUpperCase() + name.slice(1);
}

/** FACEIT's own photo of the map, as its match rooms show it. */
export function mapPhotoUrl(id: string): string | undefined {
	const file = MapPhoto[id];
	return (
		file &&
		`https://assets.faceit-cdn.net/third_party/games/ce652bd4-0abb-4c90-9936-1133965ca38b/assets/votables/${file}`
	);
}

// From the map votes of FACEIT's matches, December 2026.
const MapPhoto: Partial<Record<string, string>> = {
	de_mirage: "7fb7d725-e44d-4e3c-b557-e1d19b260ab8_1695819144685.jpeg",
	de_anubis: "31f01daf-e531-43cf-b949-c094ebc9b3ea_1695819235255.jpeg",
	de_inferno: "993380de-bb5b-4aa1-ada9-a0c1741dc475_1695819220797.jpeg",
	de_dust2: "7c17caa9-64a6-4496-8a0b-885e0f038d79_1695819126962.jpeg",
	de_overpass: "058c4eb3-dac4-441c-a810-70afa0f3022c_1695819170133.jpeg",
	de_nuke: "7197a969-81e4-4fef-8764-55f46c7cec6e_1695819158849.jpeg",
	de_vertigo: "3bf25224-baee-44c2-bcd4-f1f72d0bbc76_1695819180008.jpeg",
	de_ancient: "5b844241-5b15-45bf-a304-ad6df63b5ce5_1695819190976.jpeg",
	de_train: "225a54ad-c66d-46ee-8ae1-2e4159691ee9_1731582334484.png",
	de_cache: "84fdec54-0c4b-424b-860d-7477495ea026_1741030140483.jpeg",
};
