const path = require('path');

module.exports = {
  testDir: __dirname,
  testMatch: 'visual-qa.spec.js',
  outputDir: path.join(__dirname, 'test-results'),
  use: {
    browserName: 'chromium',
    headless: true,
    launchOptions: { executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }
  },
  reporter: 'line'
};
