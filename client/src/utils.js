// Re-export src/utils/index.js for backward-compatibility with cached bundler/service worker requests
export * from './utils/index.js';
import * as allUtils from './utils/index.js';
export default allUtils;
