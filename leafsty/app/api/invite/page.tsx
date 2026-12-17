"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function InviteQueryRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code") || "";

  useEffect(() => {
    if (code) {
      router.replace(`/invite/${encodeURIComponent(code)}`);
    } else {
      router.replace("/");
    }
  }, [code, router]);

  return null;
}
