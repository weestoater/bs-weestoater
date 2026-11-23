type LoadingSpinnerProps = {
  message?: string;
  className?: string;
};

export const LoadingSpinner = ({ message = "Loading...", className }: LoadingSpinnerProps) => {
  return (
    <div className={className ? `spinner-border ${className}` : "spinner-border"} role="status">
      <span className="visually-hidden">{message}</span>
    </div>
  );
};
