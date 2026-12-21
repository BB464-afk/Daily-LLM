import "next-auth";

export type UserRole = "admin" | "reader";

declare module "next-auth" {
  interface User {
    role?: UserRole;
  }

  interface Session {
    user: {
      email: string;
      name: string;
      image: string | null;
      role: UserRole;
      isDemo?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    isDemo?: boolean;
  }
}
