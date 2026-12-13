import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AdminLogin } from "../../pages/admin/AdminLogin";

const mocks = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ signIn: mocks.signIn, isAuthenticated: false }),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

function renderLogin() {
  render(
    <MemoryRouter initialEntries={["/admin/login"]}>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test("signs in with the entered credentials and opens the dashboard", async () => {
  mocks.signIn.mockResolvedValue({ error: null });
  const user = userEvent.setup();
  renderLogin();

  await user.type(screen.getByLabelText("Email"), "admin@example.test");
  await user.type(screen.getByLabelText("Password"), "test-password");
  await user.click(screen.getByRole("button", { name: "Sign In" }));

  expect(mocks.signIn).toHaveBeenCalledWith("admin@example.test", "test-password");
  expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
});

test("shows a sign-in error and allows another attempt", async () => {
  mocks.signIn.mockResolvedValue({ error: { message: "Invalid credentials" } });
  const user = userEvent.setup();
  renderLogin();

  await user.type(screen.getByLabelText("Email"), "admin@example.test");
  await user.type(screen.getByLabelText("Password"), "wrong-password");
  await user.click(screen.getByRole("button", { name: "Sign In" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
  expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
  expect(screen.queryByText("Admin dashboard")).not.toBeInTheDocument();
});
