export type PiNetworkMode = 'testnet' | 'mainnet';

const ALLOWED_HORIZON_HOSTS: Record<PiNetworkMode, string> = {
  testnet: 'api.testnet.minepi.com',
  mainnet: 'api.mainnet.minepi.com',
};

const PLACEHOLDER_ARCHIVE_WALLET =
  'ARCHIVE_WALLET_ADDRESS_PLACEHOLDER_SET_IN_ENV';

export function getArchiveConfig(network: PiNetworkMode): {
  horizonHost: string;
  targetWallet: string;
  expectedAmount: string;
  configured: boolean;
} {
  const envWallet = process.env['ARCHIVE_WALLET_ADDRESS']?.trim();
  const isValidEnv = Boolean(envWallet && /^G[A-Z2-7]{55}$/.test(envWallet));

  return {
    horizonHost: ALLOWED_HORIZON_HOSTS[network],
    targetWallet: isValidEnv ? envWallet! : PLACEHOLDER_ARCHIVE_WALLET,
    expectedAmount: network === 'mainnet' ? '0.01' : '0.0000001',
    configured: isValidEnv,
  };
}

interface HorizonPaymentRecord {
  id: string;
  type: string;
  from?: string;
  to?: string;
  amount?: string;
  asset_type?: string;
  transaction_hash: string;
  created_at: string;
  transaction_successful?: boolean;
}

interface HorizonTxDetail {
  hash: string;
  memo_type?: string;
  memo?: string;
  source_account: string;
  successful: boolean;
  created_at: string;
}

function buildAllowlistedHorizonUrl(network: PiNetworkMode, path: string): URL {
  const host = ALLOWED_HORIZON_HOSTS[network];
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return new URL(`https://${host}${safePath}`);
}

export async function checkHorizonForChallenge(params: {
  network: PiNetworkMode;
  targetWallet: string;
  challengeCode: string;
  expectedAmount: string;
  createdAfter: Date;
}): Promise<{
  found: boolean;
  txHash?: string;
  sourceAccount?: string;
  amount?: string;
  error?: string;
  checkedCount?: number;
}> {
  if (!/^G[A-Z2-7]{55}$/.test(params.targetWallet)) {
    return {
      found: false,
      error:
        'Official archive wallet address is not yet configured. Set ARCHIVE_WALLET_ADDRESS in server environment settings to your 56-character Pi public wallet address.',
    };
  }

  try {
    const paymentsUrl = buildAllowlistedHorizonUrl(
      params.network,
      `/accounts/${encodeURIComponent(params.targetWallet)}/payments?order=desc&limit=40&include_failed=false`,
    );

    const paymentsResp = await fetch(paymentsUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!paymentsResp.ok) {
      return {
        found: false,
        error: `Horizon API returned HTTP ${paymentsResp.status} while checking incoming payments.`,
      };
    }

    const data = (await paymentsResp.json()) as {
      _embedded?: { records?: HorizonPaymentRecord[] };
    };
    const records = data._embedded?.records ?? [];
    const minAmount = Number(params.expectedAmount);

    let checkedCount = 0;
    for (const rec of records) {
      if (rec.type !== 'payment' || rec.asset_type !== 'native') continue;
      if (rec.to !== params.targetWallet || !rec.from || !rec.amount) continue;
      if (rec.transaction_successful === false) continue;

      const recTime = new Date(rec.created_at).getTime();
      if (recTime < params.createdAfter.getTime() - 60_000) continue;
      if (Number(rec.amount) < minAmount) continue;

      checkedCount += 1;
      const txUrl = buildAllowlistedHorizonUrl(
        params.network,
        `/transactions/${encodeURIComponent(rec.transaction_hash)}`,
      );
      const txResp = await fetch(txUrl.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      });
      if (!txResp.ok) continue;

      const tx = (await txResp.json()) as HorizonTxDetail;
      if (
        tx.successful &&
        tx.memo_type === 'text' &&
        (tx.memo ?? '').trim().toUpperCase() === params.challengeCode.toUpperCase()
      ) {
        return {
          found: true,
          txHash: tx.hash,
          sourceAccount: tx.source_account || rec.from,
          amount: rec.amount,
          checkedCount,
        };
      }
    }

    return { found: false, checkedCount };
  } catch (error) {
    console.error('Horizon polling error:', error);
    return {
      found: false,
      error: 'Unable to reach Pi Horizon API right now. Please try again shortly.',
    };
  }
}

export async function lookupPublicAccountOnHorizon(
  network: PiNetworkMode,
  walletAddress: string,
): Promise<{
  reachable: boolean;
  exists: boolean;
  balance?: string;
  sequence?: string;
}> {
  if (!/^G[A-Z2-7]{55}$/.test(walletAddress)) {
    return { reachable: false, exists: false };
  }
  try {
    const accountUrl = buildAllowlistedHorizonUrl(
      network,
      `/accounts/${encodeURIComponent(walletAddress)}`,
    );
    const resp = await fetch(accountUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (resp.status === 404) {
      return { reachable: true, exists: false };
    }
    if (!resp.ok) {
      return { reachable: false, exists: false };
    }
    const account = (await resp.json()) as {
      sequence?: string;
      balances?: { asset_type: string; balance: string }[];
    };
    const native = account.balances?.find((b) => b.asset_type === 'native');
    return {
      reachable: true,
      exists: true,
      balance: native?.balance,
      sequence: account.sequence,
    };
  } catch {
    return { reachable: false, exists: false };
  }
}
