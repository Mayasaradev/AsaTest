import { useState } from 'react';

const WALLETS = [
  { coin: 'BTC', addr: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
  { coin: 'ETH', addr: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0' },
  { coin: 'USDT (TRC20)', addr: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE' },
  { coin: 'SOL', addr: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' },
];

export function DonateSection() {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (addr: string, coin: string) => {
    try {
      await navigator.clipboard.writeText(addr);
      setCopied(coin);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div>
      <div className="section-title">Dukung Developer</div>
      <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginBottom: 12 }}>
        Aplikasi ini open-source dan gratis. Kalau bermanfaat, kamu bisa mendukung pengembangan:
      </p>
      {WALLETS.map((w) => (
        <div key={w.coin} className="wallet-row">
          <div className="wallet-head">
            <span className="wallet-coin">{w.coin}</span>
            <button
              className={`copy-btn ${copied === w.coin ? 'copied' : ''}`}
              onClick={() => copy(w.addr, w.coin)}
            >
              {copied === w.coin ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <div className="wallet-address">{w.addr}</div>
        </div>
      ))}
    </div>
  );
}
