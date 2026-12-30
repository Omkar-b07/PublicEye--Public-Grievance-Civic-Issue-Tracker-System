// Never log driver messages, stacks or index values. They may include credentials or PII.
const settings = new Map([
  ['Configure JWT_SECRET with at least 32 random characters.', 'invalid JWT_SECRET'],
  ['Set CLIENT_ORIGINS to explicit HTTPS origins.', 'invalid CLIENT_ORIGINS'],
  ['Invalid access token expiry.', 'invalid ACCESS_TOKEN_EXPIRE_MINUTES'],
  ['Invalid proxy configuration.', 'invalid TRUST_PROXY_HOPS'],
]);

function mongoReason(error) {
  const code = error?.code;
  if (code === 18 || error?.codeName === 'AuthenticationFailed' ||
      (code === 8000 && /bad auth|authentication failed/i.test(error.message))) return 'authentication failed';
  if (code === 13 || error?.codeName === 'Unauthorized') return 'insufficient database permissions';
  if (code === 11000) return 'duplicate key';
  if (code === 85 || code === 86) return 'index conflict';
  if (error?.name === 'MongoParseError' || error instanceof URIError || code === 'ERR_INVALID_URL') return 'invalid URI';
  if (['ENOTFOUND', 'ENODATA', 'EAI_AGAIN', 'ESERVFAIL'].includes(code) ||
      error?.syscall === 'querySrv' || error?.syscall === 'queryTxt') return 'DNS lookup failed';
  if (/^(ERR_SSL_|ERR_TLS_|CERT_|UNABLE_TO_VERIFY_|UNABLE_TO_GET_ISSUER_|DEPTH_ZERO_)/.test(code)) return 'TLS error';
  if (['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'ENETUNREACH'].includes(code)) return 'network failure';
}

export function startupFailure(stage, error) {
  if (stage === 'configuration') return settings.get(error?.message) ?? 'configuration error';
  if (stage === 'missing MONGODB_URI') return 'missing MONGODB_URI';
  if (stage === 'HTTP listener') return 'HTTP listener failed';
  if (stage !== 'MongoDB connection') return 'unknown startup error';

  const indexes = error?.message === 'MongoDB index initialization failed';
  const label = indexes ? 'MongoDB index initialization' : 'MongoDB connection';
  const driver = indexes ? error.cause : error;
  const errors = [driver, driver?.cause];
  // Server selection failures can wrap the useful error in a topology description.
  for (const server of driver?.reason?.servers?.values?.() ?? []) {
    errors.push(server.error, server.error?.cause);
  }
  for (const entry of errors) {
    const reason = mongoReason(entry);
    if (reason) return label + ': ' + reason;
  }
  if (['MongooseServerSelectionError', 'MongoServerSelectionError'].includes(driver?.name)) {
    return label + ': server selection failed';
  }
  return label + ' failed';
}
