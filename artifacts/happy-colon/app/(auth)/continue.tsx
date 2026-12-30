import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useSignUp } from "@clerk/expo";

import { AuthButton, AuthField, AuthScreen, FormError, goHome } from "@/components/auth/AuthUI";

function snakeToCamel(str: string | undefined): string {
  return str ? str.replace(/([-_][a-z])/g, (m) => m.toUpperCase().replace(/-|_/, "")) : "";
}

export default function ContinueSignUp() {
  const router = useRouter();
  const { signUp, fetchStatus } = useSignUp();
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setFormError(null);
    await signUp.update(fieldValues);
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: async ({ session, decorateUrl }) => {
          if (session?.currentTask) return;
          goHome(router, decorateUrl("/"));
        },
      });
    } else {
      setFormError("A few details are still missing.");
    }
  };

  return (
    <AuthScreen eyebrow="ALMOST THERE" title="A couple more details." subtitle="Your account needs these before it can be created.">
      {signUp.status === "missing_requirements" && signUp.missingFields.map((field) => (
        <AuthField key={field} label={field.replace(/_/g, " ")} value={fieldValues[snakeToCamel(field)] || ""} onChangeText={(t) => setFieldValues((p) => ({ ...p, [snakeToCamel(field)]: t }))} autoCapitalize="none" />
      ))}
      <FormError message={formError} />
      <View nativeID="clerk-captcha" />
      <AuthButton label="Continue" onPress={handleSubmit} loading={fetchStatus === "fetching"} />
    </AuthScreen>
  );
}
