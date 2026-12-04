// The reference-data script (`npm run db:seed`). The slice needs no reference data, so it inserts nothing,
// and it never creates an account (A16, QR-17). It exists because the pipeline runs it.
console.log("db:seed: the slice has no reference data; nothing was inserted.");
