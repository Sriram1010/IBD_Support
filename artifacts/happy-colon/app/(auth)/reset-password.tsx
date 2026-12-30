import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useSignIn } from "@clerk/expo";

import { AuthButton, AuthField, AuthScreen, FormError, clerkMessage, goHome } from "@/components/auth/AuthUI";

export default function ResetPasswordScreen() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [stage, setStage] = useState<"email" | "code" | "password">("email");
  const [formError, setFormError] = useState<string | null>(null);
  const busy = fetchStatus === "fetching";

  const sendCode = async () => {
    setFormError(null);
    const created = await signIn.create({ identifier: email.trim() });
    if (created.error) { setFormError(clerkMessage(created.error, "We could not find that account.")); return; }
    const sent = await signIn.resetPasswordEmailCode.sendCode();
    if (sent.error) { setFormError(clerkMessage(sent.error)); return; }
    setStage("code");
  };

  const verify = async () => {
    setFormError(null);
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (error) { setFormError(clerkMessage(error, "That code did not work.")); return; }
    setStage("password");
  };

  const submit = async () => {
    setFormError(null);
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
    if (error) { setFormError(clerkMessage(error, "Choose a stronger password.")); return; }
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) return;
          goHome(router, decorateUrl("/"));
        },
      });
    } else {
      setFormError("Password updated, but sign-in needs another step. Please sign in again.");
    }
  };

  if (stage === "code") {
    return (
      <AuthScreen eyebrow="RESET PASSWORD" title="Check your inbox." subtitle={`Enter the code we sent to ${email}.`}>
        <AuthField label="Reset code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" placeholder="6-digit code" error={errors.fields.code?.message} />
        <FormError message={formError} />
        <AuthButton label="Continue" onPress={verify} loading={busy} disabled={!code} />
        <AuthButton label="Send a new code" variant="ghost" onPress={() => signIn.resetPasswordEmailCode.sendCode()} />
      </AuthScreen>
    );
  }
  if (stage === "password") {
    return (
      <AuthScreen eyebrow="RESET PASSWORD" title="Choose a new password." subtitle="You will be signed in once it is saved.">
        <AuthField label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="At least 8 characters" error={errors.fields.password?.message} />
        <FormError message={formError} />
        <AuthButton label="Save and sign in" onPress={submit} loading={busy} disabled={!password} />
      </AuthScreen>
    );
  }
  return (
    <AuthScreen eyebrow="RESET PASSWORD" title="Locked out? No rush." subtitle="Enter your email and we will send a code to reset your password.">
      <AuthField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" error={errors.fields.identifier?.message} />
      <FormError message={formError} />
      <AuthButton label="Send reset code" onPress={sendCode} loading={busy} disabled={!email} />
      <AuthButton label="Back to sign in" variant="ghost" onPress={() => router.replace("/sign-in")} />
    </AuthScreen>
  );
}
