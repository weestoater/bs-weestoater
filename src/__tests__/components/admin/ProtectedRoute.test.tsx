import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "../../../components/admin/ProtectedRoute";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  rpc: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("../../../hooks/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("../../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ rpc: mocks.rpc }),
}));

function renderRoute() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin" element={<ProtectedRoute><p>Admin content</p></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useAuth.mockReturnValue({
    user: { id: "user-1" },
    isAuthenticated: true,
    loading: false,
    signOut: mocks.signOut,
  });
});

describe("ProtectedRoute", () => {
  test("redirects signed-out visitors", () => {
    mocks.useAuth.mockReturnValue({
      user: null, isAuthenticated: false, loading: false, signOut: mocks.signOut,
    });
    renderRoute();
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  test("allows an allowlisted administrator", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    renderRoute();
    expect(await screen.findByText("Admin content")).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith("is_strava_admin");
  });

  test("denies authenticated users who are not administrators", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    renderRoute();
    expect(await screen.findByRole("alert")).toHaveTextContent("does not have administrator access");
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  test("fails closed when the admin check fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "failed" } });
    renderRoute();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to verify");
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  test("fails closed when the admin check rejects", async () => {
    mocks.rpc.mockRejectedValue(new Error("Network error"));
    renderRoute();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to verify");
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  test("reports a sign-out error to a denied user", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    mocks.signOut.mockResolvedValue({ error: { message: "Sign out failed" } });
    renderRoute();

    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign out failed");
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  test("does not reuse access when the signed-in user changes", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: true, error: null });
    const view = renderRoute();
    expect(await screen.findByText("Admin content")).toBeInTheDocument();

    mocks.useAuth.mockReturnValue({
      user: { id: "user-2" },
      isAuthenticated: true,
      loading: false,
      signOut: mocks.signOut,
    });
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null });
    view.rerender(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<ProtectedRoute><p>Admin content</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("does not have administrator access");
  });
});
