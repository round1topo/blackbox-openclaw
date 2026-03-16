export function LoadingState({ message = "Loading…" }: { message?: string }) {
  return <div style={{ color: "#71717a", padding: 32, textAlign: "center" }}>{message}</div>;
}

export function ErrorState({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div
      style={{
        color: "#fca5a5",
        background: "#3f1515",
        border: "1px solid #7f1d1d",
        borderRadius: 8,
        padding: 16,
        fontFamily: "monospace",
        fontSize: 13,
      }}
    >
      Error: {msg}
    </div>
  );
}
