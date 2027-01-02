"use client";

import React, { Suspense } from "react";
import { LoginWorkspace } from "@/features/auth/login/LoginWorkspace";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginWorkspace />
    </Suspense>
  );
}
