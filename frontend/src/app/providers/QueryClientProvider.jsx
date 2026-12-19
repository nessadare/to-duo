import { QueryClient, QueryClientProvider as TanStackQueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: {
    // Queries keep React Query's default retry (safe for idempotent GETs);
    // mutations don't retry since a retried POST/PUT/DELETE could double up
    // a write that already succeeded server-side but lost its response.
    mutations: { retry: false },
  },
});

function QueryClientProvider({ children }) {
  return <TanStackQueryClientProvider client={queryClient}>{children}</TanStackQueryClientProvider>;
}

export { QueryClientProvider };
