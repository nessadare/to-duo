import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DragProvider } from "../contexts/DragContext";
import { LoginPage } from "../features/auth/view/LoginPage";
import { RegisterPage } from "../features/auth/view/RegisterPage";
import { DashboardView } from "../features/tiles/view/DashboardView";
import { ProtectedRoute } from "./ProtectedRoute";
import { AuthProvider } from "./providers/AuthProvider";
import { QueryClientProvider } from "./providers/QueryClientProvider";
import { ThemeProvider } from "./providers/ThemeProvider";

function AppShell() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <QueryClientProvider>
            <DragProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <main>
                        <DashboardView />
                      </main>
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </DragProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default AppShell;
