import type { ReactNode } from "react";

type ErrorAlertProps = {
  children: ReactNode;
  className?: string;
};

export const ErrorAlert = ({ children, className }: ErrorAlertProps) => {
  return (
    <div className={className ? `alert alert-danger ${className}` : "alert alert-danger"} role="alert">
      {children}
    </div>
  );
};
