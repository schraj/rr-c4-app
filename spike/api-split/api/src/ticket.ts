// The only user of iron-session in the repository (A7 split): seals and opens sign-in tickets.
import { sealData, unsealData } from "iron-session";
export type Ticket = { accountId: number; name: string; remember: boolean; issuedAt: number };
export const TICKET_TTL_S = 120 * 60;
export const RENEW_AFTER_MS = 60 * 60 * 1000;
export function createTickets(secret: string) {
  return {
    seal: (t: Ticket) => sealData(t, { password: secret, ttl: TICKET_TTL_S }),
    async open(seal: string): Promise<Ticket | null> {
      const t = await unsealData<Partial<Ticket>>(seal, { password: secret, ttl: TICKET_TTL_S });
      return typeof t.accountId === "number" && typeof t.issuedAt === "number" ? (t as Ticket) : null;
    },
  };
}
