// /book/* — novel-download pages published on this domain by a previous owner
// ("言情APP … txt全集下载"), still listed by some search engines. Nothing here
// ever belonged to this site, so answer 410 Gone (stronger than 404 for
// de-indexing). _redirects cannot emit 410, hence a Pages Function.
export const onRequest = () =>
  new Response('410 Gone — this page was removed and is not coming back.\n', {
    status: 410,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'x-robots-tag': 'noindex',
      'cache-control': 'public, max-age=86400',
    },
  });
