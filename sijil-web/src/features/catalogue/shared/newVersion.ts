import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api, call } from "@/shared/api";

export function useNewVersion(code: string) {
  const navigate = useNavigate();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  return useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/types/{code}/new-version", {
          params: { path: { code }, header: { "Idempotency-Key": idempotencyKey } },
        }),
      ),
    onSuccess: () => void navigate(`/catalogue/types/${code}/brouillon`),
  });
}
