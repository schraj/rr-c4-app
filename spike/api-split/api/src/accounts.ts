// In-memory stand-in for the account store. The "hash" is a fixed string compare
// (the spike measures routing, keying and tickets, not hashing).
export type Account = { id: number; email: string; fakeHash: string };
const accounts: Account[] = [{ id: 1, email: "lee.spike@example.com", fakeHash: "fake:Passw0rd!" }];
export function findByName(name: string): Account | undefined {
  const n = name.trim().toUpperCase();
  return accounts.find((a) => a.email.toUpperCase() === n);
}
export function passwordMatches(a: Account, password: string): boolean {
  return a.fakeHash === `fake:${password}`;
}
