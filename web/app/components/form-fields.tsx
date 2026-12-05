// What the sign-in and creation forms share: reading a posted field, and legacy's required-field marker.

/** A posted field as text; an absent field (or a file) is empty. */
export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** A field's required-field marker: legacy's "*" with its hint, shown by the script or after a refusal. */
export function Required({ id, hint, shown }: { id: string; hint: string; shown: boolean }) {
  return (
    <span id={id} className="req" title={hint} data-shown={shown ? "" : undefined} suppressHydrationWarning>
      *
    </span>
  );
}
