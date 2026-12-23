import prisma from '@/lib/dbconnect';

/**
 * Wallet balance derived from the CarbonTransaction ledger (the only source
 * of truth — there is no stored counter column anymore).
 *
 * Sign convention (mandatory for all ledger writes):
 *  - Credit rows: amount > 0, userId = account receiving credits.
 *      issuance:  userId = farmer, amount = +creditsIssued  (admin/verify)
 *      purchase:  userId = buyer,  amount = +creditsCount   (business/purchases)
 *  - Debit/reversal rows (refunds, transfer-out): amount MUST be negative.
 *
 * Balance = signed sum of `amount` over the user's ledger rows.
 * CarbonTransaction / CarbonPurchase are append-only (DB triggers block
 * DELETE/UPDATE/TRUNCATE), so the ledger cannot be silently rewritten.
 */
export async function getLedgerBalance(userId: string): Promise<number> {
  const aggregate = await prisma.carbonTransaction.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return aggregate._sum.amount ? Number(aggregate._sum.amount) : 0;
}
