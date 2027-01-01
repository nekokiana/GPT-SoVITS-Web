const { chromium } = require('playwright-core')

exports.launch = () => chromium.launchPersistentContext('', {
  // Normal storage quotas, isolated temporary profile, no desktop tabs.
  executablePath: process.env.GSV_BROWSER, headless: true,
  args: JSON.parse(process.env.GSV_BROWSER_ARGS || '[]'),
  viewport: { width: 1366, height: 800 }, acceptDownloads: true,
})
