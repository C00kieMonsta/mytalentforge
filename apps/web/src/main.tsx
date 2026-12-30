import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/session";
import { AuthCallback, AuthGate, AuthPage } from "./auth/AuthPage";
import { EmailCodePage } from "./auth/EmailCodePage";
import { RequestPasswordReset, SetPassword } from "./auth/PasswordRecovery";
import { WorkspaceFrame } from "./components/Shell";
import { BillingPage } from "./pages/Billing";
import { BrandDetails, BrandVault } from "./pages/Brands";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { NegotiationDesk } from "./pages/NegotiationDesk";
import { ProfilePage } from "./pages/Profile";
import "@talentforge/ui/styles";
import "./workspace.css";

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } });

function MissingPage() {
  return <main className="load-error"><h1>Page not found</h1><Link className="button" to="/">Open your workspace</Link></main>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="sign-in" element={<AuthPage key="sign-in" mode="sign-in" />} />
            <Route path="sign-up" element={<AuthPage key="sign-up" mode="sign-up" />} />
            <Route path="sign-in/new-password" element={<SetPassword key="temporary" temporary />} />
            <Route path="verify-email" element={<EmailCodePage />} />
            <Route path="reset-password" element={<RequestPasswordReset />} />
            <Route path="reset-password/confirm" element={<SetPassword key="reset" />} />
            <Route path="auth/callback" element={<AuthCallback />} />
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
