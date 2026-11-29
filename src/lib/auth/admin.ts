"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "./session";

export type AccessRequest = {
  id: string;
  email: string | null;
  status: "pending" | "approved" | "rejected";
  role: "member" | "admin";
  created_at: string;
  decided_at: string | null;
  terms_version: string | null;
  terms_accepted_at: string | null;
};

/** Members and access requests (admins only; empty for everyone else). */
export function useMembers() {
  const session = useSession();
  const isAdmin = session.status === "signedIn" && session.role === "admin" && session.access === "approved";
  const [members, setMembers] = useState<AccessRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    const { data, error } = await supabase().rpc("list_access_requests");
    setLoading(false);
    if (error) setError(error.message);
    else {
      setError(null);
      setMembers((data ?? []) as AccessRequest[]);
    }
  }, [isAdmin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const setStatus = useCallback(
    async (id: string, status: "approved" | "rejected") => {
      const { error } = await supabase().rpc("set_access_status", { target: id, new_status: status });
      if (error) setError(error.message);
      await reload();
    },
    [reload],
  );

  return { isAdmin, members, pending: members.filter((m) => m.status === "pending"), error, loading, reload, setStatus };
}
