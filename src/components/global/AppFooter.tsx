export const AppFooter = () => (
  <footer className="container-fluid py-2">
    <p className="text-center text-muted mb-0">
      <small>
        Version {__APP_VERSION__}
        {__BUILD_NUMBER__ ? ` · Build #${__BUILD_NUMBER__}` : ""}
      </small>
    </p>
  </footer>
);
