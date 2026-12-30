import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useSignIn } from "@clerk/expo";

import { AuthButton, AuthField, AuthLink, AuthScreen, Divider, FormError, GoogleButton, clerkMessage, goHome } from "@/components/auth/AuthUI";

export default function SignInScreen() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const busy = fetchStatus === "fetching";

  const finish = async () => {
    await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) return;
        goHome(router, decorateUrl("/"));
      },
    });
  };

  const handleSubmit = async () => {
    setFormError(null);
    const { error } = await signIn.password({ emailAddress: emailAddress.trim(), password });
    if (error) { setFormError(clerkMessage(error, "Those details did not match.")); return; }
    if (signIn.status === "complete") {
      await finish();
    } else if (signIn.status === "needs_client_trust") {
      const emailCodeFactor = signIn.supportedSecondFactors.find((f) => f.strategy === "email_code");
      if (emailCodeFactor) await signIn.mfa.sendEmailCode();
    } else if (signIn.status === "needs_second_factor") {
      setFormError("This account uses a second factor that this app does not support yet.");
    } else {
      setFormError("Sign-in could not be completed. Please try again.");
    }
  };

  const handleVerify = async () => {
    setFormError(null);
    await signIn.mfa.verifyEmailCode({ code: code.trim() });
    if (signIn.status === "complete") await finish();
    else setFormError("That code did not work. Check it and try again.");
  };

  if (signIn.status === "needs_client_trust") {
    return (
      <AuthScreen eyebrow="ONE MORE STEP" title="Check your inbox" subtitle={`We sent a code to ${emailAddress || "your email"} to confirm it is you on this device.`}>
        <AuthField label="Verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" placeholder="6-digit code" error={errors.fields.code?.message} />
        <FormError message={formError} />
        <AuthButton testID="signin-verify" label="Verify" onPress={handleVerify} loading={busy} disabled={!code} />
        <AuthButton label="Send a new code" variant="ghost" onPress={() => signIn.mfa.sendEmailCode()} />
        <AuthButton label="Start over" variant="ghost" onPress={() => { setCode(""); signIn.reset(); }} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen eyebrow="WELCOME BACK" title={"Pick up where\nyou left off."} subtitle="Sign in to ask the Guide and keep your saved conversations. Your Diary is not uploaded automatically either way.">
      <GoogleButton onError={setFormError} />
      <Divider />
      <AuthField testID="signin-email" label="Email" value={emailAddress} onChangeText={setEmailAddress} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" error={errors.fields.identifier?.message} />
      <AuthField testID="signin-password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="Your password" error={errors.fields.password?.message} />
      <FormError message={formError} />
      <AuthButton testID="signin-submit" label="Sign in" onPress={handleSubmit} loading={busy} disabled={!emailAddress || !password} />
      <AuthButton label="Forgot password?" variant="ghost" onPress={() => router.push("/reset-password")} />
      <AuthLink prompt="New to Happy Colon?" label="Create an account" onPress={() => router.replace("/sign-up")} />
    </AuthScreen>
  );
}
