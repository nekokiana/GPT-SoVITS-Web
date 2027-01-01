import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowedRequest } from './network.cjs'

const hub = 'https://modelscope.cn'
const cdn = 'https://cdn-lfs-cn-1.modelscope.cn/asset'
const allowed = [hub, 'http://localhost:5173']
function get(url, from, method = 'GET', body = null) {
  return { url: () => url, redirectedFrom: () => from, method: () => method, postData: () => body }
}
const origin = get(hub + '/models/leletxh/GPT-SoVITS-ONNX/resolve/master/gpt/gpt.onnx')

test('recognize ModelScope asset redirects only from a permitted model download', () => {
  assert.ok(allowedRequest(origin, allowed))
  assert.ok(allowedRequest(get(cdn, origin), allowed))
  assert.ok(allowedRequest(get(cdn, get(cdn, origin)), allowed))
  assert.ok(allowedRequest(get('http://localhost:5173/assets/app.js'), allowed))
  for (const invalid of [
    get(cdn), get(cdn, get(hub + '/other')), get(cdn, get('http://localhost:5173/')),
    get('https://cdn-lfs-cn-1.modelscope.cn.example.org/asset', origin),
    get('https://other.example.org/', origin), get(cdn.replace('https:', 'http:'), origin),
    get(cdn, origin, 'POST'), get(cdn, origin, 'GET', 'data'), get(hub, null, 'POST'),
    get(cdn, get('https://other.example.org/', origin)),
  ]) assert.equal(allowedRequest(invalid, allowed), false)
  assert.equal(allowedRequest(get(cdn, origin), []), false)
})
