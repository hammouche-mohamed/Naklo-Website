"use client";

import AuthFrame from "@/components/site/AuthFrame";
import ResetFlow from "@/components/site/ResetFlow";

/** Forgot the sign-in password: a code is e-mailed, then the new password is set. */
export default function ForgotPasswordPage() {
  return (
    <AuthFrame image={false}>
      <ResetFlow mode="account" onBack={() => history.back()} />
    </AuthFrame>
  );
}
