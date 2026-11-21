import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useSEO } from "../../utils/useSEO";

export const AdminDashboard = () => {
  useSEO({
    title: "Admin Dashboard",
    description: "BS WeeStaater content management system",
  });

  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    window.location.href = "/";
  };

  return (
    <div className="container mt-4">
      <div className="row mb-4">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center">
            <h1>
              <i className="bi bi-speedometer2 me-2"></i>
              Admin Dashboard
            </h1>
            <div>
              <span className="me-3 text-muted">
                <i className="bi bi-person-circle me-1"></i>
                {user?.email}
              </span>
              <button
                className="btn btn-outline-danger"
                onClick={handleSignOut}
              >
                <i className="bi bi-box-arrow-right me-1"></i>
                Sign Out
              </button>
            </div>
          </div>
          <hr />
        </div>
      </div>

      <div className="row g-4">
        {/* Books Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-book me-2 text-primary"></i>
                Books
              </h3>
              <p className="card-text">
                Manage book reviews and recommendations
              </p>
              <Link to="/admin/books" className="btn btn-primary">
                Manage Books
              </Link>
            </div>
          </div>
        </div>

        {/* Articles Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-newspaper me-2 text-success"></i>
                Articles
              </h3>
              <p className="card-text">
                Manage blog posts and articles across all categories
              </p>
              <Link to="/admin/articles" className="btn btn-success">
                Manage Articles
              </Link>
            </div>

            <div className="col-md-6 col-lg-4">
              <div className="card h-100">
                <div className="card-body">
                  <h3 className="card-title"><i className="bi bi-collection me-2" aria-hidden="true"></i>Category Pages</h3>
                  <p className="card-text">Create and publish article-category pages</p>
                  <Link to="/admin/category-pages" className="btn btn-primary">Manage Category Pages</Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Slimming World Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-heart-pulse me-2 text-danger"></i>
                Slimming World
              </h3>
              <p className="card-text">
                Manage weight tracking and weigh-in entries
              </p>
              <Link to="/admin/slimming-world" className="btn btn-danger">
                Manage Weigh-Ins
              </Link>
            </div>
          </div>
        </div>

        {/* Football Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-trophy me-2 text-warning"></i>
                Football
              </h3>
              <p className="card-text">
                Manage Motherwell FC match results, goals, and cards
              </p>
              <Link to="/admin/football" className="btn btn-warning">
                Manage Matches
              </Link>
            </div>
          </div>
        </div>

        {/* Content Blocks Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-layout-text-window me-2 text-info"></i>
                Content Blocks
              </h3>
              <p className="card-text">
                Manage Home and About page content cards
              </p>
              <Link to="/admin/content-blocks" className="btn btn-info">
                Manage Content
              </Link>
            </div>
          </div>
        </div>

        {/* Navigation Management */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-list-ul me-2 text-dark"></i>
                Navigation
              </h3>
              <p className="card-text">
                Manage site navigation menu structure and ordering
              </p>
              <Link to="/admin/navigation" className="btn btn-dark">
                Manage Navigation
              </Link>
            </div>
          </div>
        </div>

        {/* Site Settings */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-gear-fill me-2 text-secondary"></i>
                Settings
              </h3>
              <p className="card-text">
                Configure global site settings, branding, and SEO
              </p>
              <Link to="/admin/settings" className="btn btn-secondary">
                Manage Settings
              </Link>
            </div>
          </div>
        </div>

        {/* Media Library */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-images me-2 text-purple"></i>
                Media
              </h3>
              <p className="card-text">Manage images and media files</p>
              <Link to="/admin/media" className="btn btn-primary">
                Manage Media
              </Link>
            </div>
          </div>
        </div>

        {/* Strava Sync */}
        <div className="col-md-6 col-lg-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="card-title">
                <i className="bi bi-activity me-2 text-warning"></i>
                Strava
              </h3>
              <p className="card-text">Sync Strava activities into the database</p>
              <Link to="/admin/strava" className="btn btn-warning">
                Sync Strava
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="row mt-4">
        <div className="col-12">
          <div className="card">
            <div className="card-header">
              <h3 className="mb-0">
                <i className="bi bi-graph-up me-2"></i>
                Quick Stats
              </h3>
            </div>
            <div className="card-body">
              <div className="row text-center">
                <div className="col-md-4">
                  <h4 className="text-primary">3</h4>
                  <p className="text-muted">Books Published</p>
                </div>
                <div className="col-md-4">
                  <h4 className="text-success">18</h4>
                  <p className="text-muted">Articles</p>
                </div>
                <div className="col-md-4">
                  <h4 className="text-info">0</h4>
                  <p className="text-muted">Media Files</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="row mt-4 mb-4">
        <div className="col-12">
          <div className="card">
            <div className="card-header">
              <h3 className="mb-0">
                <i className="bi bi-link-45deg me-2"></i>
                Quick Links
              </h3>
            </div>
            <div className="card-body">
              <div className="list-group">
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="list-group-item list-group-item-action"
                >
                  <i className="bi bi-database me-2"></i>
                  Supabase Dashboard
                </a>
                <Link to="/" className="list-group-item list-group-item-action">
                  <i className="bi bi-house me-2"></i>
                  View Live Site
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
