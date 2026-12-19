import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "@/contexts/AuthContext";
import { LoginPage } from "./LoginPage";

function renderLoginPage({ login = vi.fn().mockResolvedValue({}), user = null } = {}) {
  const contextValue = {
    user,
    loading: false,
    login,
    register: async () => {},
    logout: () => {},
  };

  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthContext.Provider value={contextValue}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Dashboard</div>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  it("calls login with the entered email and password on submit", async () => {
    const login = vi.fn().mockResolvedValue({});
    const user = userEvent.setup();

    renderLoginPage({ login });

    await user.type(screen.getByLabelText(/email/i), "test@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(login).toHaveBeenCalledWith("test@example.com", "password123");
  });

  it("shows an error message when login fails", async () => {
    const login = vi.fn().mockRejectedValue(new Error("Invalid credentials"));
    const user = userEvent.setup();

    renderLoginPage({ login });

    await user.type(screen.getByLabelText(/email/i), "bad@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrong");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid credentials",
    );
  });

  it("redirects authenticated users away from /login", () => {
    renderLoginPage({ user: { id: "1", email: "test@test.com" } });
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });
});
