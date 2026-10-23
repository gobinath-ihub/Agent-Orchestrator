export interface TokenScaleInfo {
  compact: string;
  exact: string;
  scaleTier: string;
  badgeClass: string;
  costEst: string;
}

export function formatTokenScale(tokens: number): TokenScaleInfo {
  const t = Math.max(0, Math.round(tokens || 0));
  let compact = t.toString();
  let scaleTier = 'Units';
  let badgeClass = 'text-blue-500 bg-blue-500/10 border-blue-500/20';

  if (t >= 1_000_000_000) {
    compact = `${(t / 1_000_000_000).toFixed(2)}B`;
    scaleTier = 'Billion Level (B-Scale)';
    badgeClass = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
  } else if (t >= 1_000_000) {
    compact = `${(t / 1_000_000).toFixed(2)}M`;
    scaleTier = 'Million Level (M-Scale)';
    badgeClass = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
  } else if (t >= 1_000) {
    compact = `${(t / 1_000).toFixed(2)}K`;
    scaleTier = 'Thousands Level (K-Scale)';
    badgeClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
  }

  // Estimated real cost at ~$0.80 per 1M tokens (blended standard pricing for Nemotron / Llama / Claude)
  const cost = (t / 1_000_000) * 0.80;
  const costEst = cost < 0.001 ? '< $0.001' : `$${cost.toFixed(4)}`;

  return {
    compact,
    exact: t.toLocaleString(),
    scaleTier,
    badgeClass,
    costEst
  };
}
