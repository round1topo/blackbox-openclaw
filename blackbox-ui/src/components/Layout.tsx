import { NavLink, Outlet } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Sessions" },
  { to: "/risky", label: "High Risk" },
  { to: "/health", label: "Tool Health" },
  { to: "/errors", label: "Errors" },
];

export function Layout() {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <nav
        style={{
          width: 200,
          flexShrink: 0,
          background: "#18181b",
          borderRight: "1px solid #27272a",
          padding: "24px 0",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        <div
          style={{
            padding: "0 16px 20px",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#71717a",
            textTransform: "uppercase",
          }}
        >
          Blackbox
        </div>
        {NAV_ITEMS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            style={({ isActive }) => ({
              display: "block",
              padding: "8px 16px",
              fontSize: 14,
              color: isActive ? "#e4e4e7" : "#71717a",
              background: isActive ? "#27272a" : "transparent",
              borderRadius: 6,
              margin: "0 8px",
              fontWeight: isActive ? 600 : 400,
            })}
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <main style={{ flex: 1, padding: 24, overflowY: "auto" }}>
        <Outlet />
      </main>
    </div>
  );
}
