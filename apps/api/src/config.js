const { JWT_SECRET } = process.env;

if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET is missing or too short in .env');
}

export const config = {
  jwtSecret: JWT_SECRET,
  jwtExpiresIn: '1d',
};