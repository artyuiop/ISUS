export interface SafeUser {
  sub: string;
  fname: string;
  lname: string;
  email: string;
  role: string;
  status: string;
  createdAt: Date;
}

export interface UserWithPassword extends SafeUser {
  password: string;
}

export interface CreateUserData {
  fname: string;
  lname: string;
  email: string;
  hashedPassword: string;
}
