import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  getSupabaseClient,
  createNavigationService,
} from "../../../backend/index.js";
import type { NavigationItem } from "../../types/weecms";
import { useSEO } from "../../utils/useSEO";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ErrorAlert } from "../../components/global/ErrorAlert";
import { LoadingSpinner } from "../../components/global/LoadingSpinner";
import { notifyNavigationChanged } from "../../utils/navigationEvents";

export const NavigationManager = () => {
  useSEO({
    title: "Manage Navigation",
    description: "Edit and manage site navigation structure",
  });

  const [items, setItems] = useState<NavigationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = async () => {
    try {
      setLoading(true);
      const client = getSupabaseClient();
      const navService = createNavigationService(client);
      const data = await navService.getNavigationItems({ includeHidden: true });
      setItems(data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load navigation items",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleDelete = async (item: NavigationItem) => {
    const hasChildren = items.some((child) => child.parent_id === item.id);
    if (!confirm(`Delete "${item.label}"?${hasChildren ? " Its navigation links will also be deleted." : ""}`)) return;

    try {
      const client = getSupabaseClient();
      const navService = createNavigationService(client);
      await navService.deleteNavigationItem(item.id);
      notifyNavigationChanged();
      await loadItems();
    } catch (err) {
      alert(
        `Failed to delete navigation item: ${
          err instanceof Error ? err.message : "Unknown error"
        }`,
      );
    }
  };

  const toggleVisibility = async (item: NavigationItem) => {
    try {
      const client = getSupabaseClient();
      const navService = createNavigationService(client);
      await navService.updateNavigationItem(item.id, {
        visible: !item.visible,
      });
      notifyNavigationChanged();
      await loadItems();
    } catch (err) {
      alert(
        `Failed to update navigation item: ${
          err instanceof Error ? err.message : "Unknown error"
        }`,
      );
    }
  };

  const siblingsOf = (item: NavigationItem) =>
    items.filter((candidate) => (candidate.parent_id || null) === (item.parent_id || null));

  const moveItem = async (item: NavigationItem, direction: -1 | 1) => {
    const siblings = siblingsOf(item);
    const index = siblings.findIndex((candidate) => candidate.id === item.id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= siblings.length) return;
    [siblings[index], siblings[next]] = [siblings[next], siblings[index]];
    try {
      const client = getSupabaseClient();
      const navService = createNavigationService(client);
      await navService.reorderNavigationItems(siblings.map((sibling, order_index) => ({ id: sibling.id, order_index })));
      notifyNavigationChanged();
      await loadItems();
    } catch (err) {
      alert(
        `Failed to reorder: ${
          err instanceof Error ? err.message : "Unknown error"
        }`,
      );
    }
  };

  const roots = items.filter((item) => !item.parent_id);
  const orderedItems = [
    ...roots.flatMap((root) => [root, ...items.filter((item) => item.parent_id === root.id)]),
    ...items.filter((item) => item.parent_id && !items.some((parent) => parent.id === item.parent_id)),
  ];

  if (loading) {
    return (
      <div className="container mt-4">
        <div className="text-center">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mt-4">
                <ErrorAlert>{error}</ErrorAlert>

      </div>
    );
  }

  return (
    <div className="container mt-4 mb-5">
      <AdminPageHeader
        title="Manage Navigation"
        icon="bi-list-ul"
        description="Edit and reorder site navigation items"
        backLink="/admin"
        backLabel="Dashboard"
        actions={
          <Link to="/admin/navigation/new" className="btn btn-primary">
            <i className="bi bi-plus-lg me-1"></i>
            Add Navigation Item
          </Link>
        }
      />

      {items.length === 0 ? (
        <div className="alert alert-info">
          <i className="bi bi-info-circle-fill me-2"></i>
          No navigation items found. Create your first one!
        </div>
      ) : (
        <div className="card">
          <div className="card-body">
            <div className="table-responsive">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Label</th>
                    <th>Path</th>
                    <th>Icon</th>
                    <th>Visible</th>
                    <th>Auth Required</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedItems.map((item) => (
                    <tr
                      key={item.id}
                      className={!item.visible ? "text-muted" : ""}
                    >
                      <td>
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-outline-secondary"
                            onClick={() => moveItem(item, -1)}
                            disabled={siblingsOf(item).findIndex((sibling) => sibling.id === item.id) === 0}
                            aria-label={`Move ${item.label} up`}
                            title="Move up"
                          >
                            <i className="bi bi-arrow-up"></i>
                          </button>
                          <button
                            className="btn btn-outline-secondary"
                            onClick={() => moveItem(item, 1)}
                            disabled={siblingsOf(item).findIndex((sibling) => sibling.id === item.id) === siblingsOf(item).length - 1}
                            aria-label={`Move ${item.label} down`}
                            title="Move down"
                          >
                            <i className="bi bi-arrow-down"></i>
                          </button>
                        </div>
                        <span className="ms-2 text-muted">
                          {item.order_index}
                        </span>
                      </td>
                      <td>
                        <strong>{item.label}</strong>
                        {item.is_group && <span className="badge bg-secondary ms-2">Group</span>}
                        {item.parent_id && (
                          <span className="badge bg-secondary ms-2">
                            <i className="bi bi-arrow-return-right me-1"></i>
                            Child
                          </span>
                        )}
                      </td>
                      <td>
                        <code>{item.path}</code>
                        {item.external && (
                          <span className="badge bg-info ms-2">External</span>
                        )}
                      </td>
                      <td>
                        {item.icon && (
                          <>
                            <i className={`${item.icon} me-2`}></i>
                            <small className="text-muted">{item.icon}</small>
                          </>
                        )}
                      </td>
                      <td>
                        <button
                          className={`btn btn-sm ${
                            item.visible ? "btn-success" : "btn-secondary"
                          }`}
                          onClick={() => toggleVisibility(item)}
                        >
                          {item.visible ? (
                            <>
                              <i className="bi bi-eye-fill me-1"></i>
                              Visible
                            </>
                          ) : (
                            <>
                              <i className="bi bi-eye-slash-fill me-1"></i>
                              Hidden
                            </>
                          )}
                        </button>
                      </td>
                      <td>
                        {item.require_auth ? (
                          <span className="badge bg-warning">
                            <i className="bi bi-lock-fill me-1"></i>
                            Yes
                          </span>
                        ) : (
                          <span className="badge bg-success">
                            <i className="bi bi-unlock-fill me-1"></i>
                            No
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          <Link
                            to={`/admin/navigation/edit/${item.id}`}
                            className="btn btn-outline-primary"
                            title="Edit"
                            aria-label={`Edit ${item.label}`}
                          >
                            <i className="bi bi-pencil-fill"></i>
                          </Link>
                          <button
                            className="btn btn-outline-danger"
                            onClick={() => handleDelete(item)}
                            aria-label={`Delete ${item.label}`}
                            title="Delete"
                          >
                            <i className="bi bi-trash-fill"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
