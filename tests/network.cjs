// CDN requests must be traceable to an explicitly permitted ModelScope
// download. A direct request to the same storage host still fails the test.
const cdn = /^https:\/\/cdn-lfs(?:-[a-z0-9]+)*\.modelscope\.cn$/
const hub = 'https://modelscope.cn'

exports.allowedRequest = (request, allowed) => {
  for (let item = request; item; item = item.redirectedFrom()) {
    const url = new URL(item.url())
    if (item.method() !== 'GET' || item.postData() !== null || url.username || url.password) return false
    if (allowed.includes(url.origin)) {
      if (item === request) return true
      return url.origin === hub && /^\/models\/[^/]+\/[^/]+\/resolve\//.test(url.pathname)
    }
    if (!cdn.test(url.origin)) return false
  }
  return false
}
