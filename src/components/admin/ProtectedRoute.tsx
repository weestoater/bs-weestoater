import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { getSupabaseClient } from "../../../backend/index.js";

interface ProtectedRouteProps {
  children: ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, isAuthenticated, loading, signOut } = useAuth();
  const userId = user?.id;
  const [access, setAccess] = useState<{
    userId: string;
    allowed: boolean;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getSupabaseClient().rpc("is_strava_admin").then(({ data, error }) => {
      if (!cancelled) {
        setAccess({
          userId,
          allowed: data === true && !error,
          error: error ? "Unable to verify administrator access." : null,
        });
      }
    }, () => {
      if (!cancelled) {
        setAccess({ userId, allowed: false, error: "Unable to verify administrator access." });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading || (isAuthenticated && (!access || access.userId !== userId))) {
    return (
      <div className="container mt-5">
        <div className="row">
          <div className="col-12 text-center">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p className="mt-3">Checking authentication...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!access?.allowed) {
    return (
      <div className="container mt-5">
        <p role="alert">{access?.error ?? "Your account does not have administrator access."}</p>
        <button type="button" className="btn btn-primary" onClick={async () => {
          const { error } = await signOut();
          if (error && userId) setAccess({ userId, allowed: false, error: error.message });
        }}>
          Sign out
        </button>
      </div>
    );
  }

  return <>{children}</>;
};
