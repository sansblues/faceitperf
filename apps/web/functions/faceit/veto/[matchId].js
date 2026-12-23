import { fetchJson, isMatchId } from "../../_upstream";

export async function onRequestGet({ params }) {
	if (!isMatchId(params.matchId)) return new Response(null, { status: 400 });

	const { data, failure } = await fetchJson(
		`https://api.faceit.com/democracy/v1/match/${params.matchId}/history`,
	);
	if (failure) return failure;

	// The app only asks once a match is over, and its veto no longer changes.
	return Response.json(
		{ payload: { tickets: data.payload?.tickets ?? [] } },
		{ headers: { "Cache-Control": "public, max-age=2592000" } },
	);
}
