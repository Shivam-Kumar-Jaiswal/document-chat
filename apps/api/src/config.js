const { JWT_SECRET, INTERNAL_API_KEY, AI_SERVICE_URL } = process.env;

if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET is missing or too short in .env');
}
if (!INTERNAL_API_KEY || INTERNAL_API_KEY.length < 16) {
  throw new Error('INTERNAL_API_KEY is missing or too short in .env');
}

export const config = {
  jwtSecret: JWT_SECRET,
  jwtExpiresIn: '1d',
  internalApiKey: INTERNAL_API_KEY,
  aiServiceUrl: AI_SERVICE_URL || 'http://localhost:8000',
};