const port = process.env.PORT ?? '3000';
const url = `http://127.0.0.1:${port}/api/health`;

try {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(4000),
  });

  if (!response.ok) {
    console.error(`Health check failed: HTTP ${response.status}`);
    process.exit(1);
  }

  const body = await response.json();
  if (body.status !== 'ok') {
    console.error('Health check failed: unexpected response');
    process.exit(1);
  }
} catch (error) {
  const message =
    error instanceof Error ? error.message : 'Unknown health check error';
  console.error(`Health check failed: ${message}`);
  process.exit(1);
}
