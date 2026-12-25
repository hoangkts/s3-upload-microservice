import "fastify";

export type AuthContext = {
  tokenId: string | null;
  name: string;
  scopes: string[];
  isBootstrapAdmin: boolean;
};

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext | null;
  }

  interface FastifyInstance {
    requireScopes: (scopes?: string[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
