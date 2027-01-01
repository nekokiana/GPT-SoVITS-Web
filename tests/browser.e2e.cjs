const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs/promises')
const { launch } = require('./browser-options.cjs')
const { allowedRequest } = require('./network.cjs')

// Run against a static build with a locally provided, non-sensitive English WAV.
const url = process.env.GSV_TEST_URL || 'http://127.0.0.1:5187/'
const reference = process.env.GSV_REFERENCE
const transcript = process.env.GSV_TRANSCRIPT
const base = process.env.GSV_RESULTS || '.work/browser'
const allowed = [new URL(url).origin, ...JSON.parse(process.env.GSV_MODEL_ORIGINS || '[]')]
let browser, page
const requests = [], violations = [], errors = [], threads = []
const button = name => page.getByRole('button', { name, exact: true })
const press = name => button(name).click()
const radio = name => page.getByRole('radio', { name, exact: true }).check()
const setNumber = async (name, value) => {
  const input = page.getByRole('spinbutton', { name, exact: true })
  await input.fill(String(value))
  await input.blur()
}
const snap = name => page.screenshot({ path: path.join(base, name + '.png'), fullPage: true, animations: 'disabled' })
const modelFiles = () => requests.filter(s => /\.(?:onnx|pack|f32|txt|json)$/.test(s) && !s.endsWith('/manifest.json'))
const progressBar = () => page.locator('.target').getByRole('progressbar', { name: '总进度' })
const statusHeight = () => page.locator('.target .run-status').evaluate(el => el.offsetHeight)

before(async () => {
  await fs.mkdir(base, { recursive: true })
  browser = await launch()
  page = await browser.newPage()
  page.setDefaultTimeout(15000)
  if (process.env.GSV_ISOLATED === '1') {
    page.on('worker', worker => {
      worker.evaluate(() => self.name).then(name => {
        if (name.startsWith('em-pthread')) threads.push(name)
      }).catch(() => {})
    })
  }
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', req => {
    const u = new URL(req.url())
    if (u.protocol === 'blob:' || u.protocol === 'data:') return
    if (!allowedRequest(req, allowed)) violations.push(u.origin + u.pathname)
    if (!req.redirectedFrom()) requests.push(u.pathname)
  })
  await page.goto(url)
  await page.locator('.workspace').waitFor()
  if (process.env.GSV_ISOLATED === '1') assert.ok(await page.evaluate(() => crossOriginIsolated))
})
after(async () => {
  await browser?.close()
  assert.deepEqual(violations, [], 'page should only load static assets')
  assert.deepEqual(errors, [], 'unexpected page error')
})

test('form validation, manual splitting and version-specific settings', async () => {
  assert.deepEqual(modelFiles(), [])
  const height = await statusHeight()
  assert.ok(await progressBar().isVisible())
  assert.equal(await progressBar().getAttribute('aria-valuetext'), '0%')
  assert.equal(await page.locator('.target .message').innerText(), '等待合成')
  await press('合成语音')
  assert.match(await page.getByRole('alert').innerText(), /参考音频/)
  assert.equal(await statusHeight(), height)
  const target = page.locator('#target')
  const text = '第一句。第二句！这次一共 3.14 秒。'
  await target.fill(text)
  assert.match(await page.locator('.metrics').innerText(), /1 段/)
  await press('手动切分')
  assert.equal(await page.locator('#mode').inputValue(), 'none')
  await page.locator('#mode').selectOption('punctuation')
  assert.equal(await page.locator('#preview').inputValue(), '第一句。\n第二句！\n这次一共 3.14 秒。')
  await press('取消')
  assert.equal(await target.inputValue(), text)
  await press('手动切分')
  await page.locator('#mode').selectOption('punctuation')
  await press('应用切分')
  assert.match(await page.locator('.metrics').innerText(), /3 段/)
  await press('清空文本')
  assert.equal(await target.inputValue(), '')
  await page.getByLabel('无参考文本模式').check()
  assert.equal(await page.locator('#prompt').isDisabled(), true)
  await radio('v5turbo')
  const hint = page.locator('#steps-hint')
  const cfg = page.getByRole('slider', { name: 'CFG', exact: true })
  const cfgTop = await cfg.evaluate(el => el.offsetTop)
  for (const n of ['4', '8', '16', '32']) {
    await radio(n)
    assert.ok(await hint.isVisible())
    assert.match(await hint.innerText(), /电音.*增加步数/)
    assert.equal(await cfg.evaluate(el => el.offsetTop), cfgTop)
  }
  assert.equal(await page.locator('#prompt').isDisabled(), false)
  assert.equal(await button('添加辅助音频').count(), 0)
  await radio('16')
  await press('高级设置')
  await page.locator('#cache-mode').selectOption('auto')
  await setNumber('前置层数 fn', 6)
  await setNumber('阈值 thr', 0.04)
  await radio('8')
  assert.equal(await page.locator('#cache-mode').isDisabled(), true)
  await press('高级设置')
  await setNumber('CFG数值', 0.35)
  await setNumber('语速数值', 1.5)
  await press('恢复默认')
  assert.equal(await page.getByRole('radio', { name: '4', exact: true }).isChecked(), true)
  assert.equal(await page.getByRole('slider', { name: '语速', exact: true }).inputValue(), '1')
  await radio('v2ProPlus')
  assert.equal(await hint.count(), 0)
  await page.getByLabel('无参考文本模式').uncheck()
  await page.getByLabel('合成文本语种').selectOption('auto_yue')
  await page.getByLabel('参考音频语种').selectOption('auto_yue')
  for (const width of [320, 390, 768, 980, 1366]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= document.documentElement.clientWidth))
  }
  await page.getByLabel('合成文本语种').selectOption('all_zh')
  await page.getByLabel('参考音频语种').selectOption('all_zh')
  await snap('home')
})

test('recording cancellation and automatic stop use only simulated media tracks', async () => {
  await page.evaluate(() => {
    const context = new AudioContext()
    window.testAudio = context
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => {
        await context.resume()
        const source = context.createOscillator()
        const destination = context.createMediaStreamDestination()
        source.connect(destination)
        source.start()
        window.testAudioTrack = destination.stream.getAudioTracks()[0]
        return destination.stream
      },
    })
  })
  try {
    await press('录音')
    await button('停止').waitFor()
    assert.ok(await button('合成语音').isDisabled())
    if (reference) {
      await press('模型管理')
      const download = page.getByRole('button', { name: /缓存当前模型/ })
      await download.waitFor()
      assert.ok(await download.isDisabled())
      await press('关闭')
    }
    await press('取消')
    assert.equal(await page.evaluate(() => window.testAudioTrack.readyState), 'ended')
    await press('录音')
    await button('播放参考音频').waitFor({ timeout: 18000 })
    assert.equal(await page.evaluate(() => window.testAudioTrack.readyState), 'ended')
    assert.match(await page.locator('.file-row').first().innerText(), /麦克风录音/)
    await press('移除参考音频')
    assert.ok(await button('合成语音').isEnabled())
  } finally {
    await page.evaluate(async () => {
      delete navigator.mediaDevices.getUserMedia
      await window.testAudio.close()
    })
  }
})

test('late responses from a closed manager cannot overwrite the selected version', { skip: !reference }, async () => {
  await radio('v5turbo')
  await press('模型管理')
  await press('读取在线清单')
  const name = page.locator('.manager .bundle strong').last()
  await name.filter({ hasText: 'v5turbo' }).waitFor()
  const oldManifest = await page.locator('.manager code').last().textContent()
  const resume = Promise.withResolvers()
  await page.route(oldManifest, async route => {
    await resume.promise
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>',
      headers: { 'access-control-allow-origin': '*' } })
  }, { times: 1 })
  try {
    const pending = page.waitForRequest(request => request.url() === oldManifest)
    await press('刷新清单')
    await pending
    await press('关闭')
    await radio('v2ProPlus')
    await press('模型管理')
    await press('读取在线清单')
    await name.filter({ hasText: 'v2ProPlus' }).waitFor()
    const done = page.waitForEvent('requestfinished', { predicate: request => request.url() === oldManifest })
    resume.resolve()
    await done
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.equal(await page.locator('.manager .error').count(), 0)
    assert.match(await name.innerText(), /v2ProPlus/)
  } finally {
    resume.resolve()
    await press('关闭')
  }
})

test('download and verify the current package, detect cache hits', { skip: !reference }, async () => {
  await press('模型管理')
  await press('读取在线清单')
  const ready = page.locator('.manager').getByText(/已缓存并通过校验/)
  await page.getByRole('button', { name: /缓存当前模型/ }).click()
  await ready.waitFor({ timeout: 180000 })
  await button('校验缓存').waitFor()
  const count = modelFiles().length
  assert.ok(count >= 10)
  await press('校验缓存')
  await ready.waitFor({ timeout: 90000 })
  assert.equal(modelFiles().length, count)
  // Corrupt a small cached file without changing its size. A SHA mismatch
  // must trigger exactly one fresh download and a repair in this test origin.
  const repaired = await page.evaluate(async () => {
    const url = document.querySelector('.manager code').textContent
    const { files } = await (await fetch(url, { credentials: 'omit' })).json()
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('gpt-sovits-onnx-v1')
    const file = await dir.getFileHandle(files.vocabulary.sha256)
    const bytes = new Uint8Array(await (await file.getFile()).arrayBuffer())
    bytes[0] ^= 1
    const writer = await file.createWritable()
    await writer.write(bytes)
    await writer.close()
    return files.vocabulary.file
  })
  await press('校验缓存')
  await ready.waitFor({ timeout: 90000 })
  assert.equal(modelFiles().length, count + 1)
  assert.ok(modelFiles().at(-1).endsWith('/' + repaired))
  await press('关闭')
})

async function observeProgress() {
  await page.locator('.target').evaluate(panel => {
    const bar = panel.querySelector('progress')
    const y = () => panel.querySelector('.generate').getBoundingClientRect().top + window.scrollY
    const top = y()
    const values = []
    const failures = new Set()
    const observer = new MutationObserver(() => {
      const message = panel.querySelector('.message')
      if (!bar.isConnected || !bar.offsetHeight || !message?.innerText.trim()) failures.add('missing progress or message')
      const text = message?.querySelector('span')
      if (text && text.getBoundingClientRect().bottom > bar.getBoundingClientRect().top) failures.add('status overlaps bar')
      if (Math.abs(top - y()) > 0.5) failures.add('controls shifted')
      if (message?.classList.contains('running')) {
        if (bar.position < 0 || bar.position >= 1) failures.add('indeterminate or premature completion')
        if (bar.value < values.at(-1)) failures.add('progress reversed')
        values.push(bar.value)
      }
    })
    observer.observe(panel, { childList: true, subtree: true, attributes: true, characterData: true })
    window.readProgress = () => {
      observer.disconnect()
      return { failures: Array.from(failures), updates: new Set(values).size, value: bar.value }
    }
  })
}

async function checkProgress(completed) {
  const { failures, updates, value } = await page.evaluate(() => window.readProgress())
  assert.deepEqual(failures, [])
  assert.equal(value === 1, completed)
  if (completed) assert.ok(updates > 3, 'expected incremental progress before completion')
}

async function generate(name, rate) {
  await observeProgress()
  await press('合成语音')
  await button('停止合成').waitFor()
  const before = await page.evaluate(() => scrollY)
  await button('合成语音').waitFor({ timeout: 360000 })
  await checkProgress(true)
  assert.equal(await page.evaluate(() => scrollY), before)
  assert.equal(await progressBar().getAttribute('aria-valuetext'), '100%')
  const errors = await page.locator('.error').allInnerTexts()
  assert.deepEqual(errors, [])
  const meta = await page.locator('.result-meta').innerText()
  if (process.env.GSV_GPU === '1') assert.match(meta, /WebGPU/)
  if (process.env.GSV_GPU === '0') assert.match(meta, /WASM/)
  console.log(name, meta)
  await snap(name)
  await press('播放合成结果')
  await button('暂停合成结果').waitFor()
  await press('暂停合成结果')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: '下载 WAV' }).click()
  const file = path.join(base, name + '.wav')
  await (await downloadPromise).saveAs(file)
  const wav = await fs.readFile(file)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(24), rate)
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  assert.ok(wav.length > rate)
  let power = 0
  for (let i = 44; i < wav.length; i += 2) power += wav.readInt16LE(i) ** 2
  assert.ok(power / (wav.length / 2) > 1000, 'non-silent waveform')
  return (wav.length - 44) / (2 * rate)
}

test('upload, stop, synthesize both versions, change speed and download', { skip: !reference || !transcript }, async () => {
  const input = page.locator('input[type=file]:not([multiple]):not([webkitdirectory])')
  await input.setInputFiles({ name: 'invalid.wav', mimeType: 'audio/wav', buffer: Buffer.from('invalid') })
  await page.getByText(/无法解码/).waitFor()
  await input.setInputFiles(reference)
  await button('播放参考音频').waitFor()
  await page.locator('#prompt').fill(transcript)
  await page.getByLabel('参考音频语种').selectOption('en')
  await page.locator('#target').fill('你好，今天天气很好。')
  await press('高级设置')
  await setNumber('随机种子', 5213)
  await press('高级设置')
  await observeProgress()
  await press('合成语音')
  await press('停止合成')
  await page.getByText('已停止合成').waitFor()
  await checkProgress(false)
  const viewport = page.viewportSize()
  await page.setViewportSize({ width: 320, height: 780 })
  const duration = await generate('v2pp', 32000)
  await page.setViewportSize(viewport)
  if (process.env.GSV_ISOLATED === '1' && await page.evaluate(() => navigator.hardwareConcurrency > 1)) {
    assert.ok(threads.length > 0, 'expected a separate ONNX Runtime thread pool')
  }
  await page.locator('input[type=file][multiple]').setInputFiles([reference, reference])
  await page.getByText(/2 段辅助音频/).waitFor()
  await press('高级设置')
  await page.getByLabel('复用上次语义').check()
  await setNumber('语速数值', 1.5)
  const next = await generate('v2pp-speed', 32000)
  assert.ok(next < duration)
  assert.match(await page.locator('.result-meta').innerText(), /已复用语义/)
  await press('恢复默认')
  await setNumber('随机种子', 5213)
  await press('高级设置')
  await radio('v5turbo')
  await page.locator('#prompt').fill('')
  await press('合成语音')
  assert.match(await page.getByRole('alert').innerText(), /参考文本/)
  await page.locator('#prompt').fill(transcript)
  await generate('v5t', 48000)
  await press('模型管理')
  await press('清空缓存')
  await press('确认清空')
  await page.getByText(/已清空两个版本/).waitFor()
  await page.locator('.bundle').first().waitFor()
  for (const item of await page.locator('.bundle .row span').allInnerTexts()) assert.match(item, /^0 MB/)
  await press('关闭')
})


// Fault injection is local to the isolated test page. The second, unmodified
// worker must run the actual CPU pipeline with the same request and seed.
test('device creation failure retries through WASM and preserves the chosen seed',
  { skip: !reference || process.env.GSV_GPU !== '1' }, async () => {
    await page.reload()
    // The packaged engine creates its module worker from a Blob. Intercept
    // only its first JavaScript URL, leaving all media and the retry intact.
    await page.evaluate(() => {
      const original = URL.createObjectURL
      URL.createObjectURL = function (blob) {
        if (!blob.type?.startsWith('text/javascript')) return original.call(this, blob)
        URL.createObjectURL = original
        window.failedDevice = true
        const fault = 'GPUAdapter.prototype.requestDevice=async()=>{throw Error("test device unavailable")};'
        return original.call(this, new Blob([fault, blob], { type: blob.type }))
      }
    })
    await page.locator('input[type=file]:not([multiple]):not([webkitdirectory])').setInputFiles(reference)
    await button('播放参考音频').waitFor()
    await page.locator('#target').fill('Today is a good day.')
    await page.getByLabel('合成文本语种').selectOption('en')
    await press('高级设置')
    await setNumber('随机种子', 5321)
    await observeProgress()
    await press('合成语音')
    await button('停止合成').waitFor()
    await button('合成语音').waitFor({ timeout: 180000 })
    assert.ok(await page.evaluate(() => window.failedDevice))
    await checkProgress(true)
    assert.deepEqual(await page.locator('.error').allInnerTexts(), [])
    assert.match(await page.locator('.warning').first().innerText(), /WASM.*重试/)
    const meta = await page.locator('.result-meta').innerText()
    assert.match(meta, /WASM/)
    assert.match(meta, /5321/)
  })

test('local ONNX directory synthesizes both versions without remote weights',
  { skip: !process.env.GSV_LOCAL_DIR || !reference || !transcript }, async () => {
    await page.goto(url)
    await page.route('**/manifest.json*', route => route.abort())
    await press('模型管理')
    await page.locator('#backend').selectOption(process.env.GSV_GPU === '1' ? 'webgpu' : 'wasm')
    await page.locator('input[webkitdirectory]').setInputFiles(path.resolve(process.env.GSV_LOCAL_DIR))
    await button('切回在线模型').waitFor()
    await page.locator('.bundle').nth(1).waitFor()
    await snap('local-directory')
    await button('关闭').filter({ visible: true }).click()
    const start = requests.length
    await page.locator('input[type=file]:not([multiple]):not([webkitdirectory])').setInputFiles(reference)
    await button('播放参考音频').waitFor()
    await page.locator('#prompt').fill(transcript)
    await page.getByLabel('参考音频语种').selectOption('en')
    await page.locator('#target').fill('你好，今天天气很好。')
    await generate('local-v2pp', 32000)
    await radio('v5turbo')
    await generate('local-v5t', 48000)
    assert.deepEqual(requests.slice(start).filter(p => /\.(onnx|json|pack|f32)$/.test(p)), [])
  })
