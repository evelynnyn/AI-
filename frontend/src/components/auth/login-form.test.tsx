import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithPassword = vi.fn();
const signUp = vi.fn();
const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithPassword, signUp } }),
}));

import { LoginForm } from "./login-form";

describe("LoginForm", () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
    signUp.mockReset();
    replace.mockReset();
  });

  it("US-29 AC4: shows validation messages in Traditional Chinese", async () => {
    render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "登入" }));

    expect(
      await screen.findByText("帳號至少需要 3 個字元"),
    ).toBeInTheDocument();
    expect(screen.getByText("密碼至少需要 8 個字元")).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("US-29 AC2: signs in and goes to the requested page", async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: {} },
      error: null,
    });
    render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );

    await userEvent.type(screen.getByLabelText("帳號"), "Luna_Tarot");
    await userEvent.type(screen.getByLabelText("密碼"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "登入" }));

    // The username is turned into the internal address, lower-cased.
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "luna_tarot@users.star-tarot.example",
      password: "password123",
    });
    expect(replace).toHaveBeenCalledWith("/readings");
  });

  it("US-29 AC5: explains wrong credentials", async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { code: "invalid_credentials" },
    });
    render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );

    await userEvent.type(screen.getByLabelText("帳號"), "Luna_Tarot");
    await userEvent.type(screen.getByLabelText("密碼"), "wrongpass1");
    await userEvent.click(screen.getByRole("button", { name: "登入" }));

    expect(await screen.findByText("帳號或密碼不正確")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("US-29 AC6: tells an existing user to sign in instead of signing up again", async () => {
    signUp.mockResolvedValue({
      data: { session: null },
      error: { code: "user_already_exists" },
    });
    render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "建立帳號" }));
    await userEvent.type(screen.getByLabelText("帳號"), "Luna_Tarot");
    await userEvent.type(screen.getByLabelText("密碼"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "註冊" }));

    expect(signUp).toHaveBeenCalledWith({
      email: "luna_tarot@users.star-tarot.example",
      password: "password123",
      options: { data: { username: "Luna_Tarot" } },
    });
    expect(
      await screen.findByText("這個帳號已經有人使用，請換一個"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("US-29 AC13: a username with spaces, symbols or Chinese is rejected before sending", async () => {
    render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "建立帳號" }));
    await userEvent.type(screen.getByLabelText("帳號"), "星語 luna!");
    await userEvent.type(screen.getByLabelText("密碼"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "註冊" }));

    expect(
      await screen.findByText("帳號只能使用英文字母、數字和底線（_）"),
    ).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("US-29 AC10: the Google button shows only when Google sign-in is turned on", () => {
    const { rerender } = render(
      <LoginForm
        next="/readings"
        callbackFailed={false}
        googleEnabled={false}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "使用 Google 帳號登入" }),
    ).toBeNull();

    rerender(
      <LoginForm next="/readings" callbackFailed={false} googleEnabled />,
    );
    expect(
      screen.getByRole("button", { name: "使用 Google 帳號登入" }),
    ).toBeInTheDocument();
  });
});
