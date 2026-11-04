import NextAuth, { type DefaultSession } from 'next-auth';
import Google from 'next-auth/providers/google';
import { accountUser, admit } from '@/lib/auth/admit';

declare module 'next-auth' {
  interface Session {
    user: { id?: string } & DefaultSession['user'];
  }
}

// Google only. The signIn callback is the boundary (lib/auth/admit.ts); the
// token then carries our own user id, which lib/auth/session.ts checks against
// the database on every request.

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [Google],
  session: { strategy: 'jwt' },
  pages: { signIn: '/', error: '/no-invite' },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google' || !profile?.email || !account.providerAccountId)
        return false;
      const result = await admit({
        googleId: account.providerAccountId,
        email: profile.email,
        emailVerified: profile.email_verified === true,
        name: profile.name ?? '',
        image: typeof profile.picture === 'string' ? profile.picture : null,
      });
      return 'userId' in result ? true : `/no-invite?why=${result.refuse}`;
    },
    async jwt({ token, account }) {
      if (account?.providerAccountId)
        token.userId = await accountUser(account.provider, account.providerAccountId);
      return token;
    },
    async session({ session, token }) {
      if (typeof token.userId === 'string') session.user.id = token.userId;
      return session;
    },
  },
});
