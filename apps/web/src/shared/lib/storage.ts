// localStorage can be blocked outright (then even reading the property throws) or full. What the app
// keeps there is a convenience, so it carries on without it.
export const storage = {
	get(key: string): string | null {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	},
	set(key: string, value: string) {
		try {
			localStorage.setItem(key, value);
		} catch {}
	},
};
