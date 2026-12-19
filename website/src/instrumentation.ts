// Next.js calls this for every error thrown while rendering a page or running an API route.
export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routePath: string; routeType: string }) {
  const { report } = await import("./server/errors");
  await report(err, { where: `${request.method} ${context.routePath}`, extra: { path: request.path, type: context.routeType } });
}
