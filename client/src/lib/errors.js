// Turns raw wallet / ethers / network errors into short, human-friendly messages.
// Server (API) errors already carry a user-facing message, so they are passed through untouched.

const raw = (e) => {
  if (e == null) return '';
  if (typeof e === 'string') return e;
  return String(e.shortMessage || e.reason || e.info?.error?.message || e.message || '');
};

export const isUserRejected = (e) => {
  if (!e || typeof e === 'string') return /user (rejected|denied)|rejected the request|request rejected|denied transaction/i.test(String(e || ''));
  const c = e.code ?? e.info?.error?.code;
  return c === 4001 || c === 'ACTION_REJECTED'
    || /user (rejected|denied)|rejected the request|request rejected|denied transaction/i.test(raw(e));
};

const clip = (s, n = 160) => {
  let t = String(s || '').replace(/\s+/g, ' ').trim();
  t = t.split(/\s\(|\s\{|\[/)[0].trim();           // drop "(action=..., data=...)" / JSON tails
  if (t.length > n) t = `${t.slice(0, n - 1).trimEnd()}…`;
  return t;
};

/** @returns {{ kind: string, title: string|null, text: string, tone: 'error'|'info' }} */
export function humanizeError(err, fallback = 'Something went wrong. Please try again.') {
  const msg = raw(err);
  const code = err?.code;

  if (isUserRejected(err)) {
    return { kind: 'cancelled', tone: 'info', title: 'Transaction cancelled', text: 'You cancelled the request in your wallet. Nothing was charged.' };
  }
  if (code === -32002 || /already pending|request of type .* already/i.test(msg)) {
    return { kind: 'pending', tone: 'info', title: 'Wallet request pending', text: 'A request is already open in your wallet. Open the wallet and approve or reject it.' };
  }
  if (code === 'INSUFFICIENT_FUNDS' || /insufficient funds for (gas|intrinsic)|insufficient funds/i.test(msg)) {
    return { kind: 'gas', tone: 'error', title: 'Not enough BNB for gas', text: 'Your wallet needs a little BNB to pay the network fee. Add BNB and try again.' };
  }
  if (/transfer amount exceeds balance|exceeds balance/i.test(msg)) {
    return { kind: 'balance', tone: 'error', title: 'Insufficient SFP balance', text: 'Your wallet does not hold enough SFP for this amount.' };
  }
  if (code === 'TRANSACTION_REPLACED') {
    return { kind: 'replaced', tone: 'error', title: 'Transaction replaced', text: err?.cancelled ? 'The transaction was cancelled from your wallet.' : 'The transaction was replaced by another one from your wallet.' };
  }
  if (code === 'UNPREDICTABLE_GAS_LIMIT' || code === 'CALL_EXCEPTION' || /execution reverted|cannot estimate gas/i.test(msg)) {
    return { kind: 'revert', tone: 'error', title: 'Transaction would fail', text: 'The network rejected this transaction. Check your SFP balance, BNB for gas and that you are on the right network.' };
  }
  if (code === 'NETWORK_ERROR' || code === 'SERVER_ERROR' || code === 'TIMEOUT' || /network|failed to fetch|timeout|timed out|could not coalesce|missing response/i.test(msg) && !err?.status) {
    return { kind: 'network', tone: 'error', title: 'Network problem', text: 'Could not reach the blockchain network. Check your connection and try again.' };
  }
  if (/switch your wallet to BNB|wrong network|not added to your wallet/i.test(msg)) {
    return { kind: 'chain', tone: 'error', title: 'Wrong network', text: clip(msg) };
  }
  if (err?.status) return { kind: 'server', tone: 'error', title: null, text: msg || fallback };   // API message, already friendly
  // Plain messages (written by us) stay as they are; only raw library noise is trimmed.
  const noisy = msg.length > 200 || /action=|version=|\{"|data="|\(code=/i.test(msg);
  return { kind: 'other', tone: 'error', title: null, text: (noisy ? clip(msg) : msg) || fallback };
}