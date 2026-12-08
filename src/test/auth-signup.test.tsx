import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  signUp: vi.fn().mockResolvedValue({ error: null }),
  getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@/components/fx/Shell", () => ({ Logo: () => null }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: {} } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
}));
import { Route } from "@/routes/auth";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Username signup", () => {
  async function signup(email: string) {
    const Component = Route.options.component;
    if (!Component) throw new Error("Missing auth page");
    render(<Component />);
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.change(screen.getByPlaceholderText("Username"), { target: { value: "BirchTester" } });
    fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "test-password-123" } });
    if (email) fireEvent.change(screen.getByPlaceholderText("Email (optional)"), { target: { value: email } });
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledOnce());
  }

  it("creates an account with just username and password", async () => {
    await signup("");
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "birchtester@users.birchos.app", password: "test-password-123",
      options: { data: { username: "birchtester", contact_email: null } },
    });
  });

  it("accepts optional contact email without changing username login", async () => {
    await signup("contact@example.com");
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "birchtester@users.birchos.app", password: "test-password-123",
      options: { data: { username: "birchtester", contact_email: "contact@example.com" } },
    });
  });
});