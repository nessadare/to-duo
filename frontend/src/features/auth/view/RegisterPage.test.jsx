import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "@/contexts/AuthContext";
import { RegisterPage } from "./RegisterPage";

function renderRegisterPage({ register = vi.fn().mockResolvedValue({}), user = null } = {}) {
  const contextValue = {
    user,
    loading: false,
    login: async () => {},
    register,
    logout: () => {},
  };

  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <AuthContext.Provider value={contextValue}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Dashboard</div>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("RegisterPage", () => {
  it("calls register with email and password on submit and redirects", async () => {
    const register = vi.fn().mockResolvedValue({});
    const user = userEvent.setup();

    renderRegisterPage({ register });

    await user.type(screen.getByLabelText(/email/i), "new@example.com");
    await user.type(screen.getByLabelText(/password/i), "securepass123");
    await user.click(
      screen.getByRole("button", { name: /create account/i }),
    );

    expect(register).toHaveBeenCalledWith("new@example.com", "securepass123");
    expect(await screen.findByText("Dashboard")).toBeInTheDocument();
  });

  it("shows an error message when registration fails", async () => {
    const register = vi
      .fn()
      .mockRejectedValue(new Error("Email already exists"));
    const user = userEvent.setup();

    renderRegisterPage({ register });

    await user.type(screen.getByLabelText(/email/i), "taken@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(
      screen.getByRole("button", { name: /create account/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email already exists",
    );
  });

  it("redirects authenticated users away from /register", () => {
    renderRegisterPage({ user: { id: "1", email: "test@test.com" } });
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });
});
