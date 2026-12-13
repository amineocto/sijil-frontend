import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api, call } from "@/shared/api";
import { queryKeys } from "@/shared/queryKeys";

export function useNewVersion(code: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  return useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/document-types/{code}/versions", {
          params: { path: { code }, header: { "Idempotency-Key": idempotencyKey } },
        }),
      ),
    onSuccess: (draft) => {
      queryClient.setQueryData(queryKeys.draft(code), draft);
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogueType(code) });
      void navigate(`/catalogue/types/${code}/brouillon`);
    },
  });
}
