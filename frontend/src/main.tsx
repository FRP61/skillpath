import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "@/app/App";
import { Footer } from "@/features/account/Footer";
import "@fontsource-variable/onest/wght.css";
import "@/styles/index.css";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {/* The page grows and the footer takes the rest, so a full-height
            screen fits the window together with the footer. */}
        <div className="flex min-h-dvh flex-col">
          <App />
          <Footer />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
