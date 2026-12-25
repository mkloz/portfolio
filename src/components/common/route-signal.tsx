import { useLocation } from 'react-router-dom';

export const RouteSignal = () => {
  const location = useLocation();

  return (
    <div className="route-signal pointer-events-none fixed inset-x-0 top-0 z-[180] h-1" aria-hidden="true">
      <span key={`${location.pathname}${location.search}`} className="flex h-full">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className="route-signal-channel h-full w-1/4 origin-left bg-foreground"
            style={{ animationDelay: `${index * 45}ms` }}
          />
        ))}
      </span>
    </div>
  );
};
