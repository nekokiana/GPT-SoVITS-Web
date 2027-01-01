# GPT-SoVITS WebUI

在浏览器内用原版 **v2ProPlus 或 v5turbo** 合成语音。Vue 3 提供界面，推理由独立的 [gpt-sovits-browser](https://github.com/nekokiana/GPT-SoVITS-JS) 包完成。部署只需静态文件。支持直接读取本地 ONNX 目录，也可由浏览器从 [ModelScope](https://modelscope.cn/models/leletxh/GPT-SoVITS-ONNX) 按需下载，参考录音、文本和输出音频都留在本机。

[在线体验](https://modelscope.cn/studios/leletxh/GPT-SoVITS-Web) · [下载静态网页](https://github.com/nekokiana/GPT-SoVITS-Web/releases/latest) · [JavaScript 推理包](https://github.com/nekokiana/GPT-SoVITS-JS/releases/latest)

![网页中的参考音频、合成文本和推理设置](docs/webui.png)

## 使用本地 ONNX

打开「模型管理」→「选择本地目录」，选择 [共享转换器](https://github.com/nekokiana/GPT-SoVITS-ONNX-Exporter) 导出的 models 根目录，或 [C++ 下载器](https://github.com/nekokiana/GPT-SoVITS-CPP) 已下载的目录。仅支持可信的完整目录。

- 目录必须包含 gpt 和至少一个声学模型子目录（v2ProPlus、v5turbo）。保留各自的 manifest.json、全部计算图和词典等资源。单个 ONNX、PT 或 CKPT 文件不能直接合成。
- 导入时检查结构和大小，推理时逐个检查 SHA-256。文件有误会停止并提示，绝不从网络替换本地权重。推理运行库使用网页自带的 WASM。
- 切换来源会释放旧推理实例。刷新后需重新选择目录。在线缓存管理请先点「读取在线清单」。
- 本地端到端测试可设置 GSV_LOCAL_DIR、GSV_REFERENCE、GSV_TRANSCRIPT 和 GSV_BROWSER 后运行 `node --test --test-name-pattern="local ONNX" tests/browser.e2e.cjs`。

## 开始使用

1. 在近期桌面版 Chromium 或 Edge 中通过 HTTPS 或 localhost 打开网页。在线模式首次按需下载约 2 GB 的资源，浏览器还需要足够的内存和存储空间。
2. 选择、拖入或录制有权使用的清晰单人语音。每段 3–10 秒，单文件上限 50 MiB，推荐 WAV。只在开始录音时请求麦克风权限。
3. 填写录音原话和语种，选择模型。输入合成文本，按“合成语音”或 Ctrl/⌘ + Enter。默认不切句，仅按显式换行分段。手动切分支持四句、50 字、中文句号、英文句号和标点五种方式，确认应用后才改变文本。
4. 状态文字和总进度条始终占用固定位置。加载、推理、分段和自动回退共用进度，完成后才到 100%。可中途停止，已下载并缓存的模型保留。
5. 在结果区试听、拖动波形或下载单声道 16 位 PCM WAV。刷新页面前请保存结果。

| 设置 | v2ProPlus | v5turbo |
| --- | --- | --- |
| 采样率 | 32 kHz | 48 kHz |
| 参考文本 | 可留空或勾选无参考文本模式 | 必填 |
| 辅助参考 | 支持多段，取其平均音色，主参考仍提供语义提示 | 只用主参考 |
| 扩散 | 无 | 4、8、16、32 步，CFG 0–2 |
| DiT 缓存 | 无 | 16、32 步可选自动、F4、F8、F16 和自定义参数 |

**v5turbo 的扩散步数较少时可能出现电音。** 默认 4 步，可逐步尝试 8、16 或 32 步。切换步数时提示保持显示。

支持中文、英文、日文、粤语、韩文和混合语种。两版都可设置语速、段间停顿、Top K、Top P、温度、重复惩罚、种子、复用语义和中文多音字消歧。调整语速或音色时，可勾选“复用上次语义”。相同版本、共用模型、目标文本、目标语种和消歧设置才会命中。

模型管理提供自动、WebGPU 和 CPU · WASM。自动模式优先使用硬件 WebGPU，设备不支持或 GPU 推理失败时会尝试 WASM。结果区显示实际后端、种子和耗时。选择 WebGPU 后仍可能有部分算子在 CPU 上执行。

## 静态部署

从 [Releases](https://github.com/nekokiana/GPT-SoVITS-Web/releases/latest) 下载并解压 `GPT-SoVITS-Web-0.1.0.zip`。将解压目录中的 `index.html`、`assets/`、`LICENSE.txt` 和 `licenses.md` 一起放在静态站点根目录或子目录。可以在解压目录使用本机 HTTP 服务预览。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

访问 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。直接双击 HTML 无法正常使用浏览器的模块、缓存和 Worker 能力。网页包含约 29 MB 的备用 ONNX Runtime Web 文件，权重和词典独立托管。

## 源码构建

使用 Node.js 22.12 以上和兼容的 pnpm。当前代码通过 GitHub Release 的固定版本 URL 引用 [gpt-sovits-browser 0.2.0](https://github.com/nekokiana/GPT-SoVITS-JS/releases/tag/v0.2.0)，锁文件中保留 SHA-512 完整性摘要。安装依赖时需要能读取 GitHub Release。无须预先克隆推理仓库或安装 Python。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm build
pnpm preview --host 127.0.0.1 --port 5187 --strictPort
```

打开 [http://127.0.0.1:5187/](http://127.0.0.1:5187/)。开发时使用 `pnpm dev`，生产环境只需部署 `dist/`。

### 自定义模型地址

默认构建即可使用 ModelScope。若要替换资源，将 [.env.example](.env.example) 复制为 `.env.production.local`，或者在构建环境设置以下变量。留空的字段使用推理包默认值。更改后重新构建。配置中的地址会公开写入浏览器产物，请勿填写凭证。

```dotenv
VITE_GPT_MODEL_URL=https://modelscope.cn/models/leletxh/GPT-SoVITS-ONNX/resolve/master/gpt/manifest.json
VITE_SOVITS_V2PP_URL=https://modelscope.cn/models/leletxh/GPT-SoVITS-ONNX/resolve/master/v2ProPlus/manifest.json
VITE_SOVITS_V5T_URL=https://modelscope.cn/models/leletxh/GPT-SoVITS-ONNX/resolve/master/v5turbo/manifest.json
VITE_ORT_WASM_URL=https://modelscope.cn/models/leletxh/GPT-SoVITS-ONNX/resolve/master/runtime/ort-wasm-simd-threaded.asyncify-1.31.1.wasm
VITE_BASE_URL=./
```

- 前三个地址指向 JSON 清单。网页按照清单最终 URL 解析文件路径。每次只读取共用模型与所选声学模型的清单。
- `VITE_ORT_WASM_URL` 指向与推理包一致的运行库，使用 SDK 固定的字节大小与 SHA-256 校验。加载或校验失败时自动尝试站内备用文件。
- 自托管时可把三个模型文件夹放入 `public/models/`，并把清单改为 `./models/gpt/manifest.json`、`./models/v2ProPlus/manifest.json`、`./models/v5turbo/manifest.json`。将包中的 `dist/ort-wasm-simd-threaded.asyncify.wasm` 复制到 `public/models/ort.wasm`，把运行库地址设为 `./models/ort.wasm`，即可从同一站点加载全部资源。存在相对资源地址时构建会复制 `public/`，请确认其中只有可公开分发的内容。
- 跨域资源需要允许匿名 GET 和 CORS。清单与模型必须按原字节返回。`.pack` 是前端主动解压的 gzip 数据，避免对它额外设置 `Content-Encoding: gzip`。静态服务器应为 JavaScript 和 WebAssembly 提供正确的 MIME 类型。
- 默认使用单线程 WASM。如果静态服务支持跨源隔离，可对页面和资源设置以下响应头。运行库最多使用四个线程。开发和预览可用 `GSV_ISOLATED=1` 测试。

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

## 存储与限制

两个版本共享约 1.64 GB 的 GPT、文本和音频特征资源，v2ProPlus 另需约 412 MB，v5turbo 另需约 630 MB。关闭 G2PW 可跳过约 635 MB 的多音字模型。预缓存会下载所选版本及全部共用资源。浏览器优先使用站点私有文件系统，也可使用分块 Cache Storage。命中缓存后仍会请求清单并校验本地摘要。可通过“模型管理”清除当前站点两个版本的模型缓存。

单个中文上下文上限 510 字。单段参考与目标音素合计上限 4000，GPT 每段最多生成 1500 个语义标记。长文本请手动分段。浏览器的多语种处理、重采样、随机采样和浮点运算可能与 Python 版不同。

## 浏览器回归

`pnpm run test:browser` 使用 Playwright Core 与单独的临时浏览器配置。在另一终端启动上面的预览服务，设置 `GSV_BROWSER` 为已安装的 Chromium 或 Edge 可执行文件。省略参考音频时只测试界面和模拟录音。

```sh
export GSV_BROWSER=/path/to/chromium
export GSV_TEST_URL=http://127.0.0.1:5187/
export GSV_REFERENCE=/path/to/authorized-english-clip.wav
export GSV_TRANSCRIPT='The exact transcript of that clip.'
export GSV_MODEL_ORIGINS='["https://modelscope.cn"]'
pnpm run test:browser
```

对于 ModelScope 地址，网络测试只接受从已允许模型下载路径重定向到其文件 CDN 的请求。提供自有的 3–10 秒英文录音和对应文本后，会额外测试缓存下载、缓存损坏恢复、合成中止、语义复用、变速、两版合成和 WAV 下载。完整测试会使用数 GB 流量或本地模型数据，建议配置自托管资源。`GSV_GPU=1` 要求硬件 WebGPU 并验证 GPU 失败回退，`GSV_GPU=0` 用于自动模式落在 WASM 的测试环境。预览已隔离时可用 `GSV_ISOLATED=1` 检查运行时子线程。

## 许可

代码沿用 [RVC-Boss/GPT-SoVITS](https://github.com/RVC-Boss/GPT-SoVITS) 的 [MIT 许可](LICENSE)。请保留构建产物中的第三方许可。权重及词典的来源和分发条件见[资源说明](https://github.com/nekokiana/GPT-SoVITS-ONNX-Exporter/blob/main/tools/web_onnx/NOTICE.md)。
