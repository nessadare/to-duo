import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "@/contexts/AuthContext";
import { ProtectedRoute } from "./ProtectedRoute";

function renderWithAuth(user, initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthContext.Provider
        value={{ user, loading: false, login: async () => {}, register: async () => {}, logout: () => {} }}
      >
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Dashboard</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("redirects to /login when user is null", () => {
    renderWithAuth(null);
    expect(screen.getByText("Login Page")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("renders children when user is authenticated", () => {
    renderWithAuth({ id: "1", email: "test@test.com" });
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Login Page")).not.toBeInTheDocument();
  });
});
