// Applies the new prices of 2026-11-16-returning-prices (approved by Luca on 16/11/2026).
// Run from GitHub: Actions → "DB fix" → script "2026-11-16-returning-prices-apply".
process.env.APPLY = 'true';
await import('./2026-11-16-returning-prices');
