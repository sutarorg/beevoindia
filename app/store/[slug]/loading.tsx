export default function StoreLoading() {
  return (
    <div className="container store-route-loading" aria-busy="true" aria-label="Loading storefront">
      <span className="store-loading-label">Loading storefront</span>
      <div className="store-route-loading-hero"><span /><div><span /><span /><span /></div></div>
      <div className="store-route-loading-grid"><span /><span /><span /></div>
    </div>
  );
}
