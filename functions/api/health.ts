export const onRequestGet: PagesFunction = async () => {
  return Response.json({
    ok: true,
    service: 'accord-cover-web',
    timestamp: new Date().toISOString(),
  });
};
