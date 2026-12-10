// Said above a grid whose words matched nothing, so it shows only the closest looks.
export function ApproximateNote({ words }: { words: string }) {
  return (
    <p role="status" className="text-body text-muted-foreground">
      Nothing mentions “{words}”. These are the closest looks.
    </p>
  )
}
