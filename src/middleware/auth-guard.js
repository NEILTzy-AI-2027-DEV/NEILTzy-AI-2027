
import { authenticateRequest } from "./auth.js";

export async function requireUser(request, env) {
  const authentication = await authenticateRequest(
    request,
    env
  );

  if (!authentication.authenticated) {
    return {
      authorized: false,
      response: authentication.response
    };
  }

  return {
    authorized: true,
    userId: authentication.userId
  };
}
