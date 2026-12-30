import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/session";
import { AuthCallback, AuthGate, AuthPage } from "./auth/AuthPage";
import { WorkspaceFrame } from "./components/Shell";
import { BillingPage } from "./pages/Billing";
import { BrandDetails, BrandVault } from "./pages/Brands";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { DemoDashboard, DemoDeal, DemoFrame, MissingPage } from "./pages/Demo";
import { NegotiationDesk } from "./pages/NegotiationDesk";
import { ProfilePage } from "./pages/Profile";
import "@talentforge/ui/styles";
import "./workspace.css";

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <AuthProvider>
          <Routes>
            <Route path="sign-in" element={<AuthPage key="sign-in" mode="sign-in" />} />
            <Route path="sign-up" element={<AuthPage key="sign-up" mode="sign-up" />} />
            <Route path="reset-password" element={<AuthPage key="reset" mode="reset" />} />
            <Route path="auth/callback" element={<AuthCallback />} />
            <Route path="demo" element={<DemoFrame />}>
              <Route index element={<DemoDashboard />} />
              <Route path="deals/:id" element={<DemoDeal />} />
            </Route>
            <Route element={<AuthGate />}>
              <Route element={<WorkspaceFrame />}>
                <Route index element={<Dashboard />} />
                <Route path="deals" element={<NegotiationDesk />} />
                <Route path="deals/new" element={<Navigate to="/deals?analyze=1" replace />} />
                <Route path="deals/:id" element={<DealPage />} />
                <Route path="brands" element={<BrandVault />} />
                <Route path="brands/:id" element={<BrandDetails />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="billing" element={<BillingPage />} />
              </Route>
            </Route>
            <Route path="*" element={<MissingPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
