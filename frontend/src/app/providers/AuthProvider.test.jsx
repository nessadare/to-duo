import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, USER_KEY } from "./AuthProvider";
import { useAuthContext } from "@/contexts/AuthContext";
import { TOKEN_KEY } from "@/shared/lib/api.client";

vi.mock("@/shared/lib/api.client", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    apiPost: vi.fn(),
  };
});

function TestHarness() {
  const { user, loading, logout } = useAuthContext();
  if (loading) return <span data-testid="status">loading</span>;
  return (
    <div>
      <span data-testid="user">{user ? user.email : "none"}</span>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("initializes with null user when no token is stored", () => {
    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>,
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });

  it("restores user from localStorage when both token and user are present", () => {
    localStorage.setItem(TOKEN_KEY, "fake-token");
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ id: "1", email: "restored@test.com" }),
    );

    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>,
    );
    expect(screen.getByTestId("user")).toHaveTextContent("restored@test.com");
  });

  it("clears stale localStorage when token is present but user is missing", () => {
    localStorage.setItem(TOKEN_KEY, "orphan-token");

    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>,
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("clears token and user from localStorage on logout", async () => {
    localStorage.setItem(TOKEN_KEY, "fake-token");
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ id: "1", email: "test@test.com" }),
    );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <TestHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId("user")).toHaveTextContent("test@test.com");

    await user.click(screen.getByRole("button", { name: "Logout" }));

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });
});
