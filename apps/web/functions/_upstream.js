// What the Functions share in asking FACEIT and Steam.

const MatchId = /^(\d+-)?[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export const isMatchId = (id) => MatchId.test(id);

/** The JSON an upstream answers with, or the response to pass its failure on as. */
export async function fetchJson(url, init) {
	try {
		const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
		if (res.ok) return { data: await res.json() };
		return { failure: new Response(null, { status: res.status === 404 ? 404 : 502 }) };
	} catch {
		return { failure: new Response(null, { status: 502 }) };
	}
}
