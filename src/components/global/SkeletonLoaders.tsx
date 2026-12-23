type SkeletonProps = {
  decorative?: boolean;
};

export const SkeletonCard = ({ decorative = false }: SkeletonProps) => (
  <>
    {!decorative && <p className="visually-hidden" role="status">Loading content...</p>}
    <div className="skeleton-card card" aria-hidden="true">
      <div className="card-header">
        <div className="skeleton skeleton-title"></div>
      </div>
      <div className="card-body">
        <div className="skeleton skeleton-text"></div>
        <div className="skeleton skeleton-text"></div>
        <div className="skeleton skeleton-text skeleton-text-short"></div>
      </div>
    </div>
  </>
);

export const SkeletonGrid = ({ decorative = false }: SkeletonProps) => (
  <>
    {!decorative && <p className="visually-hidden" role="status">Loading table...</p>}
    <div className="skeleton-grid" aria-hidden="true">
      <div className="skeleton skeleton-grid-header"></div>
      <div className="skeleton skeleton-grid-row"></div>
      <div className="skeleton skeleton-grid-row"></div>
      <div className="skeleton skeleton-grid-row"></div>
      <div className="skeleton skeleton-grid-row"></div>
      <div className="skeleton skeleton-grid-row"></div>
    </div>
  </>
);

export const SkeletonChart = ({ decorative = false }: SkeletonProps) => (
  <>
    {!decorative && <p className="visually-hidden" role="status">Loading chart...</p>}
    <div className="skeleton-chart" aria-hidden="true">
      <div className="skeleton skeleton-chart-title"></div>
      <div className="skeleton skeleton-chart-body"></div>
    </div>
  </>
);
