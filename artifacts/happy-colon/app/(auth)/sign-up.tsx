import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth, useSignUp } from "@clerk/expo";

import { AuthButton, AuthField, AuthLink, AuthScreen, Divider, FormError, GoogleButton, clerkMessage, goHome } from "@/components/auth/AuthUI";

export default function SignUpScreen() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const router = useRouter();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const busy = fetchStatus === "fetching";

  const handleSubmit = async () => {
    setFormError(null);
    const { error } = await signUp.password({ emailAddress: emailAddress.trim(), password });
    if (error) { setFormError(clerkMessage(error, "We could not create that account.")); return; }
    await signUp.verifications.sendEmailCode();
  };

  const handleVerify = async () => {
    setFormError(null);
    await signUp.verifications.verifyEmailCode({ code: code.trim() });
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) return;
          goHome(router, decorateUrl("/"));
        },
      });
    } else {
      setFormError("That code did not work. Check it and try again.");
    }
  };

  if (signUp.status === "complete" || isSignedIn) return null;

  if (signUp.status === "missing_requirements" && signUp.unverifiedFields.includes("email_address") && signUp.missingFields.length === 0) {
    return (
      <AuthScreen eyebrow="VERIFY EMAIL" title="One quiet check." subtitle={`Enter the code we sent to ${emailAddress || "your email"}.`}>
        <AuthField testID="signup-code" label="Verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" placeholder="6-digit code" error={errors.fields.code?.message} />
        <FormError message={formError} />
        <AuthButton testID="signup-verify" label="Verify and continue" onPress={handleVerify} loading={busy} disabled={!code} />
        <AuthButton label="Send a new code" variant="ghost" onPress={() => signUp.verifications.sendEmailCode()} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen eyebrow="CREATE ACCOUNT" title={"A private place\nfor your questions."} subtitle="An account lets the Guide answer and remember your conversations. Diary entries are not uploaded automatically; Guide questions you type are saved.">
      <GoogleButton onError={setFormError} />
      <Divider />
      <AuthField testID="signup-email" label="Email" value={emailAddress} onChangeText={setEmailAddress} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" error={errors.fields.emailAddress?.message} />
      <AuthField testID="signup-password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="At least 8 characters" error={errors.fields.password?.message} />
      <FormError message={formError} />
      <AuthButton testID="signup-submit" label="Create account" onPress={handleSubmit} loading={busy} disabled={!emailAddress || !password} />
      <AuthLink prompt="Already have an account?" label="Sign in" onPress={() => router.replace("/sign-in")} />
      <View nativeID="clerk-captcha" />
    </AuthScreen>
  );
}
