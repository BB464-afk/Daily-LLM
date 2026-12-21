import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { UserRole } from "@/types/next-auth";
import {
  getAdminPasswordHash,
  getNextAuthSecret,
  isAdminEmail,
  isDemoModeEnabled,
  isEmailAllowed,
  isProduction,
} from "./env";
import { verifyPassword } from "./password";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function deriveDisplayName(email: string): string {
  const local = email.split("@")[0] ?? "Employee";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const authOptions: NextAuthOptions = {
  secret: getNextAuthSecret(),
  providers: [
    CredentialsProvider({
      id: "email-access",
      name: "Email Sign-In",
      credentials: {
        email: { label: "Email ID", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase() ?? "";
        const password = credentials?.password ?? "";

        if (!email || !EMAIL_PATTERN.test(email)) {
          throw new Error("INVALID_EMAIL");
        }

        // Admin account strictly requires password verification against the salted scrypt hash.
        if (isAdminEmail(email)) {
          const storedHash = getAdminPasswordHash();
          if (!storedHash) {
            throw new Error("ADMIN_NOT_CONFIGURED");
          }
          if (!password) {
            throw new Error("ADMIN_PASSWORD_REQUIRED");
          }
          if (!verifyPassword(password, storedHash)) {
            throw new Error("INVALID_ADMIN_PASSWORD");
          }

          return {
            id: `admin:${email}`,
            email,
            name: "Admin",
            image: null,
            role: "admin" satisfies UserRole,
          };
        }

        // Standard reader sign-in via email ID (checked against APPROVED_EMAILS / ALLOW_ANY_EMAIL_SIGNIN).
        if (!isEmailAllowed(email)) {
          throw new Error("EMAIL_NOT_APPROVED");
        }

        return {
          id: `reader:${email}`,
          email,
          name: deriveDisplayName(email),
          image: null,
          role: "reader" satisfies UserRole,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
    updateAge: 24 * 60 * 60,
  },
  pages: {
    signIn: "/sign-in",
    error: "/unauthorized",
  },
  cookies: {
    sessionToken: {
      name: isProduction()
        ? "__Secure-hb-pulse.session-token"
        : "hb-pulse.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProduction(),
      },
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const email = user.email?.trim().toLowerCase() ?? "";
        token.email = email;
        token.name = user.name ?? deriveDisplayName(email);
        token.picture = null;
        token.role = user.role === "admin" && isAdminEmail(email) ? "admin" : "reader";
        token.isDemo = isDemoModeEnabled();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const email = (token.email as string | undefined) ?? "";
        session.user.email = email;
        session.user.name = (token.name as string | undefined) ?? deriveDisplayName(email);
        session.user.image = null;
        session.user.role =
          token.role === "admin" && isAdminEmail(email) ? "admin" : "reader";
        session.user.isDemo = Boolean(token.isDemo && isDemoModeEnabled());
      }
      return session;
    },
  },
};

export interface AuthorizedUser {
  email: string;
  name: string;
  image: string | null;
  role: UserRole;
  isDemo: boolean;
}

/**
 * Re-validates the authenticated session and role on every server-side request
 * (Server Components & Route Handlers).
 */
export async function getAuthorizedUser(): Promise<AuthorizedUser | null> {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;

  const isAdminSession = session?.user?.role === "admin" && isAdminEmail(email);

  if (!isAdminSession && !isEmailAllowed(email)) {
    return null;
  }

  return {
    email,
    name: session?.user?.name || (isAdminSession ? "Admin" : deriveDisplayName(email)),
    image: null,
    role: isAdminSession ? "admin" : "reader",
    isDemo: Boolean(session?.user?.isDemo && isDemoModeEnabled()),
  };
}
