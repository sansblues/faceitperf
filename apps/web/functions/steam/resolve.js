import { fetchJson } from "../_upstream";

export async function onRequestGet({ request, env }) {
	const vanityurl = new URL(request.url).searchParams.get("vanityurl");
	if (!vanityurl || !/^[\w-]{1,64}$/.test(vanityurl)) return new Response(null, { status: 400 });

	const { data, failure } = await fetchJson(
		`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v0001/?key=${env.STEAM_WEB_API_KEY}&vanityurl=${vanityurl}`,
	);
	if (failure) return failure;

	return Response.json({ response: { steamid: data.response?.steamid } });
}
