export const AppFooter = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="container-fluid py-2">
      <p className="text-center mb-0">
        <small>
          {` © 2002 - ${year}`} &middot; All rights reserved
           &middot; weestoater v.{__APP_VERSION__}
          {__BUILD_NUMBER__ ? ` · Build #${__BUILD_NUMBER__}` : ""}
        </small>
      </p>
    </footer>
  );
};
