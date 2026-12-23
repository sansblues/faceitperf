import { QueryClient } from "@tanstack/react-query";
import { HTTPError } from "ky";

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			// What FACEIT says isn't there, or is asked wrongly, stays so a second later.
			retry: (failureCount, error) =>
				failureCount < 1 && !(error instanceof HTTPError && error.response.status < 500),
			refetchOnWindowFocus: false,
			staleTime: 1000 * 60,
		},
	},
});
