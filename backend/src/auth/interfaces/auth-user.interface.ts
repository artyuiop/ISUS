export interface AuthenticatedUser {
  sub: string;
  email: string;
  role: 'user' | 'admin';
  sid: string;
}