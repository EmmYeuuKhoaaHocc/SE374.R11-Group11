import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@neuroscan/api-client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data remains fresh for 60 seconds
      staleTime: 60 * 1000,

      // Keep unused cache for 5 minutes
      gcTime: 5 * 60 * 1000,

      // Retry once, only for retryable API errors
      retry: (failureCount, error) => {
        if (!(error instanceof ApiError)) {
          return false;
        }

        return error.retryable && failureCount < 1;
      },

      // Avoid unexpected refetch while developing
      refetchOnWindowFocus: false,
    },

    mutations: {
      // Never automatically retry write operations
      retry: false,
    },
  },
});

